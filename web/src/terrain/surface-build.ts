import { gradeNorthBanks, springBankCells } from './north-banks';
import { isLandingFloor, seatLandingEdges } from '../../../pipeline/prototypes/highway-four-ground/landing';
import { gradeSouthboundSteps, isR16Ground } from '../../../pipeline/prototypes/highway-four-ground/grade';
import { runSync, type Build } from '../core/slice';
/**
 * The ground surface's geometry as pure functions over typed arrays: no DOM, no three.js objects,
 * so it runs in a Worker (terrain/surface-worker.ts) and later at build time in the pipeline.
 * GroundSurface (surface.ts) calls the same code, so both paths draw the same triangles.
 */
import underpassFloors from '../../../pipeline/prototypes/connector-footprint/underpass-floors.json';
import { conformCutEdgesSteps } from './conform-cut-edges';
import { slotPlanes, ClipScratch, splitConvex, subtractSlot, type OpenSlot } from './openings';

export type JoiningEdge = { x: number; minZ: number; maxZ: number } | { z: number; minX: number; maxX: number };
export type TerrainJoins = JoiningEdge | JoiningEdge[];
export const joinList = (join?: TerrainJoins): JoiningEdge[] => Array.isArray(join) ? join : join ? [join] : [];
export type TerrainQuality = 'low' | 'high';

/**
 * A hard surface the drawn terrain must yield to, such as a stair run cut into a
 * slope. Inside the convex `ring` the terrain is lowered, never raised, to at most
 * `floor(x, z)`. A vertical skirt closes the step at the ring. The floor must be
 * linear (or concave) over the ring, so the drawn triangles stay below it between
 * vertices too, at both tiers.
 */
export interface GroundYield {
  /** A graded earth surface can also fill below its design height. Other yields only cut. */
  grade?: boolean;
  conformEdges?: boolean;
  /** The step at this ring gets vertices of its own, each side of it apart. A step sharing the flat
   * ground's vertices averages its vertical normal into them: a dark tooth on every triangle along
   * the edge, which shows where the step is metres high (the lost deck's walls). */
  crisp?: boolean;
  ring: readonly (readonly [number, number])[];
  /** Never reads the surface being carved: a local carve keeps the blocks no new yield touches as
   * they were, where a full rebuild would evaluate every floor again on the carved surface. */
  floor(x: number, z: number, originalY?: number): number;
}

/** The plain numbers of a ground manifest the mesh needs. */
export interface SurfaceSpec {
  rows: number; cols: number; stepM: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  sha256: string; sceneZeroNavd88M: number;
}

/**
 * How many multiples of a plane tolerance a point can lie past a footprint's bounding box and
 * still pass every edge plane: a corner of the widened polygon reaches 1 / sin(angle / 2).
 * Infinite, so nothing is rejected early, where that bound does not hold: a reflex or folded
 * corner, or a repeated vertex.
 */
export function cornerReach(ring: readonly (readonly [number, number])[], sign: number) {
  let reach = 1;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
    const ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1];
    const lengths = Math.hypot(ux, uz) * Math.hypot(vx, vz);
    if (!lengths || sign * (vx * uz - vz * ux) < 0) return Infinity;
    const halfSine = Math.sqrt(Math.max(0, (1 - (ux * vx + uz * vz) / lengths) / 2));
    if (halfSine < 1e-6) return Infinity;
    reach = Math.max(reach, 1 / halfSine);
  }
  return reach;
}

export function yieldPlanes(y: GroundYield) {
  const ring = y.ring;
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    area += ax * bz - bx * az;
  }
  if (ring.length < 3 || !Number.isFinite(area) || Math.abs(area) < 1e-6) throw new Error('Invalid ground yield ring');
  const sign = area > 0 ? 1 : -1;
  const planes = ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], len = Math.hypot(bx - ax, bz - az);
    return (x: number, _y: number, z: number) => sign * ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / len;
  });
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
  return { source: y, planes, reach: cornerReach(ring, sign), grade: y.grade, conformEdges:y.conformEdges, crisp: y.crisp, floor: y.floor, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}


type Footprint = ReturnType<typeof yieldPlanes>;

/** Whether a point is within `eps` of a footprint: its planes, behind a box test that only skips
 * footprints the planes would reject (footprint-pretest.test.ts). */
export function footprintContains(y: Footprint, x: number, z: number, eps: number) {
  const margin = y.reach === Infinity ? Infinity : y.reach * eps + 1e-6;
  if (x < y.minX - margin || x > y.maxX + margin || z < y.minZ - margin || z > y.maxZ + margin) return false;
  for (let i = 0; i < y.planes.length; i++) if (!(y.planes[i](x, 0, z) >= -eps)) return false;
  return true;
}

/** Whether a face lies wholly outside a footprint's box, so the footprint cannot split it. Asking
 * splitConvex anyway returns the face unchanged, but first allocates cut vertices nothing draws. */
export function apartFromFootprint(y: Footprint, pos: readonly number[], face: readonly number[]) {
  if (y.reach === Infinity) return false;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const i of face) {
    const x = pos[3 * i], z = pos[3 * i + 2];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return maxX < y.minX - 1e-6 || minX > y.maxX + 1e-6 || maxZ < y.minZ - 1e-6 || minZ > y.maxZ + 1e-6;
}

/** Scene heights per grid node (NaN in voids), with the inferred underpass pavement applied. */
export function nodeHeights(spec: SurfaceSpec, node: (row: number, col: number) => number | null) {
  const { rows, cols, sceneZeroNavd88M } = spec;
  const heights = new Float32Array(rows * cols);
  let minY = Infinity;
  for (let i = 0; i < heights.length; i++) {
    const h = node(Math.floor(i / cols), i % cols);
    heights[i] = h === null ? NaN : h - sceneZeroNavd88M;
    if (h !== null) minY = Math.min(minY, heights[i]);
  }
  // Occluded freeway pavement is inferred from class-2 returns at its portals.
  // Apply the exposed-pavement interpolation before tessellation at either quality.
  const patches: Record<string, number[][]> = underpassFloors;
  for (const [i, navd] of patches[spec.sha256] ?? []) heights[i] = navd - sceneZeroNavd88M;
  gradeNorthBanks(spec, heights);
  if (!Number.isFinite(minY)) throw new Error('Ground grid is empty');
  return { heights, minY };
}

