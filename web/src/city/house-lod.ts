import { prepareHouse } from './house-vertices';
import * as THREE from 'three';
import { holiday } from './holiday-lights';
import { emptySliceStats, runBudgeted, runSync, sliceBudget, type BudgetOptions, type Build } from '../core/slice';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOUSE_BOX } from '../materials/facade';
import { landmarkBatchOff } from '../materials/landmark-batch';
import { World, type BuildingFinish, type VBuilding, type VData } from '../vignette/world';

/**
 * Houses by distance. Every planned house is drawn twice, per tile: a far version (walls and a
 * bare roof) and the full near version (eaves, porches, windows, chimneys). The near version is
 * built only when the camera first comes within range of its tile, so the wide view never holds it.
 *
 * The switch sits where a 0.5 m eave is about a pixel (about 1 km with City's 22° lens), measured to
 * the nearest house in the tile, so it doesn't pop; a 10 % band either side stops it flickering.
 */
export const SWITCH_M = 1000, TILE_M = 800;
/** A near version hidden this long, and past FREE_AT × SWITCH_M from the camera, is freed (2c);
 * coming back builds it again (one tile per frame). `?perf&freenear=off` keeps them, for A/B runs. */
export const FREE_AFTER_MS = 5000, FREE_AT = 1.3;
const freeNearOff = (() => {
  const p = new URLSearchParams(globalThis.location?.search ?? '');
  return p.has('perf') && p.get('perf') !== '0' && p.get('perf') !== 'off' && p.get('freenear') === 'off';
})();
/** Far tiles merge into blocks of SUPER x SUPER tiles, drawn as one mesh while every tile in it is far. */
export const SUPER = 3;
/** `?perf&blocks=off` (or `batch=off`) draws every far tile on its own, for A/B runs from one build. */
const blocksOff = landmarkBatchOff || (() => {
  const p = new URLSearchParams(globalThis.location?.search ?? '');
  return p.has('perf') && p.get('perf') !== '0' && p.get('perf') !== 'off' && p.get('blocks') === 'off';
})();
type Bounds = VData['bounds'];
type Finish = (b: VBuilding) => BuildingFinish | undefined;
export type HouseLodOptions = {
  houses: VBuilding[]; bounds: Bounds; ground: (x: number, z: number) => number | null;
  foundation: (b: VBuilding) => number | null; near: Finish; far: Finish; roofUnits: number;
  /** Optional scratch data shared by houses in this build, released with the build itself. */
  nearTile?: () => Finish;
  /** A dev switch: 'near' or 'far' pins every tile. */
  force?: 'near' | 'far';
  /** A house as one box, for the far-far form past the very-far orbit (residential boxOf). */
  box?: (b: VBuilding) => HouseBox | null;
  /** How a near build is spread over frames; by default the page's slice budget (core/slice.ts).
   * Null builds it in one task, as ?slice=0 and Node do. */
  slicing?: BudgetOptions | null;
};
export type HouseBox = { centre: [number, number]; u: [number, number]; long: number; half: number; height: number; wall: string; roof: string };

/**
 * One house placed as a far box: the oriented rectangle (centre cx, cz; unit long axis ux, uz;
 * half extents hx along it, hz across), the foundation and top heights, the wall colour (r, g, b,
 * linear 0–1) and the roof colour. It is the shape of city/far-board.ts FarBox plus `roof`, so the
 * low tier's far-board mesh takes houses from here and there is one house far form.
 */
export interface HouseFarBox { style: number; cx: number; cz: number; ux: number; uz: number; hx: number; hz: number; y0: number; y1: number; r: number; g: number; b: number; roof: { r: number; g: number; b: number } }

