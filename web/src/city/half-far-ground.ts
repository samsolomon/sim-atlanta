/** Camera trial only. A board owns the unjoined paint at its current resolution.
 * Edge operations describe how to derive the displayed canvas from that paint. */
import { CanvasTexture, SRGBColorSpace, type WebGLRenderer, type MeshLambertMaterial } from 'three';
import { sliceInput, type Build } from '../core/slice';
import { groundMapSize } from '../terrain/ground-map';
import type { TerrainCity } from '../terrain/transport-data';
import { blendSeam } from './north-seam-texture';

type Bounds = TerrainCity['bounds'];
type Point = { x: number; z: number };
type Paint = (half: boolean) => Build<CanvasTexture>;
type Edge = { other: Sheet; north: boolean; blend: number };
type Patch = (canvas: HTMLCanvasElement) => void;
interface Sheet {
  material: MeshLambertMaterial;
  bounds: Bounds;
  base: HTMLCanvasElement;
  half: boolean;
  paint: Paint;
  bind: (map: CanvasTexture) => void;
  patches: Set<Patch>;
  edge?: Edge;
  dirty: boolean;
  failed?: boolean;
}

export function distanceToBoard(p: Point, b: Bounds) {
  return Math.hypot(Math.max(0, b.minX - p.x, p.x - b.maxX), Math.max(0, b.minZ - p.z, p.z - b.maxZ));
}