// Each block is at most 2 × 2 source cells. High keeps all four; low merges flat
// blocks and stitches their shared edges to any neighbour that needs 5 m detail.
export function tessellate(spec: SurfaceSpec, heights: Float32Array, quality: TerrainQuality,
  openings: readonly OpenSlot[] = [], join?: TerrainJoins, yieldList: readonly GroundYield[] = []) {
  return runSync(tessellateSteps(spec, heights, quality, openings, join, yieldList));
}

/** Patched blocks taken as built and patched blocks clipped at runtime (perf summary). */
export const patchStats = { adopted: 0, fallbacks: 0 };

/** What a local carve needs of the previous build: its mesh (float32 positions are exact for grid
 * nodes), its block ranges and detail, and its node and lowered vertices. */
export interface LocalCarvePrev {
  pos: ArrayLike<number>; uv: ArrayLike<number>; indices: ArrayLike<number>; starts: Uint32Array;
  detail: Uint8Array; remap: Int32Array; lowered: ReadonlyMap<number, number>;
}
/** A local carve (road kit; Sam's cut banks): rebuild only `blocks` (those the new yields reach and
 * every neighbour, since skirts look one block around), keep every other block's faces as built. */
export interface LocalCarve { prev: LocalCarvePrev; blocks: Set<number> }

/**
 * A ground patch (road kit 4, coordinator 2026-11-29): the faces of the blocks a set of cut yields
 * carves, clipped in the pipeline (`pnpm data:grade`), so the browser takes them as built instead of
 * clipping. Per block: its fingerprint (blockPrint) and its faces, each corner a grid node
 * (`-1 - node`), a lowered grid node (an index into `xyz` with `node[i] >= 0`) or a new vertex.
 */
export interface GroundPatch {
  yields: WeakSet<GroundYield>;
  blocks: Map<number, { print: number; faces: Int32Array }>;
  xyz: Float32Array;
  node: Int32Array;
}
/** Faces a tessellation captured for a patch, per block, with each corner's provenance. */
export type PatchCapture = Map<number, { print: number; corners: ({ node: number } | { xyz: [number, number, number]; lowered?: number; id: number })[] }>;

/** A block's fingerprint: what its faces depend on besides its yields (FNV-1a over the node
 * heights of it and its neighbours, their detail and openings). A patched block whose print differs
 * at runtime is clipped there instead. */
export function blockPrint(spec: SurfaceSpec, heights: Float32Array, detail: Uint8Array, slotBlocks: ReadonlyMap<number, unknown[]>, k: number) {
  const { rows, cols } = spec, blockCols = Math.ceil((cols - 1) / 2), blockRows = Math.ceil((rows - 1) / 2);
  const bx = k % blockCols, bz = Math.floor(k / blockCols);
  let h = 0x811c9dc5 >>> 0;
  const mix = (v: number) => { h ^= v >>> 0; h = Math.imul(h, 0x01000193) >>> 0; };
  const f = new Float32Array(1), u = new Uint32Array(f.buffer);
  for (let r = Math.max(0, 2 * bz - 2); r <= Math.min(rows - 1, 2 * bz + 4); r++)
    for (let c = Math.max(0, 2 * bx - 2); c <= Math.min(cols - 1, 2 * bx + 4); c++) { f[0] = heights[r * cols + c]; mix(u[0]); }
  for (let r = bz - 1; r <= bz + 1; r++) for (let c = bx - 1; c <= bx + 1; c++) {
    if (r < 0 || c < 0 || r >= blockRows || c >= blockCols) { mix(0xffffffff); continue; }
    mix(detail[r * blockCols + c]); mix(slotBlocks.get(r * blockCols + c)?.length ?? 0);
  }
  return h;
}
/** The blocks a local carve rebuilds for these new yields, or null when only a full build is right:
 * a board whose grid is regraded after tessellation (gradeSouthbound) or a yield that conforms cut
 * edges or seats landings, all of which work across the whole mesh. */
export function localCarveBlocks(spec: SurfaceSpec, added: readonly GroundYield[], all: readonly GroundYield[]) {
  const { bounds, stepM, rows, cols } = spec;
  if (bounds.minX === -1000 && bounds.maxX === 1800 && ((bounds.minZ === -6500 && bounds.maxZ === -5700) || (bounds.minZ === -4900 && bounds.maxZ === -4100))) return null;
  if (all.some(y => y.conformEdges) || all.some(isLandingFloor)) return null;
  const blockCols = Math.ceil((cols - 1) / 2), blockRows = Math.ceil((rows - 1) / 2);
  const blocks = new Set<number>();
  for (const y of added.map(yieldPlanes)) {
    const c0 = Math.floor((y.minX - bounds.minX) / (2 * stepM)) - 1, c1 = Math.floor((y.maxX - bounds.minX) / (2 * stepM)) + 1;
    const r0 = Math.floor((y.minZ - bounds.minZ) / (2 * stepM)) - 1, r1 = Math.floor((y.maxZ - bounds.minZ) / (2 * stepM)) + 1;
    for (let r = Math.max(0, r0); r <= Math.min(blockRows - 1, r1); r++)
      for (let c = Math.max(0, c0); c <= Math.min(blockCols - 1, c1); c++) blocks.add(r * blockCols + c);
  }
  return blocks;
}

/** tessellate as a build that yields every 2 block rows, sooner where footprints are dense
 * (core/slice.ts); same triangles, same order. */
