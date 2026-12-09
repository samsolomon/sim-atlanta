/**
 * Tile spike (throwaway; docs/scaling-plan-v3.md §6 increment 0, step 4): a minimal tile run time.
 *
 * `?tiles=1` takes the materials City built (the kit), strips today's board, and draws the whole
 * square from the tile tree. `?tiles=mounted` keeps the board and draws the tree around it.
 *
 * - Selection (§3.2): from the root, refine while the eye is nearer than K × side, largest screen
 *   error first, and stop when the tier's budget (geometry, triangles, draws, texture) is full.
 * - Draw the deepest ready tile; a missing one is drawn by its nearest loaded ancestor, by quarters.
 * - Loading: a Worker fetches, inflates and merges; bytes in flight are reserved first.
 * - Upload a few MB per frame, release the arrays after upload, dissolve new tiles in.
 */
import * as THREE from 'three';
import { glSig, LEAF, ROOT_LEAVES, ROOT_X, ROOT_Z, SQUARE_LEAVES, SQUARE_OFFSET, sig } from './pack';
import type { MergedDraw } from './merge';
import { catOf, KEEP } from './content';
import { SpikeAgents } from './agents';
import type { TileReply, TileRequest } from './worker';

export interface SpikeHost {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  target(): THREE.Vector3;
  low: boolean;
  /** Content roots: what City built that tiles replace. */
  content(): THREE.Object3D[];
  roots(): Map<THREE.Object3D, string>;
  /** Night factor 0..1. */
  dark(): number;
  /** Agent templates from City's own layers (no new programs). */
  agentTemplates(): { car?: THREE.InstancedMesh; person?: THREE.InstancedMesh };
  /** Mode tiles: City's own agents stop (their lanes and paths were the board's). */
  hideAgents(): void;
  groundY(x: number, z: number): number;
  clockMs(): number;
}

interface FormInfo { url: string; bytes: number; tris: number; draws: number; keys: number[]; pass?: number; street: { bytes: number; tris: number; draws: number } | null; y: [number, number] }
export interface SpikeIndex {
  v: 1;
  leaves: Record<string, string>;
  sources: Record<string, Record<'low' | 'high', (FormInfo | null)[]>>;
  /** Merge keys by id (for the draw estimate). */
  keys: string[];
  /** Leaves today's board covers (empty in ?tiles=mounted). */
  board: string[];
  /** 0b: pre-merged level 1 and 2 tiles ("level/i/j"), one pack each; ?premerge=0 merges leaves at run time. */
  tiles?: Record<'low' | 'high', Record<string, FormInfo>>;
}

const LEVELS = 6;
export const SPIKE_SQ = { x0: ROOT_X + SQUARE_OFFSET * LEAF, z0: ROOT_Z + SQUARE_OFFSET * LEAF, x1: ROOT_X + (SQUARE_OFFSET + SQUARE_LEAVES) * LEAF, z1: ROOT_Z + (SQUARE_OFFSET + SQUARE_LEAVES) * LEAF };

/** The orbit that holds the square's four corners at Show full board's pose (35° tilt, 15°
 * bearing, 22° lens) with an 8 % margin (§3.2). */
export function squareFitOrbit(aspect: number, tiltDeg = 35, bearingDeg = 15, margin = 0.08) {
  const cam = new THREE.PerspectiveCamera(22, aspect, 1, 1e7);
  const cx = (SPIKE_SQ.x0 + SPIKE_SQ.x1) / 2, cz = (SPIKE_SQ.z0 + SPIKE_SQ.z1) / 2;
  const fits = (d: number) => {
    const az = THREE.MathUtils.degToRad(-bearingDeg), po = THREE.MathUtils.degToRad(tiltDeg);
    cam.position.set(cx + d * Math.sin(po) * Math.sin(az), d * Math.cos(po), cz + d * Math.sin(po) * Math.cos(az));
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const v = new THREE.Vector3();
    for (const [x, z] of [[SPIKE_SQ.x0, SPIKE_SQ.z0], [SPIKE_SQ.x1, SPIKE_SQ.z0], [SPIKE_SQ.x0, SPIKE_SQ.z1], [SPIKE_SQ.x1, SPIKE_SQ.z1]]) {
      v.set(x, 0, z).project(cam);
      if (Math.abs(v.x) > 1 - margin || Math.abs(v.y) > 1 - margin || v.z > 1) return false;
    }
    return true;
  };
  let lo = 1000, hi = 2e6;
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
  return Math.ceil(hi);
}
const params = new URLSearchParams(globalThis.location?.search ?? '');
const num = (k: string, d: number) => params.has(k) ? Number(params.get(k)) : d;

interface Tile {
  key: string; level: number; i: number; j: number; x0: number; z0: number; side: number;
  box: THREE.Box3; leaves: [number, number][]; parent?: Tile; children?: (Tile | null)[];
  cost: { bytes: number; tris: number; draws: number; tex: number };
  state: 'none' | 'loading' | 'ready';
  group?: THREE.Group; meshes: { mesh: THREE.Mesh; d: MergedDraw; full: number }[];
  pending?: { reply: TileReply; next: number };
  textures: THREE.Texture[]; materials: THREE.Material[];
  fadeStart: number; faded: boolean; lastUsed: number; gpu: number; texBytes: number; wantedAt: number;
  street?: Tile; isStreet?: boolean;
}

const EMPTY = new THREE.BufferGeometry();

/** A signature without colour, emissive and opacity, which City animates with the clock. */
function loose(k: string) { return k.split('|').filter((_, i) => i !== 8 && i !== 9 && i !== 15).join('|'); }

