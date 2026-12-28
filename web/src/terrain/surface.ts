import { exitBankNormalWeight } from '../../../pipeline/prototypes/highway-four-ground/grade';
import * as THREE from 'three';
import { GroundGrid } from './grid';
import { runSync, type Build } from '../core/slice';
import { type OpenSlot } from './openings';
import { bakeStats, heightsPrint, Read, yieldPrint, type BakedArrays, type GroundBake } from './ground-bake';
import { farSurface, farSurfaceSteps, localCarveBlocks, localNormals, typedSteps, vertexNormals, vertexNormalsSteps, nodeHeights, tessellateSteps, yieldPlanes, type GroundYield, type LocalCarve, type GroundPatch, type PatchCapture, type SurfaceSpec, type TerrainJoins, type TerrainQuality } from './surface-build';

export { joinList, type GroundYield, type JoiningEdge, type TerrainJoins, type TerrainQuality } from './surface-build';

/** A surface built elsewhere (terrain/surface-worker.ts) from the same pure code. */
export interface BuiltSurface {
  heights: Float32Array; minY: number;
  pos: Float32Array; uv: Float32Array; normal: Float32Array; index: Uint32Array | Uint16Array;
  starts: Uint32Array; blockCols: number;
  far?: { errorM: number; lower?: boolean; pos: Float32Array; uv: Float32Array; normal: Float32Array; index: Uint32Array | Uint16Array };
}

export function surfaceSpec(grid: GroundGrid): SurfaceSpec {
  const m = grid.manifest;
  return { rows: m.rows, cols: m.cols, stepM: m.stepM, bounds: m.bounds, sha256: m.sha256, sceneZeroNavd88M: m.vertical.sceneZeroNavd88M };
}

// Each block is at most 2 × 2 source cells. High keeps all four; low merges flat
// blocks and stitches their shared edges to any neighbour that needs 5 m detail.
export class GroundSurface {
  readonly geometry = new THREE.BufferGeometry();
  minY!: number;
  private starts!: Uint32Array;
  private blockCols!: number;
  /** Tests: carve with full builds only (to compare a local carve against). */
  static fullCarves = false;
  private yields: GroundYield[] = [];
  /** The yields carved so far (read-only; city/downtown-bake.ts prints them). */
  get carvedYields(): readonly GroundYield[] { return this.yields; }
  /** The last tessellation's block detail and node and lowered vertices, for a local carve. */
  private carveState?: { detail: Uint8Array; remap: Int32Array; lowered: ReadonlyMap<number, number> };
  /** Blocks the next tessellation rebuilds alone (a local carve), or undefined for a full build. */
  private localBlocks?: Set<number>;
  /** A pipeline patch the next tessellation takes its patched blocks from, and a capture request. */
  private patch?: GroundPatch;
  private capture?: { blocks: Set<number>; into: PatchCapture };
  /** Low tier draws a far mesh for distant boards (terrain/model.ts). `?ground=old` turns it off for A/B runs. */
  static farLow = true;
  /** Scene heights per grid node, as drawn (NaN in voids). */
  private heights!: Float32Array;

  /** Only the far mesh is kept from a prebuilt surface: a carve replaces the near arrays. */
  private prebuiltFar?: BuiltSurface['far'];
  constructor(readonly grid: GroundGrid, private readonly quality: TerrainQuality,
    private readonly openings: readonly OpenSlot[] = [], private readonly join?: TerrainJoins, built?: BuiltSurface, deferred = false,
    private readonly bake: GroundBake = {}) {
    if (built) { this.adopt(built); this.bake = {}; }
    else if (!deferred) this.build();
  }

  /** The constructor as a build that yields while it first tessellates (sliced section builds). */
  static *steps(grid: GroundGrid, quality: TerrainQuality, openings: readonly OpenSlot[] = [],
    join?: TerrainJoins, built?: BuiltSurface, bake?: GroundBake): Build<GroundSurface> {
    const surface = new GroundSurface(grid, quality, openings, join, built, true, built ? {} : bake);
    if (!built) yield* surface.buildSteps();
    return surface;
  }

  /** A copy of the surface's arrays as they stand (the bake script stores these). */
  private arraysNow(): BakedArrays {
    const g = this.geometry;
    return {
      pos: (g.getAttribute('position').array as Float32Array).slice(), uv: (g.getAttribute('uv').array as Float32Array).slice(),
      normal: (g.getAttribute('normal').array as Float32Array).slice(), index: (g.index!.array as Uint32Array | Uint16Array).slice(),
      starts: this.starts.slice(), blockCols: this.blockCols,
    };
  }