export function* tessellateSteps(spec: SurfaceSpec, heights: Float32Array, quality: TerrainQuality,
  openings: readonly OpenSlot[] = [], join?: TerrainJoins, yieldList: readonly GroundYield[] = [], local?: LocalCarve,
  patch?: { take?: GroundPatch; capture?: { blocks: Set<number>; into: PatchCapture } }) {
    const { rows, cols, stepM, bounds } = spec;
    const bankCells = springBankCells(spec);
    // R16 is repeatedly evicted and rebuilt. Keep the opening rows at their original cadence.
    const fine = isR16Ground(bounds);
    const workPerStep = fine ? 512 : 1500;
    const blockCols = Math.ceil((cols - 1) / 2);
    const blockRows = Math.ceil((rows - 1) / 2);
    // A local carve keeps the previous build's block detail (it depends on heights and joins only).
    const detail = local ? local.prev.detail : new Uint8Array(blockRows * blockCols);
    const starts = new Uint32Array(detail.length + 1);
    const joins = joinList(join);
    if (!local) for (let k = 0; k < detail.length; k++) {
      if (fine && k % 512 === 511) yield 'ground detail';
      const x = 2 * (k % blockCols), z = 2 * Math.floor(k / blockCols);
      const bx = bounds.minX + x * stepM, bz = bounds.minZ + z * stepM, size = 2 * stepM;
      const onJoin = joins.some(edge => 'x' in edge
        ? (bx === edge.x || bx + size === edge.x) && bz < edge.maxZ && bz + size > edge.minZ
        : (bz === edge.z || bz + size === edge.z) && bx < edge.maxX && bx + size > edge.minX);
      if (quality === 'high' || onJoin || x + 2 >= cols || z + 2 >= rows) {
        detail[k] = 1;
        continue;
      }
      const nw = z * cols + x, ne = nw + 2, sw = nw + 2 * cols, se = sw + 2;
      // Check all five omitted nodes against the candidate pair of coarse triangles.
      const close = (a: number, b: number) =>
        Math.abs(heights[(a + b) / 2] - (heights[a] + heights[b]) / 2) <= 0.20;
      if (!(close(nw, ne) && close(nw, sw) && close(ne, sw) && close(ne, se) && close(sw, se))) detail[k] = 1;
    }
    // A local carve starts from the previous mesh: its vertices stay (untouched blocks keep using
    // them), and the touched blocks' faces are rebuilt onto them, new vertices appended.
    const plain = (a: ArrayLike<number>) => { const out = new Array<number>(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i]; return out; };
    // A dense R16 carve already needs about a grid of vertices. Reserve it
    // once instead of growing and copying both arrays throughout the pass.
    const reserve = fine ? heights.length : 0;
    const pos = local ? plain(local.prev.pos) : new Array<number>(reserve * 3);
    const uv = local ? plain(local.prev.uv) : new Array<number>(reserve * 2);
    const indices = new Array<number>(reserve * 6);
    let vertices = local ? pos.length / 3 : 0, written = 0;
    const remap = local ? local.prev.remap.slice() : new Int32Array(heights.length).fill(-1);
    const add = (x: number, y: number, z: number) => {
      const i = vertices++;
      pos[3*i] = x; pos[3*i+1] = y; pos[3*i+2] = z;
      uv[2*i] = (x - bounds.minX) / (bounds.maxX - bounds.minX);
      uv[2*i+1] = (bounds.maxZ - z) / (bounds.maxZ - bounds.minZ);
      return i;
    };
    // Restrict polygon clipping to blocks touched by an explicitly supplied opening.
    const slots = new Map<number, ReturnType<typeof slotPlanes>[]>();
    for (const slot of openings.map(slotPlanes)) {
      const col = (x: number) => Math.floor((x - bounds.minX) / (2 * stepM));
      const row = (z: number) => Math.floor((z - bounds.minZ) / (2 * stepM));
      for (let r = Math.max(0, row(slot.minZ)); r <= Math.min(blockRows - 1, row(slot.maxZ)); r++) {
        for (let c = Math.max(0, col(slot.minX)); c <= Math.min(blockCols - 1, col(slot.maxX)); c++) {
          const key = r * blockCols + c;
          if (!slots.has(key)) slots.set(key, []);
          slots.get(key)!.push(slot);
        }
      }
    }
    const vertex = (i: number) => {
      if (remap[i] < 0) {
        const x = i % cols, z = Math.floor(i / cols);
        remap[i] = add(bounds.minX + x * stepM, heights[i], bounds.minZ + z * stepM);
      }
      return remap[i];
    };
    // Hard-surface yields, indexed by block like the openings.
    const yieldBlocks = new Map<number, ReturnType<typeof yieldPlanes>[]>();
    for (let i = 0; i < yieldList.length; i++) {
      if (fine && i % 128 === 127) yield 'ground footprints';
      const y = yieldPlanes(yieldList[i]);
      const col = (x: number) => Math.floor((x - bounds.minX) / (2 * stepM));
      const row = (z: number) => Math.floor((z - bounds.minZ) / (2 * stepM));
      for (let r = Math.max(0, row(y.minZ)); r <= Math.min(blockRows - 1, row(y.maxZ)); r++) {
        for (let c = Math.max(0, col(y.minX)); c <= Math.min(blockCols - 1, col(y.maxX)); c++) {
          const key = r * blockCols + c;
          if (!yieldBlocks.has(key)) yieldBlocks.set(key, []);
          yieldBlocks.get(key)!.push(y);
        }
      }
    }
    // Yields may abut or overlap (a run of graded-cutting triangles). A vertex takes the
    // lowest floor of every yield that contains it, so faces of neighbouring yields meet
    // at the same height, and a skirt is drawn only where no yield lies beyond the edge.
    // Cached per block: a dense run of yields is asked for once per clipped vertex.
    // A block takes its patch only where every yield in it and its neighbours is the patch's own.
    const patchable = (k: number) => {
      const t = patch?.take; if (!t) return false;
      const bx = k % blockCols, bz = Math.floor(k / blockCols);
      for (let r = bz - 1; r <= bz + 1; r++) for (let c = bx - 1; c <= bx + 1; c++) {
        if (r < 0 || c < 0 || r >= blockRows || c >= blockCols) continue;
        for (const y of yieldBlocks.get(r * blockCols + c) ?? []) if (!t.yields.has(y.source)) return false;
      }
      return true;
    };
    const nearby = new Map<number, ReturnType<typeof yieldPlanes>[]>();
    const nearYields = (x: number, z: number) => {
      const c = Math.floor((x - bounds.minX) / (2 * stepM)), r = Math.floor((z - bounds.minZ) / (2 * stepM));
      const key = r * 65536 + c;
      let list = nearby.get(key);
      if (!list) {
        const out = new Set<ReturnType<typeof yieldPlanes>>();
        for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++)
          if (rr >= 0 && cc >= 0 && rr < blockRows && cc < blockCols) for (const y of yieldBlocks.get(rr * blockCols + cc) ?? []) out.add(y);
        nearby.set(key, list = [...out]);
      }
      return list;
    };
    // A local carve seeds the previous build's lowered vertices: a node an untouched block also
    // lowers keeps one vertex (one normal), as a full build would, where its height still agrees.
    const lowered = new Map<number, number>(local?.prev.lowered);
    const lower = (i: number) => {
      const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2];
      let f = Infinity;
      let designed = y;
      for (const yd of nearYields(x, z)) if (footprintContains(yd, x, z, 1e-6)) {
        const height = yd.floor(x, z, y);
        if (yd.grade) designed = height;
        else f = Math.min(f, height);
      }
      f = Math.min(designed, f);
      if (Math.abs(y - f) < 1e-7) return i;
      let j = lowered.get(i);
      if (j !== undefined && Math.abs(pos[3 * j + 1] - f) > 1e-4) j = undefined;
      if (j === undefined) lowered.set(i, j = add(x, f, z));
      return j;
    };
    const emit = (f: number[]) => {
      for (let j = 1; j + 1 < f.length; j++) {
        indices[written++] = f[0]; indices[written++] = f[j]; indices[written++] = f[j + 1];
      }
    };
    // Face-against-footprint tests since the last yield: a dense block costs far more than a plain row.
    let work = 0;
    let blockSlots: ReturnType<typeof slotPlanes>[] | undefined;
    let blockYields: ReturnType<typeof yieldPlanes>[] | undefined;
    // One triangle can meet hundreds of footprints; past this many in its block, clipping it is a
    // build of its own that pauses between them. Fewer are clipped at once, at no generator's cost.
    const CROWDED = 64;
    const scratch = new ClipScratch();
    const firstFaces: number[][] = [];
    const tri = (a: number, b: number, c: number) => {
      const ia = vertex(a), ib = vertex(b), ic = vertex(c);
      if (!blockSlots && !blockYields) {
        indices[written++] = ia; indices[written++] = ib; indices[written++] = ic;
        return undefined;
      }
      scratch.reset();
      const triangle = scratch.face();
      triangle.push(ia, ib, ic);
      firstFaces[0] = triangle;
      let faces = firstFaces;
      if (blockSlots) for (const slot of blockSlots) faces = faces.flatMap(f => subtractSlot(f, slot.planes, pos, add));
      if (blockYields && blockYields.length > CROWDED) return clipCrowded(faces, blockYields, ia, ib, ic);
      if (blockYields) for (let i = 0; i < blockYields.length; i++) faces = clipBy(faces, blockYields[i], ia, ib, ic);
      for (let i = 0; i < faces.length; i++) emit(faces[i]);
      return undefined;
    };
    function* clipCrowded(faces: number[][], footprints: ReturnType<typeof yieldPlanes>[], ia: number, ib: number, ic: number): Build<void> {
      for (const y of footprints) {
        if (work > workPerStep) { yield 'ground rows'; work = 0; }
        faces = clipBy(faces, y, ia, ib, ic);
      }
      for (const f of faces) emit(f);
    }
    /** The pieces of one triangle after one footprint has cut and lowered them. */
    function clipBy(faces: number[][], y: ReturnType<typeof yieldPlanes>, ia: number, ib: number, ic: number): number[][] {
      work += faces.length;
      // splitConvex can allocate temporary intersections before rejecting a face.
      // Keep a tee's extended clip lines off the neighbouring board rim.
      if (y.grade && (
        Math.max(pos[3*ia], pos[3*ib], pos[3*ic]) < y.minX || Math.min(pos[3*ia], pos[3*ib], pos[3*ic]) > y.maxX ||
        Math.max(pos[3*ia+2], pos[3*ib+2], pos[3*ic+2]) < y.minZ || Math.min(pos[3*ia+2], pos[3*ib+2], pos[3*ic+2]) > y.maxZ
      )) return faces;
      // Most footprints miss. Keep the original list until a face actually changes.
      let result: number[][] | undefined;
      for (let i = 0; i < faces.length; i++) {
        const f = faces[i];
        if (apartFromFootprint(y, pos, f)) { result?.push(f); continue; }
        const { inside, outside } = splitConvex(f, y.planes, pos, add, scratch);
        if (!inside && outside.length === 1 && outside[0] === f) { result?.push(f); continue; }
        result ??= faces.slice(0, i);
        result.push(...outside);
        if (!inside) continue;
        const low = scratch.face();
        let changed = false;
        for (let k = 0; k < inside.length; k++) {
          const v = lower(inside[k]);
          low.push(v);
          if (v !== inside[k]) changed = true;
        }
        if (!changed) { result.push(inside); continue; }
        emit(low);
        // Skirt each footprint edge where the inside dropped, seen from either side.
        for (let k = 0; k < inside.length; k++) {
          const n = (k + 1) % inside.length, p = inside[k], q = inside[n];
          if (low[k] === p && low[n] === q) continue;
          const edge = y.planes.findIndex(plane =>
            Math.abs(plane(pos[3*p], 0, pos[3*p+2])) < 1e-6 && Math.abs(plane(pos[3*q], 0, pos[3*q+2])) < 1e-6);
          if (edge < 0) continue;
          // Just beyond the edge's midpoint, square to the footprint edge on its outer side. (Away
          // from the piece's centre fails for a sliver along the edge: that direction runs nearly
          // parallel to it, the probe stays inside, and a skirt stood between two yields, F2.)
          const mx = (pos[3*p] + pos[3*q]) / 2, mz = (pos[3*p+2] + pos[3*q+2]) / 2;
          const ex = pos[3*q] - pos[3*p], ez = pos[3*q+2] - pos[3*p+2], el = Math.hypot(ex, ez) || 1;
          const side = y.planes[edge](mx - ez / el * 1e-3, 0, mz + ex / el * 1e-3) < 0 ? 1 : -1;
          const bx = mx - side * ez / el * 1e-3, bz = mz + side * ex / el * 1e-3;
          if (nearYields(bx, bz).some(other => other !== y && footprintContains(other, bx, bz, 0))) continue;
          for (const side of [[p, q, low[n], low[k]], [low[k], low[n], q, p]]) {
            const face = side.filter((v, i, all) => all.indexOf(v) === i);
            emit(y.crisp ? face.map(v => add(pos[3*v], pos[3*v+1], pos[3*v+2])) : face);
          }
        }
      }
      return result ?? faces;
    }
    const batch = fine ? 128 : 2 * blockCols;
    for (let k = 0; k < detail.length; k++) {
      if (k % batch === batch - 1 || work > workPerStep) { yield 'ground rows'; work = 0; }
      starts[k] = written;
      if (local && !local.blocks.has(k)) {
        for (let t = local.prev.starts[k]; t < local.prev.starts[k + 1]; t++) indices[written++] = local.prev.indices[t];
        continue;
      }
      // A patched block: its faces as the pipeline clipped them, where nothing but the patch's own
      // yields reaches it or its neighbours and its fingerprint still holds.
      const taken = patch?.take?.blocks.get(k);
      if (taken && patchable(k) && blockPrint(spec, heights, detail, slots, k) === taken.print) {
        const fresh = new Map<number, number>();
        const corner = (ref: number) => {
          if (ref < 0) return vertex(-1 - ref);
          let v = fresh.get(ref);
          if (v === undefined) {
            const t = patch!.take!, n = t.node[ref];
            const key = n >= 0 ? vertex(n) : -1;
            if (key >= 0) { const known = lowered.get(key); if (known !== undefined && Math.abs(pos[3 * known + 1] - t.xyz[3 * ref + 1]) <= 1e-4) v = known; }
            if (v === undefined) v = add(t.xyz[3 * ref], t.xyz[3 * ref + 1], t.xyz[3 * ref + 2]);
            if (key >= 0) lowered.set(key, v);
            fresh.set(ref, v);
          }
          return v;
        };
        for (let t = 0; t < taken.faces.length; t++) indices[written++] = corner(taken.faces[t]);
        patchStats.adopted++;
        continue;
      }
      if (taken) patchStats.fallbacks++;
      blockSlots = slots.get(k);
      blockYields = yieldBlocks.get(k);
      const bx = k % blockCols, bz = Math.floor(k / blockCols);
      const x = 2 * bx, z = 2 * bz;
      if (detail[k]) {
        for (let r = z; r < Math.min(z + 2, rows - 1); r++) {
          for (let c = x; c < Math.min(x + 2, cols - 1); c++) {
            const a = r * cols + c, b = a + cols;
            // Never bridge a void with a coarse face. Omit the entire invalid source cell.
            if (!Number.isFinite(heights[a] + heights[a + 1] + heights[b] + heights[b + 1])) continue;
            const alongBank = bankCells?.has(a);
            const first = tri(a, b, alongBank ? b + 1 : a + 1);
            if (first) yield* first;
            const second = tri(alongBank ? a : b, b + 1, a + 1);
            if (second) yield* second;
          }
        }
        continue;
      }
      const nw = z * cols + x, ne = nw + 2, sw = nw + 2 * cols, se = sw + 2;
      const ring = [nw];
      if (bx && detail[k - 1]) ring.push(nw + cols);
      ring.push(sw);
      if (bz + 1 < blockRows && detail[k + blockCols]) ring.push(sw + 1);
      ring.push(se);
      if (bx + 1 < blockCols && detail[k + 1]) ring.push(ne + cols);
      ring.push(ne);
      if (bz && detail[k - blockCols]) ring.push(nw + 1);
      if (ring.length === 4) {
        const first = tri(nw, sw, ne);
        if (first) yield* first;
        const second = tri(sw, se, ne);
        if (second) yield* second;
      } else {
        for (let i = 0; i < ring.length; i++) {
          const fan = tri(nw + cols + 1, ring[i], ring[(i + 1) % ring.length]);
          if (fan) yield* fan;
        }
      }
    }
    pos.length = vertices * 3;
    uv.length = vertices * 2;
    indices.length = starts[detail.length] = written;
    if (patch?.capture) {
      const nodeOf = new Map<number, number>(), loweredOf = new Map<number, number>();
      for (let n = 0; n < remap.length; n++) if (remap[n] >= 0) nodeOf.set(remap[n], n);
      // lowered is keyed by the vertex it lowers; a patch names a lowered grid node by its node.
      for (const [i, v] of lowered) { const n = nodeOf.get(i); if (n !== undefined) loweredOf.set(v, n); }
      for (const k of patch.capture.blocks) {
        const corners: ({ node: number } | { xyz: [number, number, number]; lowered?: number; id: number })[] = [];
        for (let t = starts[k]; t < starts[k + 1]; t++) {
          const v = indices[t], n = nodeOf.get(v);
          corners.push(n !== undefined ? { node: n } : { xyz: [pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]], lowered: loweredOf.get(v), id: v });
        }
        patch.capture.into.set(k, { print: blockPrint(spec, heights, detail, slots, k), corners });
      }
    }
    const result = { pos, uv, indices, starts, blockCols, state: { detail, remap, lowered } };
    if (yieldList.some(y=>y.conformEdges)) {
      const grades = new Set<number>(), cuts = new Set<number>();
      for (const [block, yields] of yieldBlocks) {
        if (yields.some(y => y.conformEdges && !y.grade)) cuts.add(block);
        else if (yields.some(y => y.conformEdges)) grades.add(block);
      }
      yield 'ground rows';
      // The banks of a continuous grade have one height at every edge vertex.
      // A stepped cut keeps its upper and lower surfaces separate.
      if (grades.size) yield* conformCutEdgesSteps(result, grades);
      if (cuts.size) yield* conformCutEdgesSteps(result, cuts, (x,z)=>{
        let floor=Infinity;
        for (const y of nearYields(x,z)) if (y.conformEdges && footprintContains(y,x,z,1e-6)) {
          floor=Math.min(floor,y.floor(x,z));
        }
        return floor;
      });
    }
    yield 'ground rows';
    const graded = yield* gradeSouthboundSteps(result, spec.bounds);
    yield 'ground rows';
    yield* seatLandingEdges(graded.pos, yieldList);
    return graded;
}