export class TileSpike {
  readonly mode: 'tiles' | 'mounted';
  readonly K: number;
  readonly budget: { bytes: number; tris: number; draws: number; tex: number };
  readonly inflight: number;
  readonly uploadPerFrame: number;
  readonly streetRange: number;
  stripped = false;
  private index?: SpikeIndex;
  private tiles = new Map<string, Tile>();
  private root?: Tile;
  private kit = new Map<string, THREE.Material>();
  private kitMissing = new Map<string, number>();
  private kitLoose = new Map<string, THREE.Material>();
  private kitLooseHits = 0;
  /** ?spikeearly=1: draws whose material wasn't in the kit yet (an area still mounting); retried. */
  private standIn = false;
  private kitHas(k: string) { return this.kit.has(k) || this.kitLoose.has(loose(k)); }
  private unresolved: { mesh: THREE.Mesh; d: MergedDraw; t: Tile }[] = [];
  private fallback?: THREE.Material;
  private worker?: Worker;
  private nextId = 1;
  private reserved = 0;
  private queue: Tile[] = [];
  private loadingN = 0;
  private replies: Tile[] = [];
  private group = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private glowClones: { u: { value: Float32Array }; night: Float32Array }[] = [];
  /** 0b: shared no-glow clones and their kit bases; City animates the bases' colours with the clock. */
  private synced: [THREE.Material, THREE.Material][] = [];
  /** 0b: base → its shared no-glow clone (kept here, not in userData, which Material.clone() serialises). */
  private noGlow = new Map<THREE.Material, THREE.Material>();
  private plainOf = new Map<THREE.Material, THREE.Material>();
  /** 0b: per GLSL key, a facade instance with windows and no glow; and what kinds share each key. */
  private facWindows = new Map<string, THREE.Material>();
  private facKinds = new Map<string, { plain: number; windows: number; glow: number }>();
  private started = 0;
  private readonly tier: 'low' | 'high';
  private readonly mapPx: number;
  private readonly lmPx: number;
  // Stats
  private s = {
    startMs: 0, firstColourMs: 0, firstAnyMs: 0, firstAnyLevel: -1, readyTiles: 0, loads: 0, failed: 0, wireBytes: 0, fetchMs: [] as number[], buildMs: [] as number[],
    coarseToFineMs: [] as number[], facadeFixes: 0, facadeWindows: 0, facadePlain: 0, uploadMsMax: 0, uploadMs: [] as number[], peakReserved: 0, budgetHits: 0, evictions: 0,
    selected: 0, drawnByLevel: [] as number[], gpuMB: 0, texMB: 0, stripMs: 0, kitSize: 0, lastSettleMs: 0, wantedNotReady: 0,
    contextLost: 0, contextRestored: 0, maxQueue: 0, restripped: 0, restripMsMax: 0, unclipped: 0, resolvedLater: 0, forceUploadMs: [] as number[],
  };
  private wantSince = new Map<string, number>();
  agents?: SpikeAgents;
  private drawnL0 = new Set<string>();

  constructor(private host: SpikeHost) {
    this.mode = params.get('tiles') === 'mounted' ? 'mounted' : 'tiles';
    this.tier = host.low ? 'low' : 'high';
    this.K = num('K', host.low ? 1.25 : 2.5);
    // Tile budget (§3.3): what the tier may give tiles after the floor, landmarks and agents.
    this.budget = host.low
      ? { bytes: num('tbudget', 100) * 1048576, tris: num('ttris', 1.5e6), draws: num('tdraws', 220), tex: num('ttex', 120) * 1048576 }
      : { bytes: num('tbudget', 210) * 1048576, tris: num('ttris', 5.5e6), draws: num('tdraws', 380), tex: num('ttex', 600) * 1048576 };
    this.inflight = (host.low ? 10 : 16) * 1048576;
    this.uploadPerFrame = (host.low ? 1.5 : 4) * 1048576;
    this.streetRange = host.low ? 1000 : 2000;
    this.mapPx = host.low ? 512 : 1024;
    this.lmPx = host.low ? 128 : 256;
    this.group.name = 'tile spike';
    this.group.userData.perf = 'buildings';
  }