  /**
   * The mount is over. A replay that skipped re-cuts the mount never finished (fewer carves than
   * baked) builds the surface here, so it is never left stale.
   */
  endBake() {
    // Mounted: a later carve is a full rebuild, so the local carve's state need not stay in memory.
    this.carveState = undefined;
    const replay = this.bake.replay;
    if (replay && !replay.failed && replay.builds < replay.baked.stages.length + 1) this.recover('fewer carves than baked');
  }

  /** A replayed bake cannot answer: build the surface here, now, from the yields carved so far. */
  private recover(reason: string) {
    const replay = this.bake.replay!;
    const skipped = replay.stale;
    replay.fail(reason);
    if (!skipped) return;
    // Build the surface the skipped re-cut stood for: the yields carved as of that stage. A carve
    // in progress (this.yields already holds its own) then builds on it as usual.
    const all = this.yields;
    this.yields = all.slice(0, replay.enteredYields);
    try { runSync(this.tessellate()); } finally { this.yields = all; }
  }

  /** Take a mesh built off the main thread; a later carve rebuilds here as usual. */
  private adopt(b: BuiltSurface) {
    this.carveState = undefined;
    this.prebuiltFar = b.far;
    this.minY = b.minY;
    this.heights = b.heights;
    this.starts = b.starts;
    this.blockCols = b.blockCols;
    this.geometry.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3));
    this.geometry.setIndex(new THREE.BufferAttribute(b.index, 1));
    this.shadeExitBank(this.geometry);
  }

  /**
   * Lower the drawn terrain under hard-surface footprints and rebuild the mesh.
   * Call before the first render: earlier `sampleScene` results inside a footprint
   * are superseded. Board edges never move, so a yield must stay inside the board.
   */
  carve(yields: readonly GroundYield[], patch?: GroundPatch) { runSync(this.carveSteps(yields, patch)); }

  /** The pipeline side of a ground patch (`pnpm data:grade`): carve `yields` and capture the faces of
   * the blocks they lie in, with each corner's provenance (surface-build GroundPatch). */
  capturePatch(yields: readonly GroundYield[]) {
    const spec = surfaceSpec(this.grid), { bounds, stepM, cols, rows } = spec;
    const blockCols = Math.ceil((cols - 1) / 2), blockRows = Math.ceil((rows - 1) / 2), blocks = new Set<number>();
    for (const y of yields.map(yieldPlanes))
      for (let r = Math.max(0, Math.floor((y.minZ - bounds.minZ) / (2 * stepM))); r <= Math.min(blockRows - 1, Math.floor((y.maxZ - bounds.minZ) / (2 * stepM))); r++)
        for (let c = Math.max(0, Math.floor((y.minX - bounds.minX) / (2 * stepM))); c <= Math.min(blockCols - 1, Math.floor((y.maxX - bounds.minX) / (2 * stepM))); c++) blocks.add(r * blockCols + c);
    const into: PatchCapture = new Map();
    this.capture = { blocks, into };
    try { this.carve(yields); } finally { this.capture = undefined; }
    return into;
  }

  /** carve as a build that yields while it re-tessellates (core/slice.ts). */
  *carveSteps(yields: readonly GroundYield[], patch?: GroundPatch) {
    const { bounds, stepM } = this.grid.manifest;
    // Seams must match the neighbouring board node for node, so a yield near an edge is
    // skipped (the stair still draws, uncarved) rather than failing the whole board.
    const valid = (y: GroundYield) => {
      const { minX, maxX, minZ, maxZ } = yieldPlanes(y);
      // A row-clipped design grade shares its datum and edge weights with its neighbour.
      if (y.grade) return minX >= bounds.minX && maxX <= bounds.maxX && minZ >= bounds.minZ && maxZ <= bounds.maxZ;
      const ok = minX > bounds.minX + stepM && maxX < bounds.maxX - stepM && minZ > bounds.minZ + stepM && maxZ < bounds.maxZ - stepM;
      if (!ok) console.warn('Ground yield skipped: within a cell of the board edge', y.ring);
      return ok;
    };
    const inside: GroundYield[] = [];
    for (const [i, y] of yields.entries()) {
      if (i % 128 === 127) yield 'ground filter';
      if (valid(y)) inside.push(y);
    }
    if (!inside.length) return;
    const previous = this.yields;
    this.yields = [...previous, ...inside];
    // A local carve (road kit): only the blocks the new yields reach are rebuilt, the rest kept as
    // built, so a carve costs its own ground, not the board's. A bake recording or replaying keeps
    // the full build its tape describes.
    const { record, replay } = this.bake;
    const blocks = this.carveState && !record && !(replay && !replay.failed) && !GroundSurface.fullCarves
      ? localCarveBlocks(surfaceSpec(this.grid), inside, this.yields) : null;
    this.localBlocks = blocks ?? undefined;
    this.patch = patch;
    let complete = false;
    try {
      yield* this.buildSteps();
      complete = true;
    } finally {
      if (!complete) this.yields = previous;
      this.localBlocks = undefined;
      this.patch = undefined;
    }
  }

  /**
   * Keep the mesh as it is now to draw in this surface's place while later carves rebuild it
   * (for a board already on screen). Sampling follows the carves at once. `shown` shares the
   * current buffers, so nothing is copied; `revert` puts them and the yields back, and `drop`
   * frees what only `shown` still holds, once nothing draws it.
   */
  hold() {
    if (this.bake.replay?.stale) this.recover('held while stale');
    const shown = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(this.geometry.attributes)) shown.setAttribute(name, attribute);
    shown.setIndex(this.geometry.index);
    const { yields, starts, blockCols, carveState } = this;
    // After `keep`, the snapshot is the plain arrays: `drop` frees `shown`'s GPU copy, and only
    // the CPU arrays wait for a revert (streaming unmount, docs/streaming-plan.md §4). Either
    // revert restores the whole snapshot, carveState included (the contract with road-kit).
    let kept: { attributes: [string, THREE.TypedArray, number, boolean][]; index: THREE.TypedArray | null } | null = null;
    return {
      shown,
      keep: () => {
        kept = {
          attributes: Object.entries(shown.attributes).map(([name, a]) => [name, (a as THREE.BufferAttribute).array, a.itemSize, a.normalized]),
          index: shown.index?.array ?? null,
        };
      },
      revert: () => {
        this.yields = yields;
        this.starts = starts;
        this.blockCols = blockCols;
        this.carveState = carveState;
        this.geometry.boundingBox = this.geometry.boundingSphere = null;
        if (kept) {
          for (const [name, array, itemSize, normalized] of kept.attributes) this.geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
          this.geometry.setIndex(kept.index ? new THREE.BufferAttribute(kept.index, 1) : null);
          kept = null;
          return;
        }
        for (const [name, attribute] of Object.entries(shown.attributes)) this.geometry.setAttribute(name, attribute);
        this.geometry.setIndex(shown.index);
      },
      drop: () => {
        // Disposing a geometry frees its buffers, so first let go of those the surface still draws.
        for (const [name, attribute] of Object.entries(shown.attributes)) if (this.geometry.getAttribute(name) === attribute) shown.deleteAttribute(name);
        if (shown.index === this.geometry.index) shown.setIndex(null);
        shown.dispose();
      },
    };
  }

  private build() { runSync(this.buildSteps()); }

  private *buildSteps() {
    const { record, replay } = this.bake;
    if (replay && !replay.failed && ++replay.builds >= 2) {
      // A re-cut during the mount: check the yields, then take its stage instead of building.
      const stage = replay.stage();
      if (stage) {
        const why = !replay.consumed ? 'tape not read through'
          : this.yields.length !== stage.yields || yieldPrint(this.yields) !== stage.yieldPrint ? 'different yields' : null;
        // The yield probe can itself fail the replay (a floor that samples the stale surface); then
        // this re-cut builds here like any other.
        if (!why && !replay.failed) {
          replay.enter(stage);
          if (stage.surface) this.adoptBaked(stage.surface);
          if (stage === replay.baked.stages[replay.baked.stages.length - 1]) bakeStats.adopted++;
          return;
        }
        if (why) replay.fail(why);
      }
    }
    if (record) record.inBuild = true;
    try { yield* this.tessellate(); } finally {
      // Printed while still in the build: a floor that samples the surface must not reach the tape.
      if (record) { const print = yieldPrint(this.yields); record.inBuild = false; record.built(() => this.arraysNow(), this.yields.length, print, heightsPrint(this.heights)); }
    }
    // The first build: a bake recorded on other ground (a regraded grid, or the raw grid when
    // the grading module failed to load) is not used at all.
    if (replay && !replay.failed && replay.builds === 1 && heightsPrint(this.heights) !== replay.baked.heights) replay.fail('different ground');
  }

  /** A baked surface (already shaded), as its re-cut would have left it. */
  private adoptBaked(b: BakedArrays) {
    this.carveState = undefined;
    this.starts = b.starts;
    this.blockCols = b.blockCols;
    this.geometry.boundingBox = this.geometry.boundingSphere = null;
    this.geometry.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(b.index, 1));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3));
  }

  private *tessellate() {
    const spec = surfaceSpec(this.grid);
    if (!this.heights) {
      const { heights, minY } = nodeHeights(spec, (r, c) => this.grid.node(r, c));
      this.heights = heights;
      this.minY = minY;
    }
    const g = this.geometry, local: (LocalCarve & { prevNormal: ArrayLike<number> }) | undefined = this.localBlocks && this.carveState ? { blocks: this.localBlocks, prevNormal: g.getAttribute('normal').array, prev: {
      pos: g.getAttribute('position').array, uv: g.getAttribute('uv').array, indices: g.index!.array, starts: this.starts, ...this.carveState } } : undefined;
    const { pos, uv, indices, starts, blockCols, state } = yield* tessellateSteps(spec, this.heights, this.quality, this.openings, this.join, this.yields, local, this.patch || this.capture ? { take: this.patch, capture: this.capture } : undefined);
    yield 'ground rows';
    // The normals read the positions as float32, as computeVertexNormals reads the attribute,
    // and sum in a float32 array as it does, a chunk per step.
    const position = new THREE.BufferAttribute(yield* typedSteps(new Float32Array(pos.length), pos, 'ground arrays'), 3);
    const uvs = yield* typedSteps(new Float32Array(uv.length), uv, 'ground arrays');
    // Three selects 32 bits at the primitive restart index, even if the mesh has unused vertices.
    let wide = false;
    for (let i = indices.length - 1; i >= 0; --i) {
      if (indices[i] >= 65535) { wide = true; break; }
      if (i % 16384 === 0) yield 'ground arrays';
    }
    const index = yield* typedSteps(wide ? new Uint32Array(indices.length) : new Uint16Array(indices.length), indices, 'ground arrays');
    // A local carve sums normals again only around the blocks it rebuilt (the same float32 values).
    const normal = local ? localNormals(position.array, indices, starts, blockCols, local.blocks, local.prevNormal) : yield* vertexNormalsSteps(position.array, indices, 'ground normals');
    // Nothing of the old mesh changes until here, so a cancelled rebuild leaves it whole.
    this.starts = starts;
    this.blockCols = blockCols;
    this.carveState = state;
    // A rebuild (carve) changes the vertex count, so cached bounds are stale too.
    this.geometry.boundingBox = this.geometry.boundingSphere = null;
    this.geometry.setAttribute('position', position);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    this.shadeExitBank(this.geometry);
  }

  /**
   * A far-view mesh for this board: a quadtree of square cells (5 m up to `maxCellM`),
   * each the two triangles on the sw–ne diagonal, accepted when every DEM node inside lies
   * within `errorM` of them. Render-only: placement keeps sampling the near triangles.
   * Every node on the board rim is kept, so seams and side walls meet the near mesh of
   * either neighbour exactly; cells over an opening are 5 m and clipped like the near mesh.
   * A cell whose edge borders finer cells fans from its centre node to keep them crack-free.
   */
  /** farGeometry as a build that yields while it works (core/slice.ts): a far level built in the
   * background must never hold a frame for a whole board. */
  *farGeometrySteps(errorM: number, maxCellM = 160, lower = false): Build<THREE.BufferGeometry> {
    const { pos, uv, indices } = yield* farSurfaceSteps(surfaceSpec(this.grid), this.heights, this.openings, errorM, maxCellM, lower);
    const position = yield* typedSteps(new Float32Array(pos.length), pos);
    const index = yield* typedSteps(pos.length / 3 > 65535 ? new Uint32Array(indices.length) : new Uint16Array(indices.length), indices);
    const normal = yield* vertexNormalsSteps(position, index);
    const uvs = yield* typedSteps(new Float32Array(uv.length), uv);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    this.shadeExitBank(geometry);
    return geometry;
  }

  /** True when a Worker already built this far level (so taking it costs no main-thread time). */
  hasPrebuiltFar(errorM: number, lower = false) {
    return !!this.prebuiltFar && this.prebuiltFar.errorM === errorM && !!this.prebuiltFar.lower === lower;
  }

  farGeometry(errorM: number, maxCellM = 160, lower = false) {
    const far = this.prebuiltFar;
    this.prebuiltFar = undefined;
    if (far && far.errorM === errorM && maxCellM === 160 && !!far.lower === lower) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(far.pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(far.uv, 2));
      g.setAttribute('normal', new THREE.BufferAttribute(far.normal, 3));
      g.setIndex(new THREE.BufferAttribute(far.index, 1));
      this.shadeExitBank(g);
      return g;
    }
    const { pos, uv, indices } = farSurface(surfaceSpec(this.grid), this.heights, this.openings, errorM, maxCellM, lower);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.setAttribute('normal', new THREE.BufferAttribute(vertexNormals(geometry.getAttribute('position').array, indices), 3));
    this.shadeExitBank(geometry);
    return geometry;
  }

  private shadeExitBank(mesh: THREE.BufferGeometry) {
    const bounds = this.grid.manifest.bounds;
    if (bounds.minX !== -1000 || bounds.minZ !== -4900 || bounds.maxZ !== -4100) return;
    const position = mesh.getAttribute('position').array, normal = mesh.getAttribute('normal').array;
    const target = new THREE.Vector3(), blended = new THREE.Vector3();
    // Centre differences on the actual near board give coincident render
    // vertices the same lighting, including across an original cell diagonal.
    const radius = 3;
    for (let i = 0; i < position.length; i += 3) {
      const x = position[i], z = position[i + 2], weight = exitBankNormalWeight(x, z);
      if (!weight) continue;
      const west = this.sampleScene(x - radius, z), east = this.sampleScene(x + radius, z);
      const south = this.sampleScene(x, z + radius), north = this.sampleScene(x, z - radius);
      if (west === null || east === null || south === null || north === null) continue;
      target.set(west - east, 2 * radius, north - south).normalize();
      blended.set(normal[i], normal[i + 1], normal[i + 2]).lerp(target, weight).normalize();
      normal[i] = blended.x; normal[i + 1] = blended.y; normal[i + 2] = blended.z;
    }
  }

  /** Draw-time patches such as light pools must follow the original triangles,
   * including voids and the low-quality terrain tessellation. */
  trianglesNear(x: number,z: number,radius:number, visit:(a:number,b:number,c:number)=>void) {
    // Its callers read the vertices it names, which a skipped re-cut does not have.
    if (this.bake.replay?.stale) this.recover('trianglesNear while stale');
    const {bounds,stepM}=this.grid.manifest, size=2*stepM;
    const index=this.geometry.index!;
    const rows=(this.starts.length-1)/this.blockCols;
    for(let j=Math.max(0,Math.floor((z-radius-bounds.minZ)/size));j<Math.floor(rows) && j<=Math.floor((z+radius-bounds.minZ)/size);j++)
      for(let i=Math.max(0,Math.floor((x-radius-bounds.minX)/size));i<this.blockCols && i<=Math.floor((x+radius-bounds.minX)/size);i++) {
        const k=j*this.blockCols+i;
        for(let n=this.starts[k];n<this.starts[k+1];n+=3) visit(index.getX(n),index.getX(n+1),index.getX(n+2));
      }
  }

  /** Drawn triangles whose block overlaps the box (see terrain/drape.ts). */
  trianglesIn(minX: number, maxX: number, minZ: number, maxZ: number,
    visit: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => void) {
    const { record, replay } = this.bake;
    if (replay?.stale) {
      const out = replay.take(Read.TrianglesIn, [minX, maxX, minZ, maxZ]);
      if (out) { for (let i = 0; i < out.length; i += 9) visit(out[i], out[i + 1], out[i + 2], out[i + 3], out[i + 4], out[i + 5], out[i + 6], out[i + 7], out[i + 8]); return; }
      this.recover('trianglesIn read differs');
    }
    if (record && !record.inBuild && record.builds >= 2) {
      const seen: number[] = [];
      this.trianglesInNow(minX, maxX, minZ, maxZ, (...t) => { seen.push(...t); visit(...t); });
      record.record(Read.TrianglesIn, [minX, maxX, minZ, maxZ], seen);
      return;
    }
    this.trianglesInNow(minX, maxX, minZ, maxZ, visit);
  }

  private trianglesInNow(minX: number, maxX: number, minZ: number, maxZ: number,
    visit: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => void) {
    const { bounds, stepM } = this.grid.manifest, size = 2 * stepM;
    const index = this.geometry.index!, p = this.geometry.getAttribute('position');
    const rows = (this.starts.length - 1) / this.blockCols;
    const j0 = Math.max(0, Math.floor((minZ - bounds.minZ) / size)), j1 = Math.min(rows - 1, Math.floor((maxZ - bounds.minZ) / size));
    const i0 = Math.max(0, Math.floor((minX - bounds.minX) / size)), i1 = Math.min(this.blockCols - 1, Math.floor((maxX - bounds.minX) / size));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * this.blockCols + i;
      for (let n = this.starts[k]; n < this.starts[k + 1]; n += 3) {
        const a = index.getX(n), b = index.getX(n + 1), c = index.getX(n + 2);
        visit(p.getX(a), p.getY(a), p.getZ(a), p.getX(b), p.getY(b), p.getZ(b), p.getX(c), p.getY(c), p.getZ(c));
      }
    }
  }

  /** After disposal, traffic can still sample the last drawn triangles until its next
   * rebuild. Keep positions, indices and block starts, but drop the rendering attributes. */
  retireForSampling() {
    this.geometry.deleteAttribute('normal');
    this.geometry.deleteAttribute('uv');
    // Yield floors can close over the entire scenery build. Sampling the finished
    // surface reads only the triangles, and a retired surface is never carved again.
    this.yields = [];
    this.carveState = undefined;
  }

  /** Scene y on the actual drawn triangle, for placement at this quality. */
  sampleScene(x: number, z: number): number | null {
    const { record, replay } = this.bake;
    if (replay?.stale) {
      const out = replay.take(Read.Sample, [x, z]);
      if (out) return Number.isNaN(out[0]) ? null : out[0];
      this.recover('sample differs');
    }
    const y = this.sampleNow(x, z);
    if (record && !record.inBuild && record.builds >= 2) record.record(Read.Sample, [x, z], [y ?? NaN]);
    return y;
  }

  private sampleNow(x: number, z: number): number | null {
    const { bounds, stepM, rows, cols } = this.grid.manifest;
    if (!(x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ)) return null;
    const u = (x - bounds.minX) / stepM / 2, v = (z - bounds.minZ) / stepM / 2;
    const lastX = Math.ceil((cols - 1) / 2) - 1, lastZ = Math.ceil((rows - 1) / 2) - 1;
    // The arrays, not getX/getY/getZ: the ground's are plain floats, and those accessors stay slow
    // once anything on the page has read byte attributes through them (landscape normals, #826).
    const pos = this.geometry.getAttribute('position').array, idx = this.geometry.index!.array;
    // A point on the shared edge of two clipped yield pieces can fall in a float32 crack between
    // them and miss both (the NS track's stations sit on its corridor rings' vertices: a 6 m gap in
    // the north-mouth track). With no exact hit, take the nearest triangle within 1e-4 of its edge.
    let near = -1e-4, nearY: number | null = null;
    // A point exactly on a block boundary may belong to the valid side of a hole.
    for (let bz = Math.min(Math.floor(v), lastZ); bz >= Math.max(0, Math.ceil(v) - 1); bz--) {
      for (let bx = Math.min(Math.floor(u), lastX); bx >= Math.max(0, Math.ceil(u) - 1); bx--) {
        const k = bz * this.blockCols + bx;
        for (let i = this.starts[k]; i < this.starts[k + 1]; i += 3) {
          const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
          const ax = pos[a], az = pos[a + 2];
          const dx = pos[b] - ax, dz = pos[b + 2] - az;
          const ex = pos[c] - ax, ez = pos[c + 2] - az;
          const det = dx * ez - dz * ex;
          // Vertical faces (yield skirts) have no plan area.
          if (Math.abs(det) < 1e-9) continue;
          const wb = ((x - ax) * ez - (z - az) * ex) / det;
          const wc = (dx * (z - az) - dz * (x - ax)) / det;
          const wa = 1 - wb - wc;
          const w = Math.min(wa, wb, wc);
          if (w >= -1e-9) return wa * pos[a + 1] + wb * pos[b + 1] + wc * pos[c + 1];
          if (w > near) { near = w; nearY = wa * pos[a + 1] + wb * pos[b + 1] + wc * pos[c + 1]; }
        }
      }
    }
    return nearY;
  }
}