/**
 * A far-view mesh: a quadtree of square cells (5 m up to `maxCellM`), each the two triangles on
 * the sw–ne diagonal, accepted when every DEM node inside lies within `errorM` of them. See
 * GroundSurface.farGeometry.
 */
/** `lower`: drop interior vertices by the most any of their cells' planes rise above the DEM,
 * so nothing drawn on the ground (roads, ballast, building bases, trees) is buried by the
 * coarser surface; rim nodes stay exact for the seams and side walls. */
export function farSurface(spec: SurfaceSpec, heights: Float32Array, openings: readonly OpenSlot[], errorM: number, maxCellM = 160, lower = false) {
  return runSync(farSurfaceSteps(spec, heights, openings, errorM, maxCellM, lower));
}

/** farSurface as a build that yields every few dozen cells, leaves and triangles (core/slice.ts). */
export function* farSurfaceSteps(spec: SurfaceSpec, heights: Float32Array, openings: readonly OpenSlot[], errorM: number, maxCellM = 160, lower = false): Build<{ pos: number[]; uv: number[]; indices: number[] }> {
    const { rows, cols, stepM, bounds } = spec;
    const cellsX = cols - 1, cellsZ = rows - 1;
    const maxSize = 2 ** Math.floor(Math.log2(Math.max(1, maxCellM / stepM)));
    const slots = openings.map(slotPlanes);
    const slotCell = new Uint8Array(cellsX * cellsZ);
    for (const sl of slots) {
      const c0 = Math.max(0, Math.floor((sl.minX - bounds.minX) / stepM) - 1), c1 = Math.min(cellsX - 1, Math.floor((sl.maxX - bounds.minX) / stepM) + 1);
      const r0 = Math.max(0, Math.floor((sl.minZ - bounds.minZ) / stepM) - 1), r1 = Math.min(cellsZ - 1, Math.floor((sl.maxZ - bounds.minZ) / stepM) + 1);
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) slotCell[r * cellsX + c] = 1;
    }
    // Leaves: origin (cell units) and size; `leafAt` maps each 5 m cell to its leaf (-1: void).
    const lx: number[] = [], lz: number[] = [], ls: number[] = [];
    const leafAt = new Int32Array(cellsX * cellsZ).fill(-1);
    const node = (c: number, r: number) => r * cols + c;
    let excess = 0;
    const le: number[] = [];
    const accept = (cx: number, cz: number, s: number) => {
      excess = 0;
      const nw = heights[node(cx, cz)], ne = heights[node(cx + s, cz)], sw = heights[node(cx, cz + s)], se = heights[node(cx + s, cz + s)];
      for (let r = 0; r <= s; r++) for (let c = 0; c <= s; c++) {
        const h = heights[node(cx + c, cz + r)];
        if (!Number.isFinite(h)) return false;
        const plane = c + r <= s ? nw + (ne - nw) * c / s + (sw - nw) * r / s : se + (sw - se) * (s - c) / s + (ne - se) * (s - r) / s;
        if (Math.abs(h - plane) > errorM) return false;
        if (plane - h > excess) excess = plane - h;
      }
      for (let r = cz; r < cz + s; r++) for (let c = cx; c < cx + s; c++) if (slotCell[r * cellsX + c]) return false;
      return true;
    };
    const place = (cx: number, cz: number, s: number) => {
      const id = ls.length; lx.push(cx); lz.push(cz); ls.push(s); le.push(s > 1 ? excess : 0);
      for (let r = cz; r < cz + s; r++) for (let c = cx; c < cx + s; c++) leafAt[r * cellsX + c] = id;
    };
    let work = 0;
    function* split(cx: number, cz: number, s: number): Generator<string, void, void> {
      if (cx >= cellsX || cz >= cellsZ) return;
      if (s === 1) {
        const h = [node(cx, cz), node(cx + 1, cz), node(cx, cz + 1), node(cx + 1, cz + 1)].map(i => heights[i]);
        if (h.every(Number.isFinite)) place(cx, cz, 1);
        return;
      }
      // accept() scans (s+1)² nodes: count that work and hand back control every few thousand.
      work += (s + 1) * (s + 1);
      if (work > 512) { work = 0; yield 'far cells'; }
      if (cx + s <= cellsX && cz + s <= cellsZ && accept(cx, cz, s)) { place(cx, cz, s); return; }
      const h = s / 2;
      yield* split(cx, cz, h); yield* split(cx + h, cz, h); yield* split(cx, cz + h, h); yield* split(cx + h, cz + h, h);
    }
    for (let cz = 0; cz < cellsZ; cz += maxSize) for (let cx = 0; cx < cellsX; cx += maxSize) yield* split(cx, cz, maxSize);
    const pos: number[] = [], uv: number[] = [], indices: number[] = [];
    const remap = new Map<number, number>();
    const add = (x: number, y: number, z: number) => {
      const i = pos.length / 3;
      pos.push(x, y, z);
      uv.push((x - bounds.minX) / (bounds.maxX - bounds.minX), (bounds.maxZ - z) / (bounds.maxZ - bounds.minZ));
      return i;
    };
    const drop = new Float32Array(lower ? rows * cols : 0);
    let dropWork = 0;
    if (lower) for (let id = 0; id < ls.length; id++) {
      const e = le[id];
      if (!(e > 0)) continue;
      const cx = lx[id], cz = lz[id], s = ls[id];
      dropWork += (s + 1) * (s + 1);
      if (dropWork > 1024) { dropWork = 0; yield 'far drop'; }
      for (let r = 0; r <= s; r++) for (let c = 0; c <= s; c++) {
        const C = cx + c, R = cz + r;
        if (C === 0 || R === 0 || C === cols - 1 || R === rows - 1) continue;
        const n = node(C, R);
        if (drop[n] < e) drop[n] = e;
      }
    }
    const vertex = (n: number) => {
      let v = remap.get(n);
      if (v === undefined) remap.set(n, v = add(bounds.minX + (n % cols) * stepM, heights[n] - (lower ? drop[n] : 0), bounds.minZ + Math.floor(n / cols) * stepM));
      return v;
    };
    // A node strictly inside a leaf edge is kept when the cell across the edge is a void,
    // off the board, or a finer leaf with a corner there.
    const keep = (c: number, r: number, across: [number, number][]) => across.some(([ac, ar]) => {
      if (ac < 0 || ar < 0 || ac >= cellsX || ar >= cellsZ) return true;
      const id = leafAt[ar * cellsX + ac];
      if (id < 0) return true;
      return (c - lx[id]) % ls[id] === 0 && (r - lz[id]) % ls[id] === 0;
    });
    let clip = false, near: typeof slots = [];
    const emit = (a: number, b: number, c: number) => {
      const face = [vertex(a), vertex(b), vertex(c)];
      let faces = [face];
      // Only the slots whose box meets this 5 m cell can cut it (downtown has dozens).
      if (clip) for (const sl of near) faces = faces.flatMap(f => subtractSlot(f, sl.planes, pos, add));
      for (const f of faces) for (let j = 1; j + 1 < f.length; j++) indices.push(f[0], f[j], f[j + 1]);
    };
    yield 'far emit';
    let clipWork = 0;
    for (let id = 0; id < ls.length; id++) {
      if (id % 64 === 63) yield 'far leaves';
      const cx = lx[id], cz = lz[id], s = ls[id];
      clip = s === 1 && slotCell[cz * cellsX + cx] === 1;
      if (clip) {
        const x0 = bounds.minX + cx * stepM, z0 = bounds.minZ + cz * stepM;
        near = slots.filter(sl => sl.maxX >= x0 && sl.minX <= x0 + stepM && sl.maxZ >= z0 && sl.minZ <= z0 + stepM);
        clipWork += 2 * near.length;
        if (clipWork > 64) { clipWork = 0; yield 'far clips'; }
      }
      const nw = node(cx, cz), ne = node(cx + s, cz), sw = node(cx, cz + s), se = node(cx + s, cz + s);
      const ring = [nw];
      for (let t = 1; t < s; t++) if (keep(cx, cz + t, [[cx - 1, cz + t - 1], [cx - 1, cz + t]])) ring.push(node(cx, cz + t));
      ring.push(sw);
      for (let t = 1; t < s; t++) if (keep(cx + t, cz + s, [[cx + t - 1, cz + s], [cx + t, cz + s]])) ring.push(node(cx + t, cz + s));
      ring.push(se);
      for (let t = s - 1; t > 0; t--) if (keep(cx + s, cz + t, [[cx + s, cz + t - 1], [cx + s, cz + t]])) ring.push(node(cx + s, cz + t));
      ring.push(ne);
      for (let t = s - 1; t > 0; t--) if (keep(cx + t, cz, [[cx + t - 1, cz - 1], [cx + t, cz - 1]])) ring.push(node(cx + t, cz));
      if (ring.length === 4) { emit(nw, sw, ne); emit(sw, se, ne); continue; }
      const centre = node(cx + s / 2, cz + s / 2);
      for (let i = 0; i < ring.length; i++) emit(centre, ring[i], ring[(i + 1) % ring.length]);
    }
    if (lower) yield* settleBelow(pos, indices, remap, heights, spec, 2 * errorM);
    return yield* gradeSouthboundSteps({pos, uv, indices}, spec.bounds, {settled: lower});
}