  /** The kit: every material City built, by signature. */
  private harvest(roots: THREE.Object3D[] = this.host.content()) {
    for (const root of roots) root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat) this.harvestMaterial(mat);
    });
    this.s.kitSize = this.kit.size;
  }

  /** One material into the kit, once it has compiled (its GLSL key is cached by the seen set). */
  private harvested = new WeakSet<THREE.Material>();
  private harvestMaterial(mat: THREE.Material) {
    if (this.harvested.has(mat)) return;
    const g0 = glSig(mat, this.host.renderer);
    if (!g0) return; // not compiled yet: the next pass tries again
    this.harvested.add(mat);
    for (const k of [sig(mat), sig(mat, { noMap: true })]) if (!this.kit.has(k)) this.kit.set(k, mat);
    // By compiled GLSL (the bake rewrites packs to these), and loosely by that without colours.
    for (const g of [g0, glSig(mat, this.host.renderer, { noMap: true })!]) {
      if (!this.kit.has(g)) this.kit.set(g, mat);
      const l = loose(g); if (!this.kitLoose.has(l)) this.kitLoose.set(l, mat);
      // 0b: facade instances that share a key: keep one with windows and no glow ranges (it follows
      // City's night uniform) for draws that carry window styles; count the rest for the report.
      const fac = mat.userData.facade as { plain: boolean; glow: { count: { value: number } } } | undefined;
      if (fac) {
        const c = this.facKinds.get(g) ?? { plain: 0, windows: 0, glow: 0 };
        if (fac.glow.count.value > 0) c.glow++; else if (fac.plain) c.plain++; else c.windows++;
        this.facKinds.set(g, c);
        if (!fac.plain && fac.glow.count.value === 0 && !this.facWindows.has(g)) this.facWindows.set(g, mat);
      }
    }
    if (!this.fallback && mat.type === 'MeshLambertMaterial' && mat.vertexColors && !(mat as THREE.MeshLambertMaterial).map) this.fallback = mat;
    // Today's materials clip to today's board (clipScenery's edge planes). Tiles reach past it, so
    // the planes become keep-all planes, as many as before (the same program).
    if (mat.clippingPlanes?.length) { mat.clippingPlanes = Array.from({ length: mat.clippingPlanes.length }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e7)); this.s.unclipped++; }
  }


  /** Mode tiles: today's board leaves the GPU and the heap; its objects stay, empty and hidden. */
  private lastStrip = 0;
  /** core/prewarm's draw: these meshes alone on a scratch layer, into the 1x1 target, so each
   * compiles the program a real frame would and uploads its buffers. Lights keep the layer. */
  private lightsOnLayer() {
    this.host.scene.traverse(l => { if ((l as THREE.Light).isLight) l.layers.enable(DRAW_LAYER); });
  }
  private drawOnce(batch: THREE.Mesh[]) {
    const r = this.host.renderer, restore: (() => void)[] = [];
    for (const o of batch) {
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) { const q = p; q.visible = true; restore.push(() => { q.visible = false; }); }
      if (o.frustumCulled) { o.frustumCulled = false; restore.push(() => { o.frustumCulled = true; }); }
      if (!o.layers.isEnabled(DRAW_LAYER)) { o.layers.enable(DRAW_LAYER); restore.push(() => o.layers.disable(DRAW_LAYER)); }
    }
    this.drawCam.copy(this.host.camera as THREE.PerspectiveCamera);
    this.drawCam.layers.set(DRAW_LAYER);
    const prev = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    try { r.setRenderTarget(this.uploadTarget); r.render(this.host.scene, this.drawCam); } catch { /* stand-ins stay */ } finally {
      r.setRenderTarget(prev); r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need;
      for (let i = restore.length - 1; i >= 0; i--) restore[i]();
    }
  }
  private drawCam = new THREE.PerspectiveCamera();

  private strip(first = true) {
    const t0 = performance.now();
    const roots = this.host.roots();
    const doomed: THREE.Mesh[] = [];
    const fresh = new Map<THREE.Material, THREE.Mesh>();
    for (const root of this.host.content()) {
      root.traverse(o => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || !m.geometry || m.geometry === EMPTY) return;
        // Vehicles nested in an area's group (Brookwood's freight) keep their meshes.
        if (!KEEP.has(catOf(roots, m))) return;
        doomed.push(m);
        for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x && !this.harvested.has(x) && !fresh.has(x)) fresh.set(x, m);
      });
    }
    // Materials never drawn yet (areas that mounted after the start): draw one mesh per material
    // once, alone, into the 1x1 target so it compiles the program a real frame would (renderer.compile
    // skips per-material clipping and compiles for the screen, with tone mapping), then harvest it.
    if (fresh.size) { this.lightsOnLayer(); this.drawOnce([...fresh.values()]); for (const m of fresh.values()) this.harvest([m]); }
    for (const m of doomed) {
      m.geometry.dispose();
      m.geometry = EMPTY;
      m.visible = false;
      if ((m as THREE.InstancedMesh).isInstancedMesh) { (m as THREE.InstancedMesh).count = 0; }
    }
    if (first) { this.stripped = true; this.s.stripMs = Math.round(performance.now() - t0); }
    return doomed.length;
  }


  async start() {
    this.started = performance.now();
    this.s.startMs = Math.round(this.started);
    this.harvest();
    this.lightsOnLayer();
    if (this.mode === 'tiles') this.strip();
    this.host.scene.add(this.group);
    const res = await fetch(`/spike/tiles/index.json`);
    this.index = await res.json() as SpikeIndex;
    if (this.mode === 'mounted') for (const k of this.index.board) this.index.leaves[k] = 'none';
    this.build(LEVELS, 0, 0);
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (ev: MessageEvent<TileReply>) => this.onReply(ev.data);
    const canvas = this.host.renderer.domElement;
    canvas.addEventListener('webglcontextlost', () => { this.s.contextLost++; });
    canvas.addEventListener('webglcontextrestored', () => { this.s.contextRestored++; this.reloadAll(); });
    // Agents at their caps (§3.5): people within about 1 km on the phone, cars within 2.7 km.
    if (this.mode === 'tiles') this.host.hideAgents();
    if (params.get('agents') !== '0') {
      this.agents = new SpikeAgents(this.host.agentTemplates(), this.host.low ? { people: 150, cars: 72 } : { people: 300, cars: 180 },
        this.host.low ? { people: 1000, cars: 2700 } : { people: 2500, cars: 6000 },
        (x, z) => this.drawnL0.has(`${Math.floor((x - ROOT_X) / LEAF)},${Math.floor((z - ROOT_Z) / LEAF)}`), (x, z) => this.groundAt(x, z));
      this.host.scene.add(this.agents.group);
    }
    // Levels 5 and 6 are always loaded.
    for (const t of this.tiles.values()) if (t.level >= 5) this.request(t);
    Object.assign(globalThis, { __tileSpikePending: () => this.pending(), __tileSpikeStats: () => this.stats(), __tileSpikeObj: this });
  }

  private build(level: number, i: number, j: number, parent?: Tile): Tile | null {
    const n = 1 << level;
    const li0 = i * n, lj0 = j * n;
    // Outside the square: no tile.
    const s0 = SQUARE_OFFSET, s1 = SQUARE_OFFSET + SQUARE_LEAVES;
    if (li0 + n <= s0 || li0 >= s1 || lj0 + n <= s0 || lj0 >= s1) return null;
    const side = LEAF * n, x0 = ROOT_X + li0 * LEAF, z0 = ROOT_Z + lj0 * LEAF;
    const leaves: [number, number][] = [];
    for (let a = Math.max(li0, s0); a < Math.min(li0 + n, s1); a++) for (let b = Math.max(lj0, s0); b < Math.min(lj0 + n, s1); b++) leaves.push([a, b]);
    const t: Tile = { key: `${level}/${i}/${j}`, level, i, j, x0, z0, side, box: new THREE.Box3(), leaves, parent, cost: { bytes: 0, tris: 0, draws: 0, tex: 0 },
      state: 'none', meshes: [], textures: [], materials: [], fadeStart: 0, faded: false, lastUsed: 0, gpu: 0, texBytes: 0, wantedAt: 0 };
    // Cost and height range from the index.
    const form = Math.min(level, 5);
    const keys = new Set<number>();
    let passDraws = 0;
    let y0 = Infinity, y1 = -Infinity;
    const seen = new Set<string>();
    for (const [a, b] of leaves) {
      const src = this.index!.leaves[`${a},${b}`];
      const f = src && src !== 'none' ? this.index!.sources[src]?.[this.tier]?.[form] : null;
      if (!f) continue;
      t.cost.bytes += f.bytes - (level === 0 && f.street ? f.street.bytes : 0);
      t.cost.tris += f.tris - (level === 0 && f.street ? f.street.tris : 0);
      if (!seen.has(src)) { seen.add(src); for (const k of f.keys) keys.add(k); }
      passDraws += f.pass ?? 0;
      y0 = Math.min(y0, f.y[0]); y1 = Math.max(y1, f.y[1]);
    }
    t.cost.draws = level === 0 ? (this.index!.sources[this.index!.leaves[`${li0},${lj0}`]]?.[this.tier]?.[0]?.draws ?? 0) : keys.size + passDraws;
    const pre = PREMERGE ? this.index!.tiles?.[this.tier]?.[t.key] : undefined;
    if (pre) { t.cost.bytes = pre.bytes; t.cost.tris = pre.tris; t.cost.draws = pre.draws; (t as Tile & { pre?: FormInfo }).pre = pre; }
    t.cost.tex = Math.round(this.mapPx * this.mapPx * 4 * 4 / 3 + this.lmPx * this.lmPx * 4 * 4 / 3);
    if (!Number.isFinite(y0)) { y0 = 250; y1 = 300; }
    t.box.set(new THREE.Vector3(x0, y0 - 5, z0), new THREE.Vector3(x0 + side, y1 + 5, z0 + side));
    this.tiles.set(t.key, t);
    if (level > 0) {
      t.children = [0, 1, 2, 3].map(q => this.build(level - 1, i * 2 + (q & 1), j * 2 + (q >> 1), t));
      // Bounds of the contents, children's included (overhangs).
      for (const c of t.children) if (c) t.box.union(c.box);
    } else {
      const f = this.index!.sources[this.index!.leaves[`${li0},${lj0}`]]?.[this.tier]?.[0];
      if (f?.street) {
        const s: Tile = { ...t, key: `s/${i}/${j}`, isStreet: true, cost: { bytes: f.street.bytes, tris: f.street.tris, draws: f.street.draws, tex: 0 }, meshes: [], textures: [], materials: [] };
        t.street = s;
        this.tiles.set(s.key, s);
      }
    }
    if (level === LEVELS) this.root = t;
    return t;
  }

  /** Ground height for agents: City's own where a leaf is drawn in its true place, else the sample's mean. */
  private groundAt(x: number, z: number) {
    const key = `${Math.floor((x - ROOT_X) / LEAF)},${Math.floor((z - ROOT_Z) / LEAF)}`;
    const src = this.index?.leaves[key];
    if (!src || src === `r:${key}`) return this.host.groundY(x, z);
    return (this.index!.sources[src]?.[this.tier]?.[0] as (FormInfo & { gy?: number }) | null)?.gy ?? this.host.groundY(x, z);
  }

  private pending() { return (this.s.firstColourMs ? 0 : 1) + this.loadingN + this.queue.length + this.replies.length + this.s.wantedNotReady; }

  private request(t: Tile) {
    if (t.state !== 'none') return;
    // A failed tile waits 5 s before it is asked for again.
    const failedAt = (t as Tile & { failedAt?: number }).failedAt;
    if (failedAt !== undefined && performance.now() - failedAt < 5000) return;
    t.state = 'loading';
    t.wantedAt = performance.now();
    this.queue.push(t);
  }

  private pump() {
    // Coarsest first, then the most screen error.
    this.queue.sort((a, b) => (b.isStreet ? -1 : b.level) - (a.isStreet ? -1 : a.level) || b.wantedAt - a.wantedAt);
    this.s.maxQueue = Math.max(this.s.maxQueue, this.queue.length);
    while (this.queue.length) {
      const t = this.queue[0];
      const need = t.cost.bytes + t.cost.tex;
      if (this.reserved > 0 && this.reserved + need > this.inflight) break;
      this.queue.shift();
      this.reserved += need;
      this.s.peakReserved = Math.max(this.s.peakReserved, this.reserved);
      this.loadingN++;
      const form = Math.min(t.level, 5);
      const parts: TileRequest['parts'] = [];
      const half = t.side / 2;
      for (const [a, b] of t.leaves) {
        const src = this.index!.leaves[`${a},${b}`];
        const f = src && src !== 'none' ? this.index!.sources[src]?.[this.tier]?.[form] : null;
        if (!f) continue;
        const dx = ROOT_X + a * LEAF - t.x0, dz = ROOT_Z + b * LEAF - t.z0;
        parts.push({ url: f.url, dx, dz, quarter: (dx >= half ? 1 : 0) + (dz >= half ? 2 : 0), dropStreet: t.level === 0 && !t.isStreet, onlyStreet: t.isStreet } as TileRequest['parts'][0]);
      }
      const pre = (t as Tile & { pre?: FormInfo }).pre;
      if (pre) parts.splice(0, parts.length, { url: pre.url, dx: 0, dz: 0, quarter: 0 });
      const req: TileRequest = { id: this.nextId++, key: t.key, side: t.side, parts, mapPx: t.isStreet ? 0 : this.mapPx, lmPx: t.isStreet ? 0 : this.lmPx, merge: t.level > 0 && !pre };
      (t as Tile & { need: number }).need = need;
      this.worker!.postMessage(req);
    }
  }

  private onReply(r: TileReply) {
    const t = this.tiles.get(r.key);
    this.loadingN--;
    if (!t) return;
    this.reserved -= (t as Tile & { need: number }).need ?? 0;
    if (r.error) { this.s.failed++; t.state = 'none'; (t as Tile & { failedAt?: number }).failedAt = performance.now(); if (this.s.failed < 20) console.warn('tile', r.key, r.error); return; }
    this.s.wireBytes += r.wire;
    this.s.fetchMs.push(Math.round(r.fetchMs));
    this.s.buildMs.push(Math.round(r.buildMs));
    t.pending = { reply: r, next: 0 };
    this.replies.push(t);
  }

  private material(d: MergedDraw, t: Tile, map?: THREE.Texture, lm?: THREE.Texture): THREE.Material {
    // Exact signature first; then the same program and state with time-of-day colour and opacity
    // ignored (the export ran at 22:00, the kit can be harvested by day: glow washes fade).
    let base = this.kit.get(d.spec.mat);
    if (!base) { base = this.kitLoose.get(loose(d.spec.mat)); if (base) this.kitLooseHits++; }
    if (!base) { this.kitMissing.set(d.spec.mat, (this.kitMissing.get(d.spec.mat) ?? 0) + 1); base = this.fallback!; this.standIn = true; }
    const ground = d.spec.role === 'ground' && map;
    const lit = d.spec.lit && lm;
    const glow = d.spec.glow;
    // 0b: facade materials (materials/facade.ts) carry per-instance uniforms the signature ignores:
    // whether walls are plain, the night uniform, and a landmark batch's glow ranges (vertex ids). The
    // kit held whichever instance registered first, a landmark batch with glow, so plain draws lit whole
    // buildings at night from its ranges (increment 0's "tan boxes") and drew no windows. Now a draw
    // with window styles (aStyle) takes an instance with windows and no glow under the same key, and a
    // draw without its own glow gets no ranges. ?facfix=0 turns this off; ?facfix=3 keeps all but the plain walls below.
    let fac = base.userData.facade as { plain: boolean; glow: { count: { value: number } } } | undefined;
    if (FAC_FIX && fac && !glow && 'aStyle' in d.spec.attrs && (fac.plain || fac.glow.count.value > 0)) {
      const w = this.facWindows.get(d.spec.mat);
      if (w) { base = w; fac = w.userData.facade as typeof fac; this.s.facadeWindows++; }
    }
    // 0b: a facade draw without window styles is a landmark batch's walls: City draws them plain (by day
    // with the twin cloned before the hook, landmark-batch.ts). The export ran at night under the facade
    // program's key, which windowed generic buildings share, so such a draw could take a windowed
    // instance and paint style 0's generic windows over the skin's own (0b part one's day difference).
    if (FAC_FIX && FAC_MODE !== '3' && fac && !fac.plain && !('aStyle' in d.spec.attrs)) {
      let p = this.plainOf.get(base);
      if (!p) {
        const b = base, c = b.clone(), obc = b.onBeforeCompile.bind(b);
        c.userData = { ...b.userData, facade: { ...fac, plain: true } };
        c.onBeforeCompile = (sh, r) => { obc(sh, r); sh.uniforms.uFacadePlain = { value: 1 }; };
        c.customProgramCacheKey = b.customProgramCacheKey.bind(b);
        this.synced.push([c, b]); this.plainOf.set(b, c); p = c;
      }
      base = p; fac = p.userData.facade as typeof fac; this.s.facadePlain++;
    }
    const facFix = FAC_FIX && !!fac && !glow && fac!.glow.count.value > 0;
    if (!ground && !lit && !glow && !facFix) return base;
    if (!ground && !lit && !glow) {
      // One shared clone per base material: no glow, nothing per tile.
      const had = this.noGlow.get(base); if (had) return had;
      const c = base.clone();
      c.userData = base.userData;
      const obc = base.onBeforeCompile.bind(base);
      c.onBeforeCompile = (sh, r) => { obc(sh, r); if (FAC_MODE !== "2") sh.uniforms.uGlowCount = { value: 0 }; };
      c.customProgramCacheKey = base.customProgramCacheKey.bind(base);
      this.s.facadeFixes++;
      this.synced.push([c, base]);
      this.noGlow.set(base, c);
      return c;
    }
    const c = base.clone();
    c.userData = base.userData;
    const obc = base.onBeforeCompile.bind(base);
    const key = base.customProgramCacheKey.bind(base);
    const lmBounds = new THREE.Vector4(t.x0, t.z0, t.side, t.side);
    let glowU: { count: { value: number }; range: { value: Int32Array }; rgb: { value: Float32Array } } | undefined;
    if (glow) {
      const n = Math.min(24, glow.ranges.length / 2);
      glowU = { count: { value: n }, range: { value: new Int32Array(48) }, rgb: { value: new Float32Array(72) } };
      glowU.range.value.set(glow.ranges.slice(0, n * 2));
      const night = new Float32Array(72); night.set(glow.rgb.slice(0, n * 3));
      this.glowClones.push({ u: glowU.rgb, night });
    }
    c.onBeforeCompile = (sh, r) => {
      obc(sh, r);
      if (lit) { sh.uniforms.uLightMap = { value: lm }; sh.uniforms.uLmBounds = { value: lmBounds }; }
      if (glowU) { sh.uniforms.uGlowCount = glowU.count; sh.uniforms.uGlowRange = glowU.range; sh.uniforms.uGlowRgb = glowU.rgb; }
      else if (fac && FAC_FIX) sh.uniforms.uGlowCount = { value: 0 };
    };
    c.customProgramCacheKey = key;
    if (ground) (c as THREE.MeshLambertMaterial).map = map;
    t.materials.push(c);
    return c;
  }

  /** Make meshes from a reply, a few MB per frame; returns bytes made. */
  private upload(t: Tile, budget: number) {
    const p = t.pending!;
    const r = p.reply;
    const t0 = performance.now();
    if (!t.group) {
      t.group = new THREE.Group();
      t.group.position.set(t.x0, 0, t.z0);
      t.group.name = `tile ${t.key}`;
      t.group.visible = false;
      this.group.add(t.group);
      const tex = (bmp?: ImageBitmap) => {
        if (!bmp) return undefined;
        const x = new THREE.Texture(bmp as unknown as HTMLImageElement);
        x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.needsUpdate = true;
        // Release the bitmap once it is on the GPU.
        x.onUpdate = () => { bmp.close(); };
        t.textures.push(x);
        t.texBytes += bmp.width * bmp.height * 4 * 4 / 3;
        return x;
      };
      (t as Tile & { map?: THREE.Texture }).map = tex(r.map);
      (t as Tile & { lm?: THREE.Texture }).lm = tex(r.lm);
    }
    let made = 0;
    const madeNow: THREE.Mesh[] = [];
    const draws = r.draws ?? [];
    while (p.next < draws.length && (made === 0 || made < budget)) {
      const d = draws[p.next++];
      const g = new THREE.BufferGeometry();
      let bytes = 0;
      for (const [k, a] of Object.entries(d.attrs)) {
        const s = d.spec.attrs[k];
        // The material library's aSurface is half floats (Uint16 bits). The export recorded only the array
        // type, so without this the shader read the raw bits (1.0 as 15360): white facades, and at night
        // lit windows so bright that the bloom whited out the High frame.
        const attr = k === 'aSurface' && a instanceof Uint16Array ? new THREE.Float16BufferAttribute(a, s.size) : new THREE.BufferAttribute(a, s.size, s.norm);
        attr.onUpload(releaseArray);
        g.setAttribute(k, attr);
        bytes += a.byteLength;
      }
      if (d.index) { const ia = new THREE.BufferAttribute(d.index, 1); ia.onUpload(releaseArray); g.setIndex(ia); bytes += d.index.byteLength; }
      // Bounds from the tile box (the arrays go after upload).
      const box = t.box.clone().translate(this.v.set(-t.x0, 0, -t.z0));
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      this.standIn = false;
      const mat = this.material(d, t, (t as Tile & { map?: THREE.Texture }).map, (t as Tile & { lm?: THREE.Texture }).lm);
      const standIn = this.standIn;
      let mesh: THREE.Mesh;
      if (d.inst) {
        const im = new THREE.InstancedMesh(g, mat, d.spec.inst!.count);
        im.instanceMatrix = new THREE.InstancedBufferAttribute(d.inst.matrix, 16);
        im.instanceMatrix.onUpload(releaseArray);
        if (d.inst.color) { im.instanceColor = new THREE.InstancedBufferAttribute(d.inst.color, 3); im.instanceColor.onUpload(releaseArray); }
        im.boundingSphere = g.boundingSphere.clone();
        im.boundingBox = box.clone();
        bytes += d.inst.matrix.byteLength + (d.inst.color?.byteLength ?? 0);
        mesh = im;
      } else {
        mesh = new THREE.Mesh(g, [mat]);
      }
      g.userData.spikeBytes = bytes;
      g.userData.spikeReleased = !KEEP_ARRAYS;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.fromArray(d.spec.matrix);
      mesh.castShadow = !!d.spec.shadow;
      mesh.receiveShadow = !!d.spec.receive;
      mesh.renderOrder = d.spec.order ?? 0;
      mesh.raycast = () => {};
      // The selection culls whole tiles; a mesh's own bounds would need its matrix (quantisation
      // scale, an area's transform for instances) and the arrays are gone after upload.
      mesh.frustumCulled = false;
      mesh.userData.perf = d.spec.cat;
      mesh.userData.want = d.spec.mat;
      const full = d.index ? d.index.length : (d.attrs.position.length / d.spec.attrs.position.size);
      // Quarters: draw groups. With no quarter table the whole draw is one group.
      const q = d.quarters?.length ? d.quarters : [0, full];
      (mesh as unknown as { quarters: number[] }).quarters = q;
      if (!d.inst) for (let k = 0; k < q.length; k += 2) if (q[k + 1]) g.addGroup(q[k], q[k + 1], 0);
      t.group.add(mesh);
      t.meshes.push({ mesh, d, full });
      madeNow.push(mesh);
      if (standIn) this.unresolved.push({ mesh, d, t });
      t.gpu += bytes;
      made += bytes;
      // The reply's arrays now belong to the geometry; drop our handle.
      d.attrs = {} as MergedDraw['attrs']; d.index = undefined; d.inst = undefined;
    }
    // Upload this frame's meshes now (within the per-frame byte budget), so arrays go even for
    // tiles that never draw.
    // 0b: ?forceup=0 leaves the upload to the first frame that draws the mesh (arrays still go after it).
    if (!KEEP_ARRAYS && FORCE_UP && madeNow.length) this.forceUpload(t, madeNow);
    const ms = performance.now() - t0;
    this.s.uploadMs.push(Math.round(ms * 10) / 10);
    this.s.uploadMsMax = Math.max(this.s.uploadMsMax, ms);
    if (p.next >= draws.length) {
      t.pending = undefined;
      t.state = 'ready';
      t.fadeStart = -1; // starts when first drawn
      this.s.loads++;
      this.s.readyTiles++;
      const since = this.wantSince.get(t.key);
      if (since !== undefined && t.level === 0) this.s.coarseToFineMs.push(Math.round(performance.now() - since));
      return { made, done: true };
    }
    return { made, done: false };
  }

  private unload(t: Tile) {
    if (t.group) {
      for (const { mesh } of t.meshes) mesh.geometry.dispose();
      this.group.remove(t.group);
      t.group = undefined;
    }
    for (const x of t.textures) x.dispose();
    for (const m of t.materials) m.dispose();
    t.meshes = []; t.textures = []; t.materials = [];
    t.gpu = 0; t.texBytes = 0;
    t.state = 'none'; t.faded = false;
    this.s.evictions++;
  }

  /** Upload a tile's buffers now, drawn once into a 1 × 1 target with colour writes off, so its
   * arrays go even if it never draws (an ancestor whose children arrive first, a cached tile). */
  private uploadTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  private uploadHolder = new THREE.Group();
  /** Draw the tile's meshes once with their own materials, alone on the scratch layer, so their buffers
   * upload now (and the arrays can go) with the programs a real frame uses: no override program. */
  private forceUpload(t: Tile, meshes: THREE.Mesh[]) {
    const t0 = performance.now();
    const holder = this.uploadHolder;
    if (holder.parent !== this.group) this.group.add(holder);
    for (const m of meshes) holder.add(m);
    this.drawOnce(meshes);
    for (const m of meshes) t.group!.add(m);
    this.s.forceUploadMs.push(Math.round((performance.now() - t0) * 10) / 10);
  }

  private reloadAll() {
    for (const t of this.tiles.values()) if (t.state === 'ready') { this.unload(t); this.request(t); }
  }

  // ---- per frame -------------------------------------------------------------------------
  private sel: Tile[] = [];
  private streets: Tile[] = [];
  private refined = new Set<Tile>();

  /** §3.2: the cut of the tree to draw this frame, within the budget. */
  private select(eye: THREE.Vector3, fogFar: number) {
    const cam = this.host.camera;
    cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    // 0b: ?spikefog=0 drops the fog-range test (tiles past the fog's far distance counted as off screen).
    const inView = (t: Tile) => this.frustum.intersectsBox(t.box) && (!FOG_TEST || t.box.distanceToPoint(eye) < fogFar);
    const used = { bytes: 0, tris: 0, draws: 0, tex: 0 };
    const add = (t: Tile, k: 1 | -1) => { used.bytes += k * t.cost.bytes; used.tris += k * t.cost.tris; used.draws += k * t.cost.draws; used.tex += k * t.cost.tex; };
    const fits = () => used.bytes <= this.budget.bytes && used.tris <= this.budget.tris && used.draws <= this.budget.draws && used.tex <= this.budget.tex;
    const err = (t: Tile) => t.side / Math.max(1, t.box.distanceToPoint(eye));
    const cut = new Set<Tile>();
    this.refined.clear();
    const heap: Tile[] = [];
    if (this.root && inView(this.root)) { cut.add(this.root); add(this.root, 1); heap.push(this.root); }
    let hits = 0;
    while (heap.length) {
      // Largest error first.
      let bi = 0;
      for (let k = 1; k < heap.length; k++) if (err(heap[k]) > err(heap[bi])) bi = k;
      const t = heap[bi];
      heap[bi] = heap[heap.length - 1]; heap.pop();
      if (!t.children) continue;
      const d = t.box.distanceToPoint(eye);
      // Hysteresis: a refined tile stays refined until 10 % past its switch.
      const wasRefined = (t as Tile & { wasRefined?: boolean }).wasRefined;
      // 0b: ?force=<level> refines every tile in view down to that level, past K and the budget (part one).
      const forced = FORCE_LEVEL !== null && t.level > FORCE_LEVEL && (!FORCE_FOOT || this.onBoard(t));
      if (!forced && !(d < this.K * t.side * (wasRefined ? 1.1 : 1))) continue;
      const kids = t.children.filter((c): c is Tile => !!c && inView(c));
      add(t, -1); for (const c of kids) add(c, 1);
      if (!forced && !fits()) { for (const c of kids) add(c, -1); add(t, 1); hits++; continue; }
      cut.delete(t);
      this.refined.add(t);
      for (const c of kids) { cut.add(c); heap.push(c); }
    }
    for (const t of this.tiles.values()) (t as Tile & { wasRefined?: boolean }).wasRefined = this.refined.has(t);
    if (hits) this.s.budgetHits++;
    this.sel = [...cut];
    this.streets = this.sel.filter(t => t.level === 0 && t.street && t.box.distanceToPoint(eye) < this.streetRange).map(t => t.street!);
    (this as unknown as { used: typeof used }).used = used;
  }

  update(dtMs: number, now: number, fogFar: number) {
    if (!this.index || !this.root) return;
    // Today's board makes some forms lazily (far house blocks, landmark cells): strip those too.
    // 0b: ?restrip=0 turns the 2 s restrip off (a periodic harness cost on the walk).
    if (RESTRIP && this.stripped && now - this.lastStrip > 2000) {
      this.lastStrip = now;
      const t0 = performance.now(), n = this.strip(false);
      if (n) { this.s.restripped += n; this.s.restripMsMax = Math.max(this.s.restripMsMax, Math.round(performance.now() - t0)); }
      // Areas that mounted since: their materials join the kit, and stand-ins take them.
      if (n || this.unresolved.length) {
        this.unresolved = this.unresolved.filter(u => {
          if (!u.t.group || !this.kitHas(u.d.spec.mat)) return !!u.t.group;
          const m = this.material(u.d, u.t, (u.t as Tile & { map?: THREE.Texture }).map, (u.t as Tile & { lm?: THREE.Texture }).lm);
          u.mesh.material = Array.isArray(u.mesh.material) ? [m] : m;
          this.s.resolvedLater++;
          return false;
        });
      }
    }
    const eye = this.host.camera.position;
    this.select(eye, fogFar);
    // Want: the cut, its street packs, and the ancestors of cut tiles still loading or dissolving
    // in (coarsest first through the queue order). A drawn, faded-in tile frees its ancestors to the
    // cache, or zooming back in pins every coarse parent of the far view past the budget.
    const want = new Set<Tile>([...this.sel, ...this.streets]);
    for (const t of this.sel) if (t.state !== 'ready' || !t.faded) for (let p = t.parent; p; p = p.parent) want.add(p);
    let notReady = 0;
    for (const t of want) {
      t.lastUsed = now;
      if (t.state !== 'ready') { notReady++; if (!this.wantSince.has(t.key)) this.wantSince.set(t.key, now); this.request(t); }
    }
    this.s.wantedNotReady = notReady;
    // Coarse to fine counts from when a tile was last wanted, not first: drop the time when it stops.
    for (const k of this.wantSince.keys()) { const t = this.tiles.get(k); if (!t || !want.has(t)) this.wantSince.delete(k); }
    this.s.selected = this.sel.length;
    // Drop queued tiles nobody wants any more.
    this.queue = this.queue.filter(t => { if (want.has(t) || t.level >= 5) return true; t.state = 'none'; return false; });
    this.pump();
    // Upload within this frame's byte budget.
    let left = this.uploadPerFrame;
    while (this.replies.length && left > 0) {
      const t = this.replies[0];
      if (!want.has(t) && t.level < 5) { this.replies.shift(); t.pending = undefined; t.state = 'none'; continue; }
      const r = this.upload(t, left);
      left -= r.made;
      if (r.done) this.replies.shift();
      else break;
    }
    this.draw(now);
    this.evict(now, want);
    // Night glow on landmark batches follows the night factor.
    const dark = this.host.dark();
    for (const g of this.glowClones) for (let k = 0; k < g.night.length; k++) g.u.value[k] = g.night[k] * dark;
    for (const [c, b] of this.synced) {
      const cm = c as THREE.MeshLambertMaterial, bm = b as THREE.MeshLambertMaterial;
      if (bm.color) cm.color.copy(bm.color);
      if (bm.emissive) { cm.emissive.copy(bm.emissive); cm.emissiveIntensity = bm.emissiveIntensity; }
      cm.opacity = bm.opacity;
    }
    this.agents?.update(eye, this.host.target(), this.host.clockMs());
    let gpu = 0, tex = 0;
    for (const t of this.tiles.values()) { gpu += t.gpu; tex += t.texBytes; }
    this.s.gpuMB = Math.round(gpu / 104857.6) / 10;
    this.s.texMB = Math.round(tex / 104857.6) / 10;
  }

  /** Draw the deepest ready tile; ancestors fill what isn't covered, by quarters. */
  private draw(now: number) {
    for (const t of this.tiles.values()) if (t.group) t.group.visible = false;
    const byLevel = new Array(LEVELS + 1).fill(0);
    this.drawnL0.clear();
    const sel = new Set(this.sel);
    const walk = (t: Tile): boolean => {
      // Returns whether t's area is fully covered by drawn, faded-in tiles at t or below.
      let covered: boolean;
      const quartersCovered = [true, true, true, true];
      if (this.refined.has(t) && t.children) {
        covered = true;
        t.children.forEach((c, q) => {
          if (!c) return;
          const inCut = sel.has(c) || this.refined.has(c);
          const cc = inCut ? walk(c) : true; // off screen: nothing to cover
          quartersCovered[q] = cc;
          if (!cc) covered = false;
        });
        if (covered) return true;
        if (t.state !== 'ready') return false;
        this.show(t, quartersCovered, now);
        byLevel[t.level]++;
        if (!this.s.firstAnyMs) { this.s.firstAnyMs = Math.round(now - this.started); this.s.firstAnyLevel = t.level; }
        return t.faded;
      }
      // A tile in the cut.
      if (t.state !== 'ready') return false;
      this.show(t, [false, false, false, false], now);
      byLevel[t.level]++;
      if (!this.s.firstAnyMs) { this.s.firstAnyMs = Math.round(now - this.started); this.s.firstAnyLevel = t.level; }
      if (t.level === 0) this.drawnL0.add(`${t.i},${t.j}`);
      if (t.street?.state === 'ready' && this.streets.includes(t.street)) { this.show(t.street, [false, false, false, false], now); }
      if (!this.s.firstColourMs && t.level < 5) this.s.firstColourMs = Math.round(now - this.started);
      return t.faded;
    };
    if (this.root) walk(this.root);
    this.s.drawnByLevel = byLevel;
  }

  /** Look A (§3.7): ground past the level 2 to 3 switch draws as the white study model. */
  private readonly lookA = params.get('look') === 'A';
  private readonly white = new THREE.MeshLambertMaterial({ color: '#e9e4da' });

  private show(t: Tile, hide: boolean[], now: number) {
    if (!t.group) return;
    t.group.visible = true;
    if (this.lookA) {
      const wantWhite = t.level >= 3;
      if ((t as Tile & { white?: boolean }).white !== wantWhite) {
        (t as Tile & { white?: boolean }).white = wantWhite;
        for (const { mesh } of t.meshes) {
          mesh.userData.colour ??= mesh.material;
          mesh.material = wantWhite ? ((mesh as THREE.InstancedMesh).isInstancedMesh ? this.white : [this.white]) : mesh.userData.colour;
        }
      }
    }
    if (t.fadeStart < 0) t.fadeStart = now;
    const f = Math.min(1, (now - t.fadeStart) / 1000);
    if (f >= 1 && !t.faded) { t.faded = true; const since = this.wantSince.get(t.key); if (since !== undefined) this.wantSince.delete(t.key); }
    for (const { mesh, full } of t.meshes) {
      const q = (mesh as unknown as { quarters: number[] }).quarters;
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const im = mesh as THREE.InstancedMesh;
        const n = (im.instanceMatrix as THREE.InstancedBufferAttribute).count;
        im.count = Math.ceil(n * f);
        im.visible = !hide.every(Boolean);
        continue;
      }
      const g = mesh.geometry;
      g.clearGroups();
      let any = false;
      for (let k = 0; k < q.length; k += 2) {
        if (!q[k + 1] || hide[k / 2]) continue;
        const n = Math.ceil(q[k + 1] / 3 * f) * 3;
        if (!n) continue;
        // Contiguous visible quarters draw as one range (one draw call).
        const last = g.groups[g.groups.length - 1];
        if (last && last.start + last.count === q[k]) last.count += n;
        else g.addGroup(q[k], n, 0);
        any = true;
      }
      mesh.visible = any && full > 0;
    }
  }

  /** Keep what is wanted; drop the oldest of the rest while over budget (levels 5–6 stay). */
  private evict(now: number, want: Set<Tile>) {
    // §3.3: the cache is what is left under the budget. Geometry and textures are capped apart, each
    // at the budget (with headroom on top, total geometry sat at the 275 MB stop on High).
    let gpu = 0, tex = 0;
    const ready: Tile[] = [];
    for (const t of this.tiles.values()) if (t.state === 'ready') { gpu += t.gpu; tex += t.texBytes; if (!want.has(t) && t.level < 5) ready.push(t); }
    const head = 0;
    ready.sort((a, b) => a.lastUsed - b.lastUsed);
    for (const t of ready) {
      if (gpu <= this.budget.bytes + head && tex <= this.budget.tex + head) break;
      gpu -= t.gpu; tex -= t.texBytes; this.unload(t);
    }
  }

  /** Whether a tile covers any of today's board leaves (?forcefoot=1 forces only those). */
  private onBoard(t: Tile) {
    const b = this.boardSet ??= new Set(this.index!.board);
    return t.leaves.some(([i, j]) => b.has(`${i},${j}`));
  }
  private boardSet?: Set<string>;

  /** Debug (0b): what the tile tree draws under a screen point (NDC x, y in −1..1), nearest first. */
  pick(nx: number, ny: number) {
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(nx, ny), this.host.camera);
    // Mesh bounds are set from the tile box in the tile's frame; picking needs true ones (?keep=1).
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.attributes.position?.array?.length && !m.userData.picked) { m.userData.picked = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); if ((m as THREE.InstancedMesh).isInstancedMesh) { (m as THREE.InstancedMesh).computeBoundingSphere(); (m as THREE.InstancedMesh).computeBoundingBox(); } } });
    const raw = rc.intersectObject(this.group, true);
    if (nx === 9) { const ms: THREE.Mesh[] = []; this.group.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) ms.push(o as THREE.Mesh); });
      const m = ms[0]; const sp = m.geometry.boundingSphere!.clone().applyMatrix4(m.matrixWorld);
      return [{ raw: raw.length, cam: this.host.camera.position.toArray().map(Math.round), dir: rc.ray.direction.toArray().map(v => +v.toFixed(2)), sphere: [...sp.center.toArray().map(Math.round), Math.round(sp.radius)], idx: !!m.geometry.index, groups: m.geometry.groups.length, mat: Array.isArray(m.material), pos: m.geometry.attributes.position.count, near: rc.near, far: rc.far, side: (Array.isArray(m.material) ? m.material[0] : m.material).side }] as never; }
    const hits = raw.filter(h => { for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (!o.visible) return false; return true; }).slice(0, 4);
    return hits.map(h => {
      let t: Tile | undefined;
      for (const x of this.tiles.values()) { let o: THREE.Object3D | null = h.object; while (o && o !== x.group) o = o.parent; if (o) { t = x; break; } }
      const mm = (h.object as THREE.Mesh).material, m = (Array.isArray(mm) ? mm[h.face?.materialIndex ?? 0] ?? mm[0] : mm) as THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };
      return { d: Math.round(h.distance), p: h.point.toArray().map(Math.round), tile: t?.key, level: t?.level, mesh: h.object.name, mat: m.type, color: m.color?.getHexString(), map: !!m.map, cat: h.object.userData.perf, want: String(h.object.userData.want ?? '').slice(0, 50), white: m === (this as unknown as { white: unknown }).white };
    });
  }

  stats() {
    const pct = (a: number[], p: number) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : null;
    const used = (this as unknown as { used?: { bytes: number; tris: number; draws: number; tex: number } }).used;
    let tiles = 0; for (const t of this.tiles.values()) if (t.state === 'ready') tiles++;
    return {
      mode: this.mode, tier: this.tier, K: this.K, budgetMB: Math.round(this.budget.bytes / 1048576), stripped: this.stripped, stripMs: this.s.stripMs,
      kit: this.s.kitSize, kitLooseHits: this.kitLooseHits, kitMissing: [...this.kitMissing.values()].reduce((a, b) => a + b, 0), kitMissingSigs: [...this.kitMissing.keys()].slice(0, 5).map(k => k.slice(0, 80)),
      selected: this.s.selected, drawnByLevel: this.s.drawnByLevel, loadedTiles: tiles, gpuMB: this.s.gpuMB, texMB: this.s.texMB,
      selectedCost: used && { MB: Math.round(used.bytes / 1048576), tris: used.tris, draws: used.draws, texMB: Math.round(used.tex / 1048576) },
      firstColourMs: this.s.firstColourMs, firstAnyMs: this.s.firstAnyMs, firstAnyLevel: this.s.firstAnyLevel, loads: this.s.loads, failed: this.s.failed, evictions: this.s.evictions, budgetHitFrames: this.s.budgetHits,
      wireMB: Math.round(this.s.wireBytes / 104857.6) / 10, peakReservedMB: Math.round(this.s.peakReserved / 104857.6) / 10,
      fetchMsP50: pct(this.s.fetchMs, .5), fetchMsP95: pct(this.s.fetchMs, .95), buildMsP50: pct(this.s.buildMs, .5), buildMsP95: pct(this.s.buildMs, .95), buildMsMax: pct(this.s.buildMs, 1),
      coarseToFineMsP50: pct(this.s.coarseToFineMs, .5), coarseToFineMsP95: pct(this.s.coarseToFineMs, .95), coarseToFineMsMax: pct(this.s.coarseToFineMs, 1), coarseToFineN: this.s.coarseToFineMs.length,
      unclipped: this.s.unclipped, resolvedLater: this.s.resolvedLater, unresolved: this.unresolved.length, startMs: this.s.startMs, restripped: this.s.restripped, restripMsMax: this.s.restripMsMax,
      forceUploadMsP95: pct(this.s.forceUploadMs, .95), forceUploadMsMax: pct(this.s.forceUploadMs, 1),
      uploadMsMax: Math.round(this.s.uploadMsMax * 10) / 10, uploadMsP95: pct(this.s.uploadMs, .95),
      maxQueue: this.s.maxQueue, contextLost: this.s.contextLost, contextRestored: this.s.contextRestored,
      agents: this.agents?.stats() ?? null,
    };
  }
}