/** Every house's far box (low tier, via `o.box`), yielding every 24 houses (core/slice.ts). */
export function* buildHouseBoxes(o: Pick<HouseLodOptions, 'box' | 'foundation' | 'ground'>, houses: Iterable<VBuilding>) {
  const out: HouseFarBox[] = [];
  if (!o.box) return out;
  const c = new THREE.Color();
  let n = 0;
  for (const h of houses) {
    if (++n % 24 === 0) yield 'house boxes';
    const b = o.box(h);
    if (!b) continue;
    const y0 = o.foundation(h) ?? o.ground(b.centre[0], b.centre[1]);
    if (y0 === null) continue;
    // A hillside house's fitted floor (floorY) sets its height, as in the near and far forms; the
    // walls still start at the foundation.
    const y1 = (h.floorY ?? y0) + b.height;
    c.set(b.wall);
    const wall = { r: c.r, g: c.g, b: c.b };
    c.set(b.roof);
    out.push({ style: HOUSE_BOX, cx: b.centre[0], cz: b.centre[1], ux: b.u[0], uz: b.u[1], hx: b.long, hz: b.half, y0, y1, ...wall, roof: { r: c.r, g: c.g, b: c.b } });
  }
  return out;
}

// A near build is a share of each frame (core/slice.ts), one tile at a time so each gets the whole
// share; its far version stays up until the near one is complete. Unsliced (?slice=0, Node), it is
// one tile per frame at most, so a camera jump into Midtown never stalls a frame on every tile.
let lastBuildFrame = -1, frame = 0;
type NearJob = { tile: HouseTile; cancelled: boolean };
let nearJob: NearJob | null = null;
/** Sliced near-house builds, apart from the area mounts' sliceStats (probes read __houseSliceStats). */
export const houseSliceStats = emptySliceStats();
if (typeof window !== 'undefined') (window as unknown as { __houseSliceStats?: typeof houseSliceStats }).__houseSliceStats = houseSliceStats;

/** The build, stopped at its next yield once the job is cancelled (null then). */
function* unlessCancelled<T>(build: Build<T>, job: NearJob): Build<T | null> {
  for (;;) {
    if (job.cancelled) return null;
    const r = build.next();
    if (r.done) return r.value;
    yield r.value;
  }
}
// Set when a tile swaps versions or gains its near houses; City redraws its (manual) shadow map.
let changed = false;
export function takeHouseLodChange() { const c = changed; changed = false; frame++; return c; }

function build(houses: VBuilding[], o: HouseLodOptions, finish: Finish) {
  return runSync(buildWorld(houses, o, finish));
}

/** build() as a build that yields every few houses (core/slice.ts). */
function* buildWorld(houses: VBuilding[], o: HouseLodOptions, finish: Finish, pack = true) {
  class Houses extends World {
    override ground(x: number, z: number) { return o.ground(x, z) ?? 0; }
  }
  const world = new Houses({ bounds: o.bounds, buildings: houses, roads: [], rail: [] } as unknown as VData, null,
    { terrain: 'flat', clumps: 3, lightMapMax: 256 } as never);
  world.pack = pack;
  yield* world.buildingSteps(o.foundation, o.roofUnits, finish);
  // Drop empty meshes (no lit glass or roof clutter on far houses), so they never cost a draw.
  for (const m of [...world.group.children]) {
    const mesh = m as THREE.Mesh, g = mesh.geometry as THREE.BufferGeometry | undefined;
    const n = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : g?.getAttribute('position')?.count ?? 1;
    if (n) continue;
    if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    g?.dispose();
    for (const mat of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) mat.dispose();
    m.removeFromParent();
  }
  return world;
}

/**
 * Far houses' vertex data in bytes (16 bytes less per vertex, about 6.7 MB on the board): colours
 * as normalized bytes (they never exceed 1; the landmark batches store theirs the same way),
 * normals as normalized signed bytes, the facade style id as a signed byte. Same shader program:
 * WebGL widens the attributes to floats. `?perf&housefar=0` keeps floats.
 */