/**
 * Lower interior far vertices until no drawn triangle stands above a DEM node under it.
 * Rim nodes (seams, side walls) and clipped slot vertices stay put; a few passes settle the
 * shared vertices, since lowering one triangle's corner also lowers its neighbours. No vertex
 * drops more than `limit` (twice the error) below its own node, so a cell against the rim may
 * keep a residue (up to about 4 m within 165 m of a seam on the current boards).
 */
function* settleBelow(pos: number[], indices: number[], remap: Map<number, number>, heights: Float32Array, spec: SurfaceSpec, limit: number): Generator<string, void, void> {
  const { rows, cols, stepM, bounds } = spec;
  const nodeOf = new Int32Array(pos.length / 3).fill(-1);
  for (const [n, v] of remap) nodeOf[v] = n;
  const movable = (v: number) => {
    const n = nodeOf[v];
    if (n < 0) return false;
    const c = n % cols, r = Math.floor(n / cols);
    return c > 0 && r > 0 && c < cols - 1 && r < rows - 1;
  };
  let settleWork = 0;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
      const ax = pos[3 * a], ay = pos[3 * a + 1], az = pos[3 * a + 2];
      const bx = pos[3 * b], by = pos[3 * b + 1], bz = pos[3 * b + 2];
      const cx = pos[3 * c], cy = pos[3 * c + 1], cz = pos[3 * c + 2];
      const dx = bx - ax, dz = bz - az, ex = cx - ax, ez = cz - az, det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-9) continue;
      const c0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - bounds.minX) / stepM - 1e-9));
      const c1 = Math.min(cols - 1, Math.floor((Math.max(ax, bx, cx) - bounds.minX) / stepM + 1e-9));
      const r0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - bounds.minZ) / stepM - 1e-9));
      const r1 = Math.min(rows - 1, Math.floor((Math.max(az, bz, cz) - bounds.minZ) / stepM + 1e-9));
      // Count the node checks; a 160 m cell alone scans ~1,000.
      settleWork += 8 + (r1 - r0 + 1) * (c1 - c0 + 1);
      if (settleWork > 512) { settleWork = 0; yield 'far settle'; }
      const ma = movable(a), mb = movable(b), mc = movable(c);
      if (!ma && !mb && !mc) continue;
      // The drop at the movable corners that clears the worst node: its excess over the
      // share of the plane those corners carry there.
      let need = 0;
      for (let r = r0; r <= r1; r++) for (let col = c0; col <= c1; col++) {
        const h = heights[r * cols + col];
        if (!Number.isFinite(h)) continue;
        const x = bounds.minX + col * stepM, z = bounds.minZ + r * stepM;
        const wb = ((x - ax) * ez - (z - az) * ex) / det, wc = (dx * (z - az) - dz * (x - ax)) / det, wa = 1 - wb - wc;
        if (Math.min(wa, wb, wc) < -1e-6) continue;
        const over = wa * ay + wb * by + wc * cy - h;
        const share = (ma ? wa : 0) + (mb ? wb : 0) + (mc ? wc : 0);
        if (over > 1e-3 && share > 1e-6) need = Math.max(need, over / share);
      }
      if (need <= 1e-3) continue;
      for (const v of [a, b, c]) if (movable(v)) {
        const n = nodeOf[v], floor = heights[n] - limit;
        const y = Math.max(floor, pos[3 * v + 1] - need);
        if (y < pos[3 * v + 1]) { pos[3 * v + 1] = y; moved = true; }
      }
    }
    if (!moved) break;
  }
}