/** ?keep=1 keeps every tile array after upload (the heap comparison §6 asks for). */
/** Scratch layer for one-off draws (core/prewarm uses 31). */
const DRAW_LAYER = 30;
const FORCE_UP = new URLSearchParams(globalThis.location?.search ?? '').get('forceup') !== '0';
const RESTRIP = new URLSearchParams(globalThis.location?.search ?? '').get('restrip') !== '0';
const PREMERGE = new URLSearchParams(globalThis.location?.search ?? '').get('premerge') !== '0';
const FOG_TEST = new URLSearchParams(globalThis.location?.search ?? '').get('spikefog') !== '0';
/** 0b: ?facfix=0 turns off the per-draw facade uniforms (plain flag, no inherited glow ranges). */
const FAC_MODE = new URLSearchParams(globalThis.location?.search ?? "").get("facfix");
const FAC_FIX = FAC_MODE !== "0";
const FORCE_LEVEL = (v => v === null ? null : Number(v))(new URLSearchParams(globalThis.location?.search ?? '').get('force'));
const FORCE_FOOT = new URLSearchParams(globalThis.location?.search ?? '').get('forcefoot') === '1';
const KEEP_ARRAYS = new URLSearchParams(globalThis.location?.search ?? '').get('keep') === '1';
function releaseArray(this: { array: unknown }) { if (!KEEP_ARRAYS) this.array = null; }