export function compactFar(world: World) {
  for (const m of world.group.children) {
    const g = (m as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g || (m as THREE.InstancedMesh).isInstancedMesh) continue;
    const col = g.getAttribute('color'), nor = g.getAttribute('normal'), sty = g.getAttribute('aStyle');
    if (col?.array instanceof Float32Array) {
      const a = col.array, out = new Uint8Array(a.length);
      for (let i = 0; i < a.length; i++) out[i] = Math.round(Math.min(1, Math.max(0, a[i])) * 255);
      g.setAttribute('color', new THREE.BufferAttribute(out, col.itemSize, true));
    }
    if (nor?.array instanceof Float32Array) {
      const a = nor.array, out = new Int8Array(a.length);
      for (let i = 0; i < a.length; i++) out[i] = Math.round(Math.min(1, Math.max(-1, a[i])) * 127);
      g.setAttribute('normal', new THREE.BufferAttribute(out, nor.itemSize, true));
    }
    if (sty?.array instanceof Float32Array && (sty.array as Float32Array).every(v => Number.isInteger(v) && v >= -128 && v <= 127))
      g.setAttribute('aStyle', new THREE.BufferAttribute(Int8Array.from(sty.array as Float32Array), 1));
  }
  return world;
}
/** `?perf&housefar=0`: far houses keep float attributes and always cast shadows (the old path). */
export const houseFarOff = (() => {
  const p = new URLSearchParams(globalThis.location?.search ?? '');
  return p.has('perf') && p.get('perf') !== '0' && p.get('perf') !== 'off' && p.get('housefar') === '0';
})();

const materials = (o: THREE.Object3D) => {
  const out: THREE.Material[] = [];
  o.traverse(m => { const mat = (m as THREE.Mesh).material; if (mat) out.push(...(Array.isArray(mat) ? mat : [mat])); });
  return out;
};