/**
 * Make the summed normal at `n[k]` a unit vector, straight up when nothing is left of it. A skirt is
 * drawn in both windings, so where it is a triangle on vertices of its own the two faces cancel
 * exactly. three.js's vertex shader normalises what it is given: a (0, 0, 0) normal turns every
 * pixel of its triangles NaN, which bloom spreads into a black block (Armour Yard at night).
 */
function unitNormal(n: Float32Array, k: number) {
  const length = Math.sqrt(n[k] * n[k] + n[k + 1] * n[k + 1] + n[k + 2] * n[k + 2]);
  if (!length) { n[k + 1] = 1; return; }
  // Vector3.normalize: divideScalar multiplies by the reciprocal.
  const inv = 1 / length;
  n[k] *= inv; n[k + 1] *= inv; n[k + 2] *= inv;
}

/**
 * Smooth vertex normals of an indexed triangle list, by the same steps as three.js's
 * BufferGeometry.computeVertexNormals (face normal (c − b) × (a − b) summed per vertex, then
 * normalised), so a Worker-built mesh shades exactly like one built on the main thread. Unlike
 * three.js, no vertex is left without a direction (unitNormal).
 */
export function vertexNormals(pos: ArrayLike<number>, indices: ArrayLike<number>) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    // Float32 round trips mirror three's Vector3.fromBufferAttribute reads.
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
    const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  for (let k = 0; k < n.length; k += 3) unitNormal(n, k);
  return n;
}

