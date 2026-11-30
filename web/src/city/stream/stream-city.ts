/**
 * City's streaming driver (?stream=1, docs/streaming-plan.md). Increment 1b: white-floor boards
 * (R16; new rows in increment 4) unmount to their white placeholder when unwanted and over budget.
 * Today's 12 areas are pinned until increment 1a frees their detail. Loads still go through
 * SquareMosaic.approach(), which already slices builds.
 *
 * Runs a few times a second, not every frame; it reads the camera and the mounted set only.
 */
import type * as THREE from 'three';
import { decide, defaultConfig, fogEdge, Residency, type AreaSpec, type AreaView, type Budget, type Cost, type Tier } from './residency';

export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

/**
 * The session trigger reads geometry only: each tier's ceiling less its reserve (perf-budget.json).
 * Heap has no reliable in-session reading (Safari has no performance.memory), and it doesn't scale
 * with geometry as one constant: R16's unmount freed 29.4 MB of geometry and 15.7 MB of heap on
 * Low, 37.1 and 15.2 on High (M, headless dev, 2026-11-30), while whole-scene heap runs 0.9–1.25×
 * geometry. Heap stays gated by test:perf until boards carry measured heap costs (increment 4).
 */
export const streamBudget = (low: boolean): Budget => ({ geometryMB: low ? 190 - 25 : 300 - 25, heapMB: Infinity });

/** Bytes of geometry under a root, each array once (as core/perf.ts's inventory counts them). */
export function geometryBytes(root: THREE.Object3D) {
  const seen = new Set<ArrayBufferLike | ArrayLike<number>>();
  let bytes = 0;
  root.traverse(o => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g?.attributes) return;
    for (const a of [...Object.values(g.attributes), g.index, (o as THREE.InstancedMesh).instanceMatrix]) {
      const arr = (a as THREE.BufferAttribute | null | undefined)?.array as (ArrayLike<number> & { byteLength?: number }) | undefined;
      if (!arr || seen.has(arr)) continue;
      seen.add(arr);
      bytes += arr.byteLength ?? 0;
    }
  });
  return bytes;
}

export interface StreamHost {
  /** Board ids and boxes City can mount, and whether each is white-floor or pinned (1b). */
  boards: readonly { id: string; bounds: Rect; floor: 'far' | 'white'; pinned?: boolean }[];
  /** Mounted areas now (mosaic.areas). */
  mounted(): ReadonlyMap<string, { group: THREE.Object3D }>;
  camera: THREE.PerspectiveCamera;
  fogFar(): number;
  /** Whether a board's box meets the shadow camera's box. */
  inShadow(r: Rect): boolean;
  needed(id: string): boolean;
  wanted(id: string): boolean;
  /** Everything City holds outside the boards (MB), measured once after ready. */
  baseline(): Cost;
  /** Run the undo paths and unmount; `inView` dissolves the white in first (D5). */
  unmount(id: string, inView: boolean): void;
  low: boolean;
}

export class StreamCity {
  readonly residency: Residency;
  private readonly specs: AreaSpec[];
  private readonly costs = new Map<string, number>();
  private base: Cost | null = null;
  private last = -Infinity;
  /** Ids unmounting now (a dissolve under way); not ticked again until they leave the mounted set. */
  private leaving = new Set<string>();
  /** Over budget with nothing permitted to free: logged once per episode. */
  private overLogged = false;
  readonly config: ReturnType<typeof defaultConfig>;
  private readonly eager: boolean;

  constructor(private readonly host: StreamHost, eager = false) {
    this.config = defaultConfig(host.low);
    this.eager = eager;
    this.specs = host.boards.map(b => ({ id: b.id, floor: b.floor, pinned: b.pinned }));
    this.residency = new Residency(this.specs, this.config, s => (host.mounted().has(s.id) ? 'full' : 'white'));
  }

  private costOf(id: string, tier: Tier): Cost {
    if (tier === 'white') return { geometryMB: 0, heapMB: 0 };
    let mb = this.costs.get(id);
    if (mb === undefined) {
      const area = this.host.mounted().get(id);
      mb = area ? geometryBytes(area.group) / 1048576 : 0;
      if (area) this.costs.set(id, mb);
    }
    return { geometryMB: mb, heapMB: 0 };
  }

  /** Eye distance to a board's box (the far switch's metric, with the ground at y 0). */
  private eye(r: Rect) {
    const p = this.host.camera.position;
    const dx = Math.max(r.minX - p.x, 0, p.x - r.maxX), dz = Math.max(r.minZ - p.z, 0, p.z - r.maxZ);
    return Math.hypot(dx, dz, Math.max(0, p.y));
  }

  /** Call every frame; it works at most every `everyMs`. */
  tick(now: number, everyMs = 250) {
    if (now - this.last < everyMs) return;
    this.last = now;
    const mounted = this.host.mounted();
    for (const id of this.leaving) if (!mounted.has(id)) this.leaving.delete(id);
    // Mounts happen outside this driver (approach): sync the tiers, and forget a gone area's cost.
    for (const s of this.specs) {
      const tier = this.residency.tier(s.id);
      if (mounted.has(s.id) && tier === 'white') this.residency.set(s.id, 'full');
      if (!mounted.has(s.id) && tier !== 'white') { this.residency.set(s.id, 'white'); this.costs.delete(s.id); }
    }
    this.base ??= this.host.baseline();
    const c = this.host.camera;
    const edge = fogEdge(this.host.fogFar(), c.fov, c.aspect);
    const views = new Map<string, AreaView>();
    for (const b of this.host.boards) {
      if (this.leaving.has(b.id)) continue;
      views.set(b.id, { eye: this.eye(b.bounds), shadow: this.host.inShadow(b.bounds), needed: this.host.needed(b.id), wanted: this.host.wanted(b.id) });
    }
    const base = this.base;
    const budget = { geometryMB: this.budget.geometryMB - base.geometryMB, heapMB: this.budget.heapMB - base.heapMB };
    const { demote, over } = this.residency.update(now, views, edge, budget, (id, t) => this.costOf(id, t), this.eager);
    for (const d of demote) {
      if (d.to !== 'white') continue; // 1a: full → far
      const v = views.get(d.id)!;
      const inView = v.shadow || v.eye < edge;
      // Rule 3 permits an in-view unmount only past 5 km (D5); recheck against the same view.
      if (inView && decide(this.specs.find(s => s.id === d.id)!, v, 'full', edge, this.config).min !== 'white') continue;
      this.leaving.add(d.id);
      this.host.unmount(d.id, inView);
    }
    if (over && !this.overLogged && import.meta.env.DEV) console.warn('City streaming: over budget with nothing permitted to free');
    this.overLogged = over;
  }

  private get budget() { return streamBudget(this.host.low); }
}