export function halfAt(distance: number, half = false) {
  return distance > (half ? 900 : 1200);
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Resample only the shared edge. Work in each recipient's pixel grid, keeping
// the same physical width of filter padding on both sides of a mixed join.
export function paddedGround(own: HTMLCanvasElement, other: HTMLCanvasElement, north: boolean, half: boolean, blend: number) {
  const w = own.width, h = own.height, pad = half ? 8 : 16;
  const band = half ? Math.ceil(blend / 2) : blend;
  const rows = Math.max(pad, band);
  function strip(src: HTMLCanvasElement, bottom: boolean) {
    const edge = canvas(w, rows), n = Math.round(rows * src.height / h);
    edge.getContext('2d')!.drawImage(src, 0, bottom ? src.height - n : 0, src.width, n, 0, 0, w, rows);
    return edge;
  }
  const neighbour = strip(other, !north);
  const out = canvas(w, h + pad), ctx = out.getContext('2d')!;
  ctx.drawImage(own, 0, north ? 0 : pad);
  let adjacent = neighbour;
  if (band) {
    const mine = strip(own, north);
    const [a, b] = north ? blendSeam(mine, neighbour, band) : blendSeam(neighbour, mine, band);
    // Preserve the alpha mask instead of compositing the blended strip over itself.
    ctx.clearRect(0, north ? h - rows : pad, w, rows);
    ctx.drawImage(north ? a : b, 0, north ? h - rows : pad);
    adjacent = north ? b : a;
  }
  ctx.drawImage(adjacent, 0, north ? 0 : rows - pad, w, pad, 0, north ? h : 0, w, pad);
  return out;
}

function display(s: Sheet, base: HTMLCanvasElement, half: boolean) {
  let image = base;
  if (s.patches.size) {
    image = canvas(base.width, base.height);
    image.getContext('2d')!.drawImage(base, 0, 0);
    for (const patch of s.patches) patch(image);
  }
  if (s.edge) image = paddedGround(image, s.edge.other.base, s.edge.north, half, s.edge.blend);
  const map = new CanvasTexture(image);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  map.repeat.y = base.height / image.height;
  if (s.edge?.north) map.offset.y = 1 - map.repeat.y;
  map.updateMatrix();
  return map;
}

interface Job {
  sheet: Sheet;
  half: boolean;
  steps?: Build<CanvasTexture>;
  base?: HTMLCanvasElement;
  next?: CanvasTexture;
  day: number;
  start: number;
  paintMs: number;
  longest: number;
}

export class HalfFarGround {
  private sheets = new WeakMap<object, Sheet>();
  private job?: Job;
  constructor(private target: Point, private signal?: AbortSignal, private following = () => false) {}
  initial(b: Bounds) { return halfAt(distanceToBoard(this.target, b)); }
  pause(label: string | void) { return label === 'ground paused' || label === 'ground slice'; }
  get moving() { return !this.signal?.aborted && (sliceInput.dragging || performance.now() - sliceInput.inputAt < 150); }

  // Follow can run indefinitely. Let a required first mount progress in
  // background slices, but never while dragging. Replacements still wait.
  get pauseMount() { return this.moving && (sliceInput.dragging || !this.following()); }

  register(material: MeshLambertMaterial, bounds: Bounds, half: boolean, paint: Paint, bind: Sheet['bind']) {
    const map = material.map!;
    const full = groundMapSize(bounds, 'high');
    // A future promotion must already fit the admission ticket.
    map.userData.fullGroundBytes = Math.ceil(full.width * full.height * 16 / 3);
    this.sheets.set(material, { material, bounds, half, base: map.image, paint, bind, patches: new Set(), dirty: false });
  }

  private invalidate(s: Sheet) {
    if (this.job?.sheet === s) this.cancel();
    s.dirty = true;
    s.failed = false;
  }
  private cancel() {
    this.job?.next?.dispose();
    this.job = undefined;
  }

  join(north: object, south: object, blend = 0) {
    const a = this.sheets.get(north)!, b = this.sheets.get(south)!;
    a.edge = { other: b, north: true, blend };
    b.edge = { other: a, north: false, blend };
    this.invalidate(a); this.invalidate(b);
    return () => {
      for (const s of [a, b]) {
        s.edge = undefined;
        this.invalidate(s);
      }
    };
  }

  repair(material: object, patch: Patch) {
    const s = this.sheets.get(material)!;
    s.patches.add(patch);
    this.invalidate(s);
    return () => { s.patches.delete(patch); this.invalidate(s); };
  }

  frame(target: Point, areas: ReadonlyMap<string, {board: {material: object}}>, renderer: WebGLRenderer) {
    this.target = target;
    if (this.signal?.aborted || this.moving) { this.cancel(); return; }
    let best: Sheet | undefined, rank = Infinity, name = '';
    for (const [id, area] of areas) {
      const s = this.sheets.get(area.board.material);
      if (!s || s.failed) continue;
      const d = distanceToBoard(target, s.bounds);
      const half = halfAt(d, s.half);
      if (half === s.half && !s.dirty) continue;
      const score = d + (half ? 20000 : 0);
      if (score < rank) { best = s; rank = score; name = id; }
    }
    const s = best;
    if (this.job && (this.job.sheet !== s || this.job.day !== sliceInput.dayOfYear)) this.cancel();
    if (!s) return;
    const half = halfAt(distanceToBoard(target, s.bounds), s.half);
    if (this.job && this.job.half !== half) this.cancel();
    const t = performance.now();
    const job: Job = this.job ??= { sheet: s, half, start: t, day: sliceInput.dayOfYear, paintMs: 0, longest: 0,
      steps: half !== s.half ? s.paint(half) : undefined, base: half === s.half ? s.base : undefined };
    try {
      if (!job.next) {
        if (job.steps) {
          do {
            const step = job.steps.next();
            if (step.done) {
              job.base = step.value.image;
              step.value.dispose();
              job.steps = undefined;
              break;
            }
          } while (performance.now() - t < 2);
        } else job.next = display(s, job.base!, half);
        const ms = performance.now() - t;
        job.paintMs += ms; job.longest = Math.max(ms, job.longest);
        return;
      }
      const old = s.material.map!;
      const map = job.next;
      map.userData.fullGroundBytes = old.userData.fullGroundBytes;
      const gl = renderer.getContext();
      renderer.initTexture(map);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('Ground upload failed');
      s.bind(map);
      old.dispose();
      s.base = job.base!;
      if (half !== s.half && s.edge) this.invalidate(s.edge.other);
      s.half = half;
      s.dirty = false;
      this.job = undefined;
      performance.mark('halfFarGround', { detail: { name, half, paintMs: job.paintMs, longest: job.longest,
        uploadMs: performance.now() - t, elapsed: performance.now() - job.start } });
    } catch (error) {
      this.cancel();
      s.failed = true;
      console.warn('Keeping previous ground map', name, error);
    }
  }
}