/** A typed copy of a large number[] in chunks, yielding between them. */
export function* typedSteps<T extends Float32Array | Uint16Array | Uint32Array>(out: T, from: ArrayLike<number>, label = 'far arrays'): Build<T> {
  for (let i = 0; i < from.length; i += 8192) {
    const end = Math.min(from.length, i + 8192);
    for (let k = i; k < end; k++) out[k] = from[k];
    yield label;
  }
  return out;
}

/** vertexNormals as a build that yields every few thousand triangles (same result); `label`
 * names its steps (far normals, or ground normals for a near re-cut). */
export function* vertexNormalsSteps(pos: ArrayLike<number>, indices: ArrayLike<number>, label = 'far normals'): Build<Float32Array> {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < indices.length; i += 3) {
    if (i % 3072 === 3069) yield label;
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
    const bx = pos[b], by = pos[b + 1], bz = pos[b + 2];
    const cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  yield label;
  for (let k = 0; k < n.length; k += 3) {
    if (k % 12288 === 12285) yield label;
    unitNormal(n, k);
  }
  return n;
}

/** 16- or 32-bit indices, as BufferGeometry.setIndex(number[]) picks them. */
function indexOf(indices: number[], vertexCount: number) {
  return vertexCount > 65535 ? Uint32Array.from(indices) : Uint16Array.from(indices);
}