/** A LOD whose switch is measured to the nearest point of its houses' bounds, not to its centre. */
export class HouseTile extends THREE.LOD {
  nearWorld: World | null = null;
  readonly near = new THREE.Group();
  private showingNear = false;
  /** Whether the near version is up (after the last update). */
  get isNear() { return this.showingNear; }
  private readonly box = new THREE.Box3();
  /** Since when the near version has been hidden and past the free band (ms), or null. */
  private farSince: number | null = null;
  /** A sliced build that threw is not retried every frame. */
  private failed = false;
  /** holiday.epoch when the near version's build began. */
  private epoch = 0;
  private get stale() { return !!this.nearWorld && this.epoch !== holiday.epoch; }
  /** The season flipped: free an out-of-date near version that is not on screen. */
  dropStale() {
    if (this.stale && !this.showingNear) this.freeNear();
  }
  /** Drop this tile's near build if one is under way. */
  cancelNear() {
    if (nearJob?.tile !== this) return;
    nearJob.cancelled = true;
    nearJob = null;
  }
  /** Free the near version (its geometry, materials and light map); ensureNear builds it again. */
  freeNear(evenIfShown = false) {
    this.cancelNear();
    if (!this.nearWorld || (this.showingNear && !evenIfShown)) return;
    // Shown but about to be hidden with no update (the wide view hides the tile in the same frame):
    // fall back to the far version, which the next update rechecks.
    if (this.showingNear) { this.showingNear = false; this.near.visible = false; this.farWorld.group.visible = true; }
    this.nearWorld.group.removeFromParent();
    this.nearWorld.dispose();
    this.nearWorld = null;
    changed = true;
  }
  constructor(readonly houses: VBuilding[], readonly o: HouseLodOptions, readonly farWorld: World,
    readonly state: { night: number; wet: number }) {
    super();
    for (const h of houses) for (const [x, z] of h.rings[0]) this.box.expandByPoint(new THREE.Vector3(x, o.ground(x, z) ?? 0, z));
    this.box.max.y += 15;
    this.add(this.near, farWorld.group);
    this.near.visible = false;
    this.autoUpdate = true;
  }
  /** Builds the near version now, in one task. */
  ensureNear() {
    if (this.nearWorld && !this.stale) return;
    this.cancelNear();
    const epoch = holiday.epoch;
    this.attachNear(build(this.houses, this.o, this.o.nearTile?.() ?? this.o.near), epoch);
    changed = true;
  }
  private attachNear(world: World, epoch: number) {
    for (const m of world.group.children) {
      if (m.userData.building && m instanceof THREE.Mesh && !(m instanceof THREE.InstancedMesh)) prepareHouse(m.geometry);
    }
    // A rebuild for the season keeps the old version up until this one is ready.
    if (this.nearWorld) { this.nearWorld.group.removeFromParent(); this.nearWorld.dispose(); changed = true; }
    this.epoch = epoch;
    this.nearWorld = world;
    world.setNight(this.state.night);
    world.setWet(this.state.wet);
    // City clips the board's edges once, on load; give the new materials the far version's planes.
    const far = materials(this.farWorld.group).find(m => m.clippingPlanes?.length);
    if (far) for (const m of materials(world.group)) { m.clippingPlanes = far.clippingPlanes; m.clipShadows = far.clipShadows; }
    this.near.add(world.group);
    this.near.updateMatrixWorld(true);
  }
  /** Builds the near version over the coming frames; a later update shows it. */
  private startNear(o: BudgetOptions) {
    const job = nearJob = { tile: this, cancelled: false };
    const epoch = holiday.epoch;
    const finish = this.o.nearTile?.() ?? this.o.near;
    void runBudgeted(unlessCancelled(buildWorld(this.houses, this.o, finish), job), { stats: houseSliceStats, ...o })
      .then(world => {
        if (job.cancelled) world?.dispose();
        // Begun before the season changed: some houses have the old dressing, so build again.
        else if (world && epoch !== holiday.epoch) world.dispose();
        else if (world) this.attachNear(world, epoch);
      })
      .catch(error => { this.failed = true; console.warn('Near houses failed to build', error); })
      .finally(() => { if (nearJob === job) nearJob = null; });
  }
  private slicing(): BudgetOptions | null {
    if (this.o.slicing !== undefined) return this.o.slicing;
    const budgetMs = sliceBudget();
    return budgetMs && { budgetMs };
  }
  override update(camera: THREE.Camera) {
    const d = this.box.distanceToPoint(camera.getWorldPosition(new THREE.Vector3()));
    const force = this.o.force;
    let want = force ? force === 'near' : this.showingNear ? d < SWITCH_M * 1.1 : d < SWITCH_M * .9;
    // Gone back past the switch (or pinned far) before its build finished.
    if (nearJob?.tile === this && (force ? force !== 'near' : d >= SWITCH_M * 1.1)) this.cancelNear();
    if (!want) this.dropStale();
    if (want && (!this.nearWorld || this.stale)) {
      const slicing = force === 'near' ? null : this.slicing();
      if (slicing) {
        if (!this.nearWorld) want = false;
        if (!nearJob && !this.failed) this.startNear(slicing);
      } else if (lastBuildFrame === frame && force !== 'near') want = !!this.nearWorld;
      else { lastBuildFrame = frame; this.ensureNear(); }
    }
    if (want !== this.showingNear) changed = true;
    this.showingNear = want;
    // Counted from the first update that finds it hidden and far, so a long gap between frames
    // never frees a tile on the update that first hides it.
    const now = performance.now();
    if (want || d < SWITCH_M * FREE_AT || !this.nearWorld) this.farSince = null;
    else if (this.farSince === null) this.farSince = now;
    else if (!force && !freeNearOff && now - this.farSince > FREE_AFTER_MS) this.freeNear();
    this.near.visible = want;
    this.farWorld.group.visible = !want;
  }
}

/** The one plain mesh a far tile draws, or null when it has none or several. */
function soleMesh(world: World) {
  const meshes = world.group.children.filter((m): m is THREE.Mesh => (m as THREE.Mesh).isMesh);
  if (meshes.length !== 1 || world.group.children.length !== 1) return null;
  const m = meshes[0];
  return (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) ? null : m;
}