/**
 * The whole near (and optionally far) surface as typed arrays, ready to transfer. Carving
 * (GroundYield) still happens on the main thread: yields carry floor functions.
 */
export function buildSurfaceArrays(input: { spec: SurfaceSpec; heights: Float32Array; minY: number; quality: TerrainQuality;
  openings?: readonly OpenSlot[]; join?: TerrainJoins; farErrorM?: number; farLower?: boolean }) {
  const { spec, heights, minY, quality, openings = [], join, farErrorM, farLower = false } = input;
  const t = tessellate(spec, heights, quality, openings, join);
  const pos = new Float32Array(t.pos);
  const near = { pos, uv: new Float32Array(t.uv), normal: vertexNormals(pos, t.indices), index: indexOf(t.indices, pos.length / 3) };
  let far;
  if (farErrorM !== undefined) {
    const f = farSurface(spec, heights, openings, farErrorM, 160, farLower);
    const fp = new Float32Array(f.pos);
    far = { errorM: farErrorM, lower: farLower, pos: fp, uv: new Float32Array(f.uv), normal: vertexNormals(fp, f.indices), index: indexOf(f.indices, fp.length / 3) };
  }
  return { heights, minY, ...near, starts: t.starts, blockCols: t.blockCols, far };
}

/**
 * Normals after a local carve: the previous build's, with every vertex the rebuilt blocks use summed
 * again over the faces of those blocks and their neighbours (a vertex is only ever shared between
 * neighbouring blocks), in index order, as vertexNormalsSteps sums them: the same float32 result.
 */
export function localNormals(pos: ArrayLike<number>, indices: ArrayLike<number>, starts: Uint32Array, blockCols: number,
  blocks: ReadonlySet<number>, prev: ArrayLike<number>) {
  const n = new Float32Array(pos.length), keep = Math.min(prev.length, pos.length);
  if (prev instanceof Float32Array) n.set(prev.subarray(0, keep)); else for (let i = 0; i < keep; i++) n[i] = prev[i];
  const blockRows = (starts.length - 1) / blockCols;
  const touched = new Uint8Array(pos.length / 3), list: number[] = [];
  for (const k of blocks) for (let t = starts[k]; t < starts[k + 1]; t++) { const v = indices[t]; if (!touched[v]) { touched[v] = 1; list.push(v); } }
  for (const v of list) { n[3 * v] = 0; n[3 * v + 1] = 0; n[3 * v + 2] = 0; }
  const near = new Uint8Array(starts.length - 1);
  for (const k of blocks) {
    const bx = k % blockCols, bz = Math.floor(k / blockCols);
    for (let r = Math.max(0, bz - 1); r <= Math.min(blockRows - 1, bz + 1); r++)
      for (let c = Math.max(0, bx - 1); c <= Math.min(blockCols - 1, bx + 1); c++) near[r * blockCols + c] = 1;
  }
  for (let k = 0; k < near.length; k++) if (near[k]) for (let i = starts[k]; i < starts[k + 1]; i += 3) {
    const ia = indices[i], ib = indices[i + 1], ic = indices[i + 2];
    if (!touched[ia] && !touched[ib] && !touched[ic]) continue;
    const a = ia * 3, b = ib * 3, c = ic * 3;
    const ax = pos[a], ay = pos[a + 1], az = pos[a + 2], bx = pos[b], by = pos[b + 1], bz = pos[b + 2], cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
    const ux = cx - bx, uy = cy - by, uz = cz - bz, vx = ax - bx, vy = ay - by, vz = az - bz;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (touched[ia]) { n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; }
    if (touched[ib]) { n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; }
    if (touched[ic]) { n[c] += nx; n[c + 1] += ny; n[c + 2] += nz; }
  }
  for (const v of list) unitNormal(n, 3 * v);
  // Vertices no rebuilt block uses and the previous build never had: up, as a full build leaves them.
  for (let k = keep; k < n.length; k += 3) if (!n[k] && !n[k + 1] && !n[k + 2]) n[k + 1] = 1;
  return n;
}