/**
 * A block of house tiles. While every tile in it shows its far version, the block draws all of
 * them as one mesh; otherwise each tile draws its own. Both read the same vertex buffers (each
 * tile's far mesh is a range of the block's), so nothing is stored twice. A LOD only so the
 * renderer updates it, before its tiles, in the same pass.
 */
export class HouseBlock extends THREE.LOD {
  constructor(readonly tiles: HouseTile[], readonly merged: THREE.Mesh) {
    super();
    for (const t of tiles) t.autoUpdate = false;
    this.add(...tiles, merged);
    this.autoUpdate = true;
  }
  override update(camera: THREE.Camera) {
    for (const t of this.tiles) t.update(camera);
    const far = this.tiles.every(t => !t.isNear);
    this.merged.visible = far;
    if (far) for (const t of this.tiles) t.farWorld.group.visible = false;
  }
}

/** Merges the tiles' sole far meshes into one buffer; null when they cannot share a draw. */
function* block(tiles: HouseTile[]) {
  const meshes = tiles.map(t => soleMesh(t.farWorld));
  if (meshes.some(m => !m)) return null;
  const ms = meshes as THREE.Mesh[];
  const mat = ms[0].material as THREE.Material;
  const key = (m: THREE.Mesh) => {
    const g = m.geometry, x = m.material as THREE.Material;
    return [x.type, x.customProgramCacheKey(), m.castShadow, m.receiveShadow, !!g.index, m.matrix.equals(ms[0].matrix),
      ...Object.entries(g.attributes).sort(([a], [b]) => a < b ? -1 : 1).map(([n, a]) => `${n}${a.itemSize}${(a as THREE.BufferAttribute).array.constructor.name}`)].join('|');
  };
  if (ms.some(m => key(m) !== key(ms[0]))) return null;
  const merged = mergeGeometries(ms.map(m => m.geometry));
  if (!merged) return null;
  yield 'house block';
  const indexed = !!merged.index;
  const range = (start: number, count: number, from?: THREE.BufferGeometry) => {
    const g = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(merged.attributes)) g.setAttribute(n, a);
    if (merged.index) g.setIndex(merged.index);
    g.setDrawRange(start, count);
    if (from) {
      g.boundingBox = from.boundingBox!.clone(); g.boundingSphere = from.boundingSphere!.clone();
    }
    return g;
  };
  let start = 0;
  const box = new THREE.Box3();
  for (const m of ms) {
    const old = m.geometry;
    // Each reads every vertex, so they are steps of their own.
    old.computeBoundingBox();
    yield 'house block';
    old.computeBoundingSphere();
    yield 'house block';
    const count = indexed ? old.index!.count : old.getAttribute('position').count;
    m.geometry = range(start, count, old);
    box.union(m.geometry.boundingBox!);
    start += count;
    old.dispose();
    yield 'house block';
  }
  const all = range(0, start);
  all.boundingBox = box;
  all.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(all, mat);
  mesh.name = 'houses (far block)';
  mesh.matrix.copy(ms[0].matrix);
  mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
  mesh.castShadow = ms[0].castShadow;
  mesh.receiveShadow = ms[0].receiveShadow;
  // The white arrival model whitens tagged buildings; a block is too wide to pass its size test.
  mesh.userData.building = ms[0].userData.building;
  return new HouseBlock(tiles, mesh);
}

/** Groups houses into tiles by footprint centre, each a LOD of far and (lazily) near versions. */
export function houseLod(o: HouseLodOptions) {
  return runSync(buildHouseLod(o));
}

/** houseLod() as a build that yields per tile and per merged block (core/slice.ts). */
export function* buildHouseLod(o: HouseLodOptions) {
  const cells = new Map<string, VBuilding[]>();
  for (const h of o.houses) {
    const ring = h.rings[0];
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const key = `${Math.floor(cx / TILE_M)},${Math.floor(cz / TILE_M)}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(h);
  }
  const group = new THREE.Group();
  group.name = 'houses';
  // The phone-perf report (docs/perf.md) splits scene memory and triangles by this tag.
  group.userData.perf = 'buildings';
  const state = { night: 0, wet: 0 };
  const tiles: HouseTile[] = [];
  const blocks = new Map<string, HouseTile[]>();
  for (const [key, houses] of cells) {
    // `?perf&housefar=0` keeps the old float far houses (compactFar and the packing both skipped).
    const far = yield* buildWorld(houses, o, o.far, !houseFarOff);
    yield 'house tile far';
    const tile = new HouseTile(houses, o, houseFarOff ? far : compactFar(far), state);
    if (o.force === 'near') tile.ensureNear();
    tiles.push(tile);
    yield 'house tile';
    const [cx, cz] = key.split(',').map(Number);
    const bk = `${Math.floor(cx / SUPER)},${Math.floor(cz / SUPER)}`;
    (blocks.get(bk) ?? blocks.set(bk, []).get(bk)!).push(tile);
  }
  // The far-far form: every house as one 10-triangle box (four walls and a roof-coloured top),
  // merged into one mesh on the far houses' own material and attribute layout, so it costs no
  // program. Past the very-far orbit a house is about 2 px: the boxes keep the ink outline and
  // side shading that give the wide view its texture (flat ground paint read flatter).
  yield 'house boxes';
  // A forced version (the dev houses=near|far pin) stays pinned at every distance.
  // The boxes are also the houses' input to the low tier's far-board mesh (city/far-board.ts).
  const boxes = yield* buildHouseBoxes(o, tiles.flatMap(t => t.houses));
  const farFar = boxes.length && !houseFarOff && !o.force ? yield* farFarMesh(tiles, boxes) : null;
  if (farFar) { farFar.visible = false; group.add(farFar); }
  const merged: THREE.Mesh[] = [];
  for (const members of blocks.values()) {
    yield 'house block start';
    const b = members.length > 1 && !o.force && !blocksOff ? yield* block(members) : null;
    if (b) { group.add(b); merged.push(b.merged); } else group.add(...members);
    yield 'house block';
  }
  return {
    group, tiles,
    /** One far box per house on the low tier (empty without `o.box`): far-board input. */
    boxes,
    /** After the season window flips: free out-of-date near houses that are off screen. */
    dropStale() { for (const t of tiles) t.dropStale(); },
    /** Phone detail (city.ts): `houseShadows: false` past a long orbit, where a house shadow is under 2 px. */
    setDetail(d: { houseShadows?: boolean; farHouses?: boolean }) {
      if (houseFarOff) return;
      // Past the very-far ground orbit every house is about 2 px: one box each (farFarMesh)
      // instead of the far blocks and tiles.
      if (d.farHouses !== undefined && farFar) for (const c of group.children) c.visible = c === farFar ? d.farHouses : !d.farHouses;
      // The wide view hides the tiles, so their updates (and timers) stop: free their near houses now.
      if (d.farHouses && !freeNearOff) for (const t of tiles) t.freeNear(true);
      if (d.houseShadows === undefined) return;
      group.traverse(m => { if ((m as THREE.Mesh).isMesh) m.castShadow = d.houseShadows!; });
    },
    setNight(n: number) { state.night = n; for (const t of tiles) { t.farWorld.setNight(n); t.nearWorld?.setNight(n); } },
    setWet(w: number) { state.wet = w; for (const t of tiles) { t.farWorld.setWet(w); t.nearWorld?.setWet(w); } },
    dispose() { for (const t of tiles) { t.cancelNear(); t.farWorld.dispose(); t.nearWorld?.dispose(); } for (const m of merged) m.geometry.dispose(); farFar?.geometry.dispose(); group.removeFromParent(); },
  };
}

/** farFarMesh: the far boxes as one mesh of 10-triangle boxes (four walls and a roof-coloured top). */
function* farFarMesh(tiles: HouseTile[], boxes: HouseFarBox[]) {
  const material = tiles.flatMap(t => t.farWorld.group.children).find((m): m is THREE.Mesh => (m as THREE.Mesh).isMesh && !(m as THREE.InstancedMesh).isInstancedMesh)?.material as THREE.Material | undefined;
  if (!material) return null;
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const tri = (a: number[], b: number[], d: number[], c: { r: number; g: number; b: number }) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const v of [a, b, d]) { pos.push(v[0], v[1], v[2]); nor.push(Math.round(n[0] / l * 127), Math.round(n[1] / l * 127), Math.round(n[2] / l * 127)); col.push(byte(c.r), byte(c.g), byte(c.b)); }
  };
  for (const [j, b] of boxes.entries()) {
    if (j % 16 === 0) yield 'house boxes';
    const { y0, y1, ux, uz } = b, vx = -uz, vz = ux;
    const at = (s: number, t2: number) => [b.cx + ux * s * b.hx + vx * t2 * b.hz, b.cz + uz * s * b.hx + vz * t2 * b.hz];
    const ring = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
    // Wind each wall to face away from the centre, and the top to face up.
    for (let i = 0; i < 4; i++) {
      const p = ring[i], q = ring[(i + 1) % 4];
      const A = [p[0], y0, p[1]], B = [q[0], y0, q[1]], C = [q[0], y1, q[1]], D = [p[0], y1, p[1]];
      const out = ((q[1] - p[1]) * ((p[0] + q[0]) / 2 - b.cx) - (q[0] - p[0]) * ((p[1] + q[1]) / 2 - b.cz)) > 0;
      // Triangle A,B,C faces along (B − A) × up; keep that pointing away from the centre.
      if (out) { tri(A, C, B, b); tri(A, D, C, b); } else { tri(A, B, C, b); tri(A, C, D, b); }
    }
    const [p0, p1, p2, p3] = ring.map(p => [p[0], y1, p[1]]);
    const up = (p1[0] - p0[0]) * (p3[2] - p0[2]) - (p1[2] - p0[2]) * (p3[0] - p0[0]) < 0;
    if (up) { tri(p0, p1, p2, b.roof); tri(p0, p2, p3, b.roof); } else { tri(p0, p2, p1, b.roof); tri(p0, p3, p2, b.roof); }
  }
  if (!pos.length) return null;
  yield 'house boxes';
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  yield 'house boxes';
  g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor), 3, true));
  yield 'house boxes';
  g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(col), 3, true));
  const count = pos.length / 3;
  const styles = new Int8Array(count).fill(-1), bases = new Float32Array(count);
  // Each box has 24 wall vertices followed by six roof vertices.
  boxes.forEach(({ style, y0 }, i) => {
    styles.fill(style, i * 30, i * 30 + 24);
    bases.fill(y0, i * 30, i * 30 + 24);
  });
  g.setAttribute('aStyle', new THREE.BufferAttribute(styles, 1));
  g.setAttribute('aBase', new THREE.BufferAttribute(bases, 1));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'houses (far-far)';
  // Past the very-far orbit house shadows are long gone (houses stop casting at 9 km).
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData.building = true;
  return mesh;
}

/** Recreate uploaded tiles from the stored plans on the next LOD updates. The far version
 * keeps its buffers. Collect before removing children, including tiles in hidden blocks. */
export function watchHouseContext(canvas: HTMLCanvasElement, root: THREE.Object3D) {
  const lost = () => invalidateNearHouses(root);
  canvas.addEventListener('webglcontextlost', lost);
  return () => canvas.removeEventListener('webglcontextlost', lost);
}

function invalidateNearHouses(root: THREE.Object3D) {
  const tiles: HouseTile[] = [];
  root.traverse(o => { if (o instanceof HouseTile) tiles.push(o); });
  for (const tile of tiles) tile.freeNear(true);
}
