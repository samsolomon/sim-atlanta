import * as THREE from 'three';
import { PlacementIndex } from '../vignette/spatial';
import { triangleHeight } from './tread-height';
import { MEDIAN_HEIGHT_M, medianRowAt, medianSeat, type MedianDeckAt, type MedianSpan } from './freeway-median';
import { FIFTH_BRICK, FIFTH_LAWN } from './fifth-street-ends';
import { ribbons, sectionAt, taperedJoints, type Ribbon, type Section } from './connector-corridor';

/**
 * Road-kit lint (docs/road-kit.md): counts the violations of the road primitives in the
 * assembled City, per board, so `pnpm lint:roads` can hold each count to a ratchet
 * (road-kit-budget.json) that only goes down.
 *
 * Geometry is read from the drawn meshes, not from the data that made them: every
 * upward-facing tread triangle of a structure mesh is rasterised onto a 1 m grid, together
 * with parapet faces and the board's own drawn terrain. Positions are read directly, so a
 * mesh in its far form (far-form.ts, a shortened draw range) is measured in full.
 *
 * Paint is read from what connector-paint actually filled on each board (paintedStrips), and
 * lane counts from the Connector ribbons.
 */
export interface LintBoard {
  id: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Scene y on the drawn terrain, or null in a void. */
  terrainAt(x: number, z: number): number | null;
  /** Terrain meshes, never counted as tread. */
  terrain: THREE.Object3D[];
  medianDeckAt?: MedianDeckAt;
}

/** Tread colours by kind, as Builder writes them (vignette/world PAL and ground-audit CITY_COLORS). */
export const TREAD_COLORS = { road: ['#54565d', '#5d5f66'], walk: ['#d9d3c7', '#e6e2d6', FIFTH_LAWN, FIFTH_BRICK] } as const;
/** Parapet and fascia concrete (PAL.concrete). */
export const PARAPET_COLOR = '#c9c4b9';
/** Other walls that read as parapets: 17th Street's edge barriers (seventeenth-street.ts) and the
 * junction decks' parapets (junction-decks.ts). */
export const WALL_COLORS = [PARAPET_COLOR, '#ad9f89', '#c7bda9', '#9e978b'] as const;

/** Meshes that carry raised road or walk treads. Anything else (landmarks, buildings) is skipped. */
export const STRUCTURE = /Decks and embedded rails|Gulch deck edges|bridge approaches|17th Street Bridge|ramp tread|concrete tread/i;

export interface RoadLintOptions {
  /** Grid cell in metres. */
  cell?: number;
  /** Required median spans, supplied by the freeway kit. */
  medians?: (bounds: LintBoard['bounds']) => Iterable<MedianSpan>;
  /** Which meshes are road structures, from their path of names. */
  structure?: (path: string) => boolean;
  /** Surveyed overlays drawn on purpose (docs/road-kit.md, overlap rule), by plan point. */
  allowStacked?: (x: number, z: number) => boolean;
  /** Tread cells whose open edge is a blind spot of the lint (open-exemptions.ts), by plan point and tread height. */
  allowOpen?: (x: number, z: number, y: number) => boolean;
  /** Connector strips painted per board, from connector-paint. */
  painted?: ReadonlyMap<string, readonly { r: Ribbon; rows: Section[] }[]>;
  /** Joints ("x,z" of the shared node) that have a generated gore. */
  gores?: ReadonlySet<string>;
  /** Bridges over the Connector and I-20 (bridge-inventory.ts), each scored at its own level. */
  bridges?: readonly LintBridge[];
  /** The top of a built surface with no tread mesh of its own (the Gulch slab): scene y, or null
   * off it. A deck triangle not drawn because it lies under it (a mesh's userData.drawnFrom holds
   * the positions before) is counted as tread on that top, and an edge that meets the top is not
   * a drop. */
  surfaceAt?(x: number, z: number): number | null;
  /** Keep every site, not only the largest, for comparing two runs site by site. */
  allSites?: boolean;
}

/** One bridge for the lint: its own drawn level, its board, and where it crosses. */
export interface LintBridge {
  id: string;
  board: string;
  /** Scene y of this bridge's own tread at (x, z), or null off it. */
  levelAt(x: number, z: number): number | null;
  /** Drawn pavement of a generated landing that shares an end with this bridge. */
  landingAt?(x: number, z: number): number | null;
  /** Plan box that holds the bridge's runs. */
  box: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Where it crosses each under-road, with the under-road's width along the deck axis. */
  crossings: { x: number; z: number; spanM: number; deck?: boolean }[];
  /** Structural depth under the tread, metres (deck thickness by drawing path). */
  depthM: number;
  /** Profile and plan checks from the drawn heights along the axis (bridge-inventory.ts). */
  sagM?: number;
  gradeBreakPct?: number;
  kinkDeg?: number;
  /** Deck ends a street meets: the end point, the outward unit direction, and the deck width. */
  ends?: { x: number; z: number; dx: number; dz: number; width: number }[];
}

/** Per-bridge counts, measured from the drawn triangles at the bridge's own level. */
export interface BridgeCounts {
  id: string;
  board: string;
  treadM2: number;
  /** Elevated edge metres: walled, open (no wall, nothing below within 1.5 m), stepping to a
   * lower tread (0.3–1.5 m), and lipped (a joining tread 3–30 cm off this deck's level). */
  walledM: number;
  openM: number;
  stepM: number;
  lipM: number;
  /** The least distance from the deck's underside to the surface under it, over the crossings. */
  clearanceM: number | null;
  /** Where clearanceM is read: x, z, deck tread, the surface under it, and which surface. */
  clearanceAt?: [number, number, number, number, string];
  /** Deck cells whose structural depth reaches a surface under them (the deck body in the road). */
  buriedM2: number;
  /** Support cells (piers, bents, columns) under the deck. */
  supportCells: number;
  sagM: number;
  gradeBreakPct: number;
  kinkDeg: number;
  /** The widest under-road it crosses, metres along the deck. */
  spanM: number;
}

/** A site: a connected group of flagged cells, with its centre and size. */
export interface Site { x: number; z: number; cells: number; y: number }
export interface BoardCounts {
  /** Coverage floors: a drop means a mesh was renamed or recoloured and the lint went blind. */
  treadM2: number;
  elevatedM2: number;
  /** Two road treads at one point less than 0.30 m apart (overlap rule). */
  stackedRoadM2: number;
  stackedRoadSites: number;
  /** A walk tread within 0.30 m of a road or another walk. */
  stackedWalkM2: number;
  stackedWalkSites: number;
  /** Elevated edges, in metres of 1 m cell edge. */
  edgeM: number;
  walledM: number;
  /** Drops 0.3–1.5 m to another tread. */
  stepM: number;
  stepSites: number;
  /** Drops with no wall and nothing within 1.5 m below. */
  openM: number;
  openSites: number;
  /** At grade: ground ribbons painted over each other beyond 3 m of a shared node. */
  paintOverlapM2: number;
  paintOverlapPairs: number;
  /** Connector joints where one way continues with a different lane count (no taper yet). */
  abruptLaneSteps: number;
  /** Merges and diverges whose lane counts do not balance. */
  unbalancedJoints: number;
  /** Merges and diverges with no generated gore. */
  goresMissing: number;
  /** Metres of barrier standing on an edge a merge or diverge shares, upstream of its gore nose
   * (Sam's A5: the lanes peel off as open pavement; the barrier begins at the nose). */
  zoneBarrierM?: number;
  /** Required freeway median metres with no concrete at the expected level. */
  medianGapM: number;
  /** Cut banks (road kit 4, Sam's saw-tooth): metres of a freeway cut's top edge, beside an at-grade
   * Connector or I-20 ribbon, that zig-zags more than SAWTOOTH_M off its own running line. */
  sawtoothM?: number;
  /** Metres of at-grade Connector or I-20 ribbon whose drawn cross-section tilts more than
   * CROSS_SLOPE_MAX (Sam's Sweet Auburn ramp on the cut wall). */
  crossSlopeM?: number;
  /** Bridges over the Connector and I-20 on this board (a floor), and their defects (bridge kit):
   * open and lipped deck edge, deck body in the road below, under the 4.9 m clearance, a span
   * over 30 m with no support, a sag over 0.15 m, a grade break over 4%, an axis kink over 5°. */
  bridges?: number;
  bridgeOpenM?: number;
  bridgeLipM?: number;
  bridgeBuriedM2?: number;
  bridgeLowClearance?: number;
  bridgeUnsupported?: number;
  bridgeSagged?: number;
  bridgeGradeBreaks?: number;
  bridgeKinked?: number;
  /** Deck ends that land at grade where the street dips before it climbs to the deck: a low
   * point deeper than APPROACH_DIP_M within APPROACH_REACH_M of the end (Sam's F2). */
  approachDips?: number;
}

/** Cut lint (road kit 4): a cut is a rise of at least CUT_RISE_M within CUT_REACH_M of a ribbon's
 * edge; its top edge is where the ground has made CUT_TOP_FRACTION of that rise; the edge zig-zags
 * when it lies more than SAWTOOTH_M off its average over SAWTOOTH_WINDOW_M either side. */
export const CUT_RISE_M = 2, CUT_REACH_M = 30, CUT_TOP_FRACTION = 0.9, SAWTOOTH_M = 1, SAWTOOTH_WINDOW_M = 10, CROSS_SLOPE_MAX = 0.06;
/** Approach lint (Sam's F2): how far along the street from a deck end, and the deepest low point
 * that passes, metres. */
export const APPROACH_REACH_M = 30, APPROACH_DIP_M = 0.15;
/** Bridge kit standards the lint counts against (docs/road-kit.md, bridges). */
export const BRIDGE_RULES = { clearanceM: 4.9, unsupportedSpanM: 30, sagM: 0.15, gradeBreakPct: 4, kinkDeg: 5 } as const;
export interface RoadLintResult {
  boards: Record<string, BoardCounts>;
  /** Largest sites per metric, for stills and review links. */
  sites: Record<string, (Site & { board: string })[]>;
  /** Tread m² per structure mesh path, so a reviewer can see what was measured. */
  meshes: Record<string, number>;
  /** Per-bridge counts (only when `bridges` is given). */
  bridges?: BridgeCounts[];
}

/** The built surface's thinnest fascia (the slab's street edge): a surface standing higher by less
 * than this has its drawn face reaching down past the tread beside it. */
const FASCIA_M = 0.9;

/** Meshes that hold bridge supports: their footprints mark support cells. */
export const SUPPORTS = /pier|bent|support|column/i;

type Kind = 0 | 1; // road, walk
const OFF = 20000, SPAN = 100000;
const key = (i: number, j: number) => (i + OFF) * SPAN + (j + OFF);
const unkey = (k: number): [number, number] => { const a = Math.floor(k / SPAN); return [a - OFF, k - a * SPAN - OFF]; };

/** Integer cells (i, j) whose centre (i·c, j·c) lies inside the triangle, with the interpolated y.
 * Strict leaves out centres on an edge, so two polygons that only abut never share a cell. */
function raster(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, cell: number, fn: (i: number, j: number, y: number) => void, strict = false) {
  const eps = strict ? 1e-6 : -1e-6;
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(d) < 1e-9) return;
  const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x), minZ = Math.min(a.z, b.z, c.z), maxZ = Math.max(a.z, b.z, c.z);
  for (let i = Math.ceil(minX / cell); i * cell <= maxX; i++)
    for (let j = Math.ceil(minZ / cell); j * cell <= maxZ; j++) {
      const x = i * cell, z = j * cell;
      const l1 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / d;
      const l2 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / d;
      const l3 = 1 - l1 - l2;
      if (l1 < eps || l2 < eps || l3 < eps) continue;
      fn(i, j, l1 * a.y + l2 * b.y + l3 * c.y);
    }
}

/** Connected groups (8-neighbour) of flagged cells; only groups of at least `min` cells are sites. */
export function sitesOf(cells: Map<number, number>, cell: number, min = 3): Site[] {
  const seen = new Set<number>(), out: Site[] = [];
  for (const start of cells.keys()) {
    if (seen.has(start)) continue;
    seen.add(start);
    const stack = [start];
    let n = 0, sx = 0, sz = 0, y = -Infinity;
    while (stack.length) {
      const k = stack.pop()!;
      const [i, j] = unkey(k);
      n++; sx += i; sz += j; y = Math.max(y, cells.get(k)!);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const q = key(i + di, j + dj);
        if (!seen.has(q) && cells.has(q)) { seen.add(q); stack.push(q); }
      }
    }
    if (n >= min) out.push({ x: +(sx / n * cell).toFixed(1), z: +(sz / n * cell).toFixed(1), cells: n, y: +y.toFixed(2) });
  }
  return out.sort((p, q) => q.cells - p.cells);
}

const empty = (): BoardCounts => ({ treadM2: 0, elevatedM2: 0, stackedRoadM2: 0, stackedRoadSites: 0, stackedWalkM2: 0, stackedWalkSites: 0,
  edgeM: 0, walledM: 0, stepM: 0, stepSites: 0, openM: 0, openSites: 0, paintOverlapM2: 0, paintOverlapPairs: 0,
  abruptLaneSteps: 0, unbalancedJoints: 0, goresMissing: 0, medianGapM: 0 });

export function roadLint(root: THREE.Object3D, boards: LintBoard[], o: RoadLintOptions = {}): RoadLintResult {
  const cell = o.cell ?? 1, area = cell * cell;
  const structure = o.structure ?? ((p: string) => STRUCTURE.test(p));
  const boardAt = (x: number, z: number) => boards.find(b => x >= b.bounds.minX && x < b.bounds.maxX && z >= b.bounds.minZ && z < b.bounds.maxZ);
  const tint = new THREE.Color();
  const palette = (hexes: readonly string[]) => hexes.map(h => new THREE.Color(h));
  const roadC = palette(TREAD_COLORS.road), walkC = palette(TREAD_COLORS.walk), wallC = palette(WALL_COLORS);
  const near = (c: THREE.Color) => Math.abs(c.r - tint.r) + Math.abs(c.g - tint.g) + Math.abs(c.b - tint.b) < 0.02;
  const skip = new Set<THREE.Object3D>(boards.flatMap(b => b.terrain));

  // Per cell: tread heights with their kind, and the highest parapet top.
  const treads = new Map<number, { y: number; kind: Kind }[]>();
  const walls = new Map<number, number>();
  const wallFaces = new Map<number, number>();
  const meshes: Record<string, number> = {};
  // Treads of decks that are not drawn, for the surface that replaces them (surfaceAt).
  const undrawn: { mesh: string; p: number[]; kind: Kind }[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  root.updateMatrixWorld(true);
  // Support footprints: the cells under every pier or column vertex (instances by their matrix).
  // Per cell, the highest support vertex: a support counts for a deck only if it reaches that
  // deck's underside, not another deck's above or below it.
  const supports = new Map<number, number>();
  const medianFaces = o.medians && new PlacementIndex<THREE.BufferAttribute>(8);
  const noDeck: MedianDeckAt = () => null;
  const visit = (obj: THREE.Object3D, path: string[]) => {
    if (!obj.visible || skip.has(obj)) return;
    const here = obj.name ? [...path, obj.name] : path;
    const joined = here.join(' / ');
    if ((o.bridges || o.medians) && obj instanceof THREE.Mesh && SUPPORTS.test(joined)) markSupports(obj);
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.InstancedMesh) && structure(joined)) scan(obj, joined);
    for (const child of obj.children) visit(child, here);
  };
  const markSupports = (mesh: THREE.Mesh) => {
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const m = new THREE.Matrix4(), inst = mesh instanceof THREE.InstancedMesh ? mesh : null;
    for (let n = 0; n < (inst ? inst.count : 1); n++) {
      if (inst) { inst.getMatrixAt(n, m); m.premultiply(mesh.matrixWorld); } else m.copy(mesh.matrixWorld);
      for (let v = 0; v < pos.count; v++) {
        a.fromBufferAttribute(pos, v).applyMatrix4(m);
        const k = key(Math.round(a.x / cell), Math.round(a.z / cell));
        supports.set(k, Math.max(supports.get(k) ?? -Infinity, a.y));
      }
    }
  };
  const scan = (mesh: THREE.Mesh, path: string) => {
    const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const col = mesh.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    const index = mesh.geometry.index, count = index ? index.count : pos.count, m = mesh.matrixWorld;
    const buried = mesh.userData.groundAuditBuriedFaces as Set<number> | undefined;
    // Bridge approaches are uncoloured board-street ramps: every upward face is road.
    const approach = /bridge approaches/.test(path);
    // The positions before covered triangles were shrunk to a point (slab.ts, hideCovered).
    const drawnFrom = o.surfaceAt ? mesh.userData.drawnFrom as THREE.BufferAttribute | undefined : undefined;
    const point = (p: THREE.BufferAttribute, i: number, j: number, k: number) =>
      p.getX(i) === p.getX(j) && p.getY(i) === p.getY(j) && p.getZ(i) === p.getZ(j) &&
      p.getX(i) === p.getX(k) && p.getY(i) === p.getY(k) && p.getZ(i) === p.getZ(k);
    for (let t = 0; t + 2 < count; t += 3) {
      if (buried?.has(t)) continue;
      const ia = index ? index.getX(t) : t, ib = index ? index.getX(t + 1) : t + 1, ic = index ? index.getX(t + 2) : t + 2;
      const hidden = !!drawnFrom && point(pos, ia, ib, ic) && !point(drawnFrom, ia, ib, ic);
      const from = hidden ? drawnFrom! : pos;
      a.fromBufferAttribute(from, ia).applyMatrix4(m); b.fromBufferAttribute(from, ib).applyMatrix4(m); c.fromBufferAttribute(from, ic).applyMatrix4(m);
      let kind: Kind | null = approach ? 0 : null;
      if (col) {
        tint.fromBufferAttribute(col, ia);
        if (wallC.some(near)) {
          if (hidden) continue; // a parapet that is not drawn walls nothing
          if (medianFaces && near(wallC[0])) {
            e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
            // Horizontal concrete tops and sloped Jersey faces. Vertical deck fascias have no
            // plan area. Keep true triangles so a nearby parapet cannot wall the median by proxy.
            if (Math.abs(e1.y) > 1e-7) medianFaces.add(new THREE.Float32BufferAttribute([
              a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
            ], 3), [[a.x, a.z], [b.x, b.z], [c.x, c.z]], .01);
          }
          const top = Math.max(a.y, b.y, c.y);
          const minX = Math.min(a.x, b.x, c.x), maxX = Math.max(a.x, b.x, c.x), minZ = Math.min(a.z, b.z, c.z), maxZ = Math.max(a.z, b.z, c.z);
          for (let i = Math.floor(minX / cell); i * cell <= maxX + cell; i++)
            for (let j = Math.floor(minZ / cell); j * cell <= maxZ + cell; j++) {
              const k = key(i, j);
              walls.set(k, Math.max(walls.get(k) ?? -Infinity, top));
            }
          // The face's own footprint, for the barrier check: the cells the box would give each point
          // along its edges. The bounding box of a long face at an angle spans a neighbouring deck (M3's ramp
          // wall read as a barrier on the mainline's edge 4 m away).
          for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
            const n = Math.max(1, Math.ceil(2 * Math.hypot(q.x - p.x, q.z - p.z) / cell));
            for (let u = 0; u <= n; u++) {
              const i0 = Math.floor((p.x + (q.x - p.x) * u / n) / cell), j0 = Math.floor((p.z + (q.z - p.z) * u / n) / cell);
              for (let di = 0; di <= 1; di++) for (let dj = 0; dj <= 1; dj++) {
                const k = key(i0 + di, j0 + dj);
                wallFaces.set(k, Math.max(wallFaces.get(k) ?? -Infinity, top));
              }
            }
          }
          continue;
        }
        if (roadC.some(near)) kind = 0;
        else if (walkC.some(near)) kind = 1;
      }
      if (kind === null) continue;
      e1.subVectors(b, a); e2.subVectors(c, a);
      const nx = e1.y * e2.z - e1.z * e2.y, ny = e1.z * e2.x - e1.x * e2.z, nz = e1.x * e2.y - e1.y * e2.x;
      const len = Math.hypot(nx, ny, nz);
      if (!len || Math.abs(ny) / len < 0.7) continue;
      if (hidden) { undrawn.push({ mesh: path, p: [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], kind }); continue; }
      let hits = 0;
      raster(a, b, c, cell, (i, j, y) => {
        const k = key(i, j);
        let list = treads.get(k);
        if (!list) treads.set(k, list = []);
        // Adjacent triangles of one surface share edges: one height per surface per cell.
        if (!list.some(q => Math.abs(q.y - y) < 0.002)) { list.push({ y, kind: kind! }); hits++; }
      });
      if (hits) meshes[path] = (meshes[path] ?? 0) + hits * area;
    }
  };
  visit(root, []);

  // Where a deck is not drawn, its street is painted on the surface over it: tread at that height.
  // After the drawn treads, so a drawn one at the same height stands for the cell.
  for (const t of undrawn) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.p;
    a.set(ax, ay, az); b.set(bx, by, bz); c.set(cx, cy, cz);
    // The street is painted on the surface only where its centre line is on it, so a deck whose
    // centre is off it counts for nothing. A deck quad's centre is the middle of its two
    // triangles' longest side, the diagonal.
    const side = ([[a, b], [b, c], [c, a]] as const).reduce((m, s) =>
      Math.hypot(s[1].x - s[0].x, s[1].z - s[0].z) > Math.hypot(m[1].x - m[0].x, m[1].z - m[0].z) ? s : m);
    if (o.surfaceAt!((side[0].x + side[1].x) / 2, (side[0].z + side[1].z) / 2) === null) continue;
    raster(a, b, c, cell, (i, j, y) => {
      const k = key(i, j), top = o.surfaceAt!(i * cell, j * cell);
      // Only a surface above the old deck replaces it; beside the surface nothing does.
      if (top === null || top < y) return;
      let list = treads.get(k);
      if (!list) treads.set(k, list = []);
      if (list.some(q => Math.abs(q.y - top) < 0.002)) return;
      list.push({ y: top, kind: t.kind });
      const name = `${t.mesh} (not drawn, on the surface)`;
      meshes[name] = (meshes[name] ?? 0) + area;
    });
  }

  const out: Record<string, BoardCounts> = Object.fromEntries(boards.map(bd => [bd.id, empty()]));
  const flagged: Record<string, Record<string, Map<number, number>>> = {};
  const flag = (metric: string, board: string, k: number, y: number) => {
    const m = (flagged[metric] ??= {})[board] ??= new Map();
    m.set(k, Math.max(m.get(k) ?? -Infinity, y));
  };
  if (medianFaces) for (const board of boards) {
    const { bounds } = board;
    for (const span of o.medians!(bounds)) {
      const { a, b } = span;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const count = Math.ceil(length * 2);
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        if (x < bounds.minX || x >= bounds.maxX || z < bounds.minZ || z >= bounds.maxZ) continue;
        const row = medianRowAt(a, b, t);
        const groundY = board.terrainAt(x, z);
        const seat = medianSeat(span, row, groundY, board.medianDeckAt ?? noDeck);
        if (seat === null) continue;
        const supportKey = key(Math.round(x / cell), Math.round(z / cell));
        if ((supports.get(supportKey) ?? -Infinity) > seat + MEDIAN_HEIGHT_M) continue;
        const top = seat + MEDIAN_HEIGHT_M;
        if ((o.surfaceAt?.(x, z) ?? -Infinity) > top + .1) continue;
        const covered = medianFaces.at(x, z).some(p => {
          const y = triangleHeight(p, 0, x, z);
          return y !== null && Math.abs(y - top) <= .35;
        });
        if (!covered) {
          out[board.id].medianGapM += length / count;
          flag('medianGap', board.id, supportKey, top);
        }
      }
    }
    out[board.id].medianGapM = +out[board.id].medianGapM.toFixed(2);
  }
  const terrain = new Map<number, number | null>();
  const ground = (k: number) => {
    if (!terrain.has(k)) {
      const [i, j] = unkey(k), x = i * cell, z = j * cell;
      terrain.set(k, boardAt(x, z)?.terrainAt(x, z) ?? null);
    }
    return terrain.get(k)!;
  };
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [k, list] of treads) {
    const [i, j] = unkey(k), x = i * cell, z = j * cell;
    const bd = boardAt(x, z);
    if (!bd) continue;
    const s = out[bd.id];
    s.treadM2 += area;
    const sorted = [...list].sort((p, q) => q.y - p.y);
    // Overlap: the first pair of surfaces less than 0.30 m apart.
    for (let q = 1; q < sorted.length; q++) {
      const d = sorted[q - 1].y - sorted[q].y;
      if (d >= 0.30) continue;
      if (o.allowStacked?.(x, z)) break;
      const road = sorted[q - 1].kind === 0 && sorted[q].kind === 0;
      if (road) { s.stackedRoadM2 += area; flag('stackedRoad', bd.id, k, sorted[q - 1].y); }
      else { s.stackedWalkM2 += area; flag('stackedWalk', bd.id, k, sorted[q - 1].y); }
      break;
    }
    const top = sorted[0].y, g = ground(k);
    if (g === null || top - g < 1.5) continue;
    s.elevatedM2 += area;
    for (const [di, dj] of NB) {
      const kn = key(i + di, j + dj);
      const other = treads.get(kn);
      if (other?.some(q => Math.abs(q.y - top) < 0.3)) continue;
      // The surface carries on beside it, with or without a street on it.
      const beside = o.surfaceAt?.((i + di) * cell, (j + dj) * cell) ?? null;
      if (beside !== null && Math.abs(beside - top) < 0.3) continue;
      s.edgeM += cell;
      if (Math.max(walls.get(k) ?? -Infinity, walls.get(kn) ?? -Infinity) > top + 0.3) { s.walledM += cell; continue; }
      const gn = ground(kn);
      if (gn !== null && Math.abs(gn - top) < 0.5) continue; // lands on the terrain
      // Under the built surface on both sides of the edge: not seen, so no step or drop of the City's.
      const over = o.surfaceAt?.(x, z) ?? null;
      if (over !== null && over > top + 1.5 && beside !== null && beside > top + 1.5) continue;
      if (other?.some(q => q.y < top - 0.3 && q.y > top - 1.5) || (beside !== null && beside < top - 0.3 && beside > top - 1.5)) { s.stepM += cell; flag('step', bd.id, k, top); continue; }
      // At the foot of the built surface's face: no drop to wall.
      if (beside !== null && beside > top + 0.3 && beside < top + FASCIA_M) continue;
      if (o.allowOpen?.(x, z, top)) continue;
      s.openM += cell;
      flag('open', bd.id, k, top);
    }
  }

  // At grade: what connector-paint filled on each board, rasterised the same way.
  for (const [boardId, strips] of o.painted ?? []) {
    const s = out[boardId];
    if (!s) continue;
    const bd = boards.find(q => q.id === boardId)!;
    const owner = new Map<number, number[]>();
    strips.forEach(({ rows }, n) => {
      for (let q = 1; q < rows.length; q++) {
        const ring = [rows[q - 1].inner, rows[q].inner, rows[q].outer, rows[q - 1].outer];
        for (const [p0, p1, p2] of [[ring[0], ring[1], ring[2]], [ring[0], ring[2], ring[3]]]) {
          a.set(p0[0], 0, p0[1]); b.set(p1[0], 0, p1[1]); c.set(p2[0], 0, p2[1]);
          raster(a, b, c, cell, (i, j) => {
            const x = i * cell, z = j * cell;
            if (x < bd.bounds.minX || x >= bd.bounds.maxX || z < bd.bounds.minZ || z >= bd.bounds.maxZ) return;
            const k = key(i, j);
            const list = owner.get(k) ?? [];
            if (!list.includes(n)) list.push(n);
            owner.set(k, list);
          }, true);
        }
      }
    });
    const pairs = new Set<string>();
    for (const [k, list] of owner) {
      if (list.length < 2) continue;
      const [i, j] = unkey(k), x = i * cell, z = j * cell;
      let counted = false;
      for (let p = 0; p < list.length && !counted; p++) for (let q = p + 1; q < list.length && !counted; q++) {
        const ra = strips[list[p]].r, rb = strips[list[q]].r;
        if (ra === rb) continue;
        // A shared node is a joint: ribbons legitimately meet within 3 m of it.
        const ends = [ra.pts[0], ra.pts.at(-1)!].filter(e => [rb.pts[0], rb.pts.at(-1)!].some(f => f[0] === e[0] && f[1] === e[1]));
        if (ends.some(e => Math.hypot(e[0] - x, e[1] - z) < 3)) continue;
        counted = true;
        pairs.add([ra.key, rb.key].sort().join(' '));
      }
      if (counted) { s.paintOverlapM2 += area; flag('paintOverlap', boardId, k, 0); }
    }
    s.paintOverlapPairs = pairs.size;
  }

  // Barrier on shared edges (Sam's A5): every metre along a deck ribbon's joined edge where a wall
  // stands above the deck surface there.
  for (const s of Object.values(out)) s.zoneBarrierM = 0;
  for (const r of ribbons) {
    if (r.kind !== 'bridge') continue;
    for (const side of ['inner', 'outer'] as const) {
      for (let k = 1; k < r.rows.length; k++) {
        if (!r.rows[k - 1].joined?.[side] || !r.rows[k].joined?.[side]) continue;
        // Where the owner covers all but a shoulder of this deck (a merge's taper), its far wall is
        // the combined carriageway's edge and stands on the joined edge's cells: not a barrier
        // between lanes.
        const wid = Math.hypot(r.rows[k].outer[0] - r.rows[k].inner[0], r.rows[k].outer[1] - r.rows[k].inner[1]);
        if ((r.rows[k].covered?.[side] ?? 0) > wid - 2.5) continue;
        const [p0, p1] = [r.rows[k - 1][side], r.rows[k][side]], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        for (let t = 0; t < len; t += cell) {
          const x = p0[0] + (p1[0] - p0[0]) * t / len, z = p0[1] + (p1[1] - p0[1]) * t / len;
          const kk = key(Math.round(x / cell), Math.round(z / cell)), bd = boardAt(x, z);
          if (!bd) continue;
          const top = Math.max(...(treads.get(kk) ?? []).map(q => q.y), -Infinity);
          const wall = wallFaces.get(kk);
          if (top > -Infinity && wall !== undefined && wall > top + 0.3 && wall < top + 1.5) { out[bd.id].zoneBarrierM! += cell; flag('zoneBarrier', bd.id, kk, top); }
        }
      }
    }
  }

  // Cut banks and cross-slope (road kit 4), read on the drawn terrain beside and under every
  // at-grade Connector and I-20 ribbon, every 2 m.
  for (const s of Object.values(out)) { s.sawtoothM = 0; s.crossSlopeM = 0; }
  for (const r of ribbons) {
    if (r.kind !== 'ground') continue;
    const tops: { inner: ({ x: number; z: number; o: number } | null)[]; outer: ({ x: number; z: number; o: number } | null)[] } = { inner: [], outer: [] };
    for (let st = 0; st <= r.line.length; st += 2) {
      const row = sectionAt(r, st);
      const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]);
      if (w < 2) { tops.inner.push(null); tops.outer.push(null); continue; }
      const ux = (row.outer[0] - row.inner[0]) / w, uz = (row.outer[1] - row.inner[1]) / w;
      const bd = boardAt(...row.inner) ?? boardAt(...row.outer);
      if (!bd) { tops.inner.push(null); tops.outer.push(null); continue; }
      // Cross-slope, 0.5 m inside each edge.
      // Each on its own board: the edges can lie either side of a seam (the Sweet Auburn ramp at z -520).
      const own = (x: number, z: number) => (boardAt(x, z) ?? bd).terrainAt(x, z);
      const hi = own(row.inner[0] + ux * 0.5, row.inner[1] + uz * 0.5), ho = own(row.outer[0] - ux * 0.5, row.outer[1] - uz * 0.5);
      if (hi !== null && ho !== null && Math.abs(hi - ho) / Math.max(1, w - 1) > CROSS_SLOPE_MAX) {
        out[bd.id].crossSlopeM! += 2;
        const m = sectionAt(r, st), cx = (m.inner[0] + m.outer[0]) / 2, cz = (m.inner[1] + m.outer[1]) / 2;
        flag('crossSlope', bd.id, key(Math.round(cx / cell), Math.round(cz / cell)), +(Math.abs(hi - ho) / (w - 1)).toFixed(3));
      }
      for (const side of ['inner', 'outer'] as const) {
        const e = row[side], sx = side === 'inner' ? -ux : ux, sz = side === 'inner' ? -uz : uz;
        const y0 = own(e[0], e[1]);
        if (y0 === null) { tops[side].push(null); continue; }
        const hs: number[] = [];
        for (let d = 0.5; d <= CUT_REACH_M; d += 0.5) { const h = own(e[0] + sx * d, e[1] + sz * d); if (h === null) break; hs.push(h); }
        const rise = Math.max(-Infinity, ...hs) - y0;
        if (!(rise >= CUT_RISE_M)) { tops[side].push(null); continue; }
        const k = hs.findIndex(h => h >= y0 + CUT_TOP_FRACTION * rise), o = (k + 1) * 0.5;
        tops[side].push({ x: e[0] + sx * o, z: e[1] + sz * o, o });
      }
    }
    for (const side of ['inner', 'outer'] as const) {
      const t = tops[side], win = Math.round(SAWTOOTH_WINDOW_M / 2);
      for (let i = 0; i < t.length; i++) {
        const p = t[i];
        if (!p) continue;
        const near = t.slice(Math.max(0, i - win), i + win + 1).filter(Boolean) as { o: number }[];
        if (near.length < win) continue;
        const mean = near.reduce((a, q) => a + q.o, 0) / near.length;
        if (Math.abs(p.o - mean) <= SAWTOOTH_M) continue;
        const bd = boardAt(p.x, p.z);
        if (!bd) continue;
        out[bd.id].sawtoothM! += 2;
        flag('sawtooth', bd.id, key(Math.round(p.x / cell), Math.round(p.z / cell)), +Math.abs(p.o - mean).toFixed(2));
      }
    }
  }

  // Lane counts at Connector joints (shared ribbon end nodes), assigned to the board they lie on.
  const joints = new Map<string, { at: [number, number]; incoming: Ribbon[]; outgoing: Ribbon[] }>();
  for (const r of ribbons) {
    if (r.kind === 'tunnel') continue;
    for (const [p, incoming] of [[r.pts.at(-1)!, true], [r.pts[0], false]] as const) {
      const id = p.join(',');
      const jt = joints.get(id) ?? { at: [p[0], p[1]] as [number, number], incoming: [], outgoing: [] };
      (incoming ? jt.incoming : jt.outgoing).push(r);
      joints.set(id, jt);
    }
  }
  for (const [id, jt] of joints) {
    if (!jt.incoming.length || !jt.outgoing.length) continue;
    const bd = boardAt(...jt.at);
    if (!bd) continue;
    const s = out[bd.id];
    const lanesIn = jt.incoming.reduce((n, r) => n + r.lanes, 0), lanesOut = jt.outgoing.reduce((n, r) => n + r.lanes, 0);
    if (jt.incoming.length === 1 && jt.outgoing.length === 1) { if (lanesIn !== lanesOut && !taperedJoints.has(id)) s.abruptLaneSteps++; continue; }
    if (lanesIn !== lanesOut) s.unbalancedJoints++;
    if (!o.gores?.has(id)) s.goresMissing++;
  }

  const bridges = o.bridges?.map(br => scoreBridge(br));
  if (bridges) for (const s of Object.values(out)) Object.assign(s, { bridges: 0, bridgeOpenM: 0, bridgeLipM: 0, bridgeBuriedM2: 0,
    bridgeLowClearance: 0, bridgeUnsupported: 0, bridgeSagged: 0, bridgeGradeBreaks: 0, bridgeKinked: 0 });
  for (const b of bridges ?? []) {
    const s = out[b.board];
    if (!s) continue;
    const add = (k: keyof BoardCounts, v: number) => { (s as unknown as Record<string, number>)[k] = ((s[k] as number | undefined) ?? 0) + v; };
    // A bridge counts toward the floor only while it draws tread (a lost deck must fail the floor).
    add('bridges', b.treadM2 > 0 ? 1 : 0);
    add('bridgeOpenM', b.openM);
    add('bridgeLipM', b.lipM);
    add('bridgeBuriedM2', b.buriedM2);
    add('bridgeLowClearance', b.clearanceM !== null && b.clearanceM < BRIDGE_RULES.clearanceM ? 1 : 0);
    add('bridgeUnsupported', b.spanM > BRIDGE_RULES.unsupportedSpanM && !b.supportCells ? 1 : 0);
    add('bridgeSagged', b.sagM > BRIDGE_RULES.sagM ? 1 : 0);
    add('bridgeGradeBreaks', b.gradeBreakPct > BRIDGE_RULES.gradeBreakPct ? 1 : 0);
    add('bridgeKinked', b.kinkDeg > BRIDGE_RULES.kinkDeg ? 1 : 0);
  }
  // Approaches (Sam's F2): from 4 m onto the deck out to APPROACH_REACH_M along the street, on the
  // centre and near both edges, the drawn road surface has no low point: the street climbs to the
  // deck. Read the road tread near the running level, or the drawn terrain the street is painted on.
  if (o.bridges) for (const s of Object.values(out)) s.approachDips = 0;
  for (const br of o.bridges ?? []) for (const e of br.ends ?? []) {
    const bd = boardAt(e.x, e.z);
    if (!bd || [bd.bounds.minX, bd.bounds.maxX].some(v => Math.abs(e.x - v) < 2) || [bd.bounds.minZ, bd.bounds.maxZ].some(v => Math.abs(e.z - v) < 2)) continue;
    const deckY = br.levelAt(e.x - e.dx * 2, e.z - e.dz * 2);
    if (deckY === null) continue;
    let worst = 0;
    for (const f of [-0.4, 0, 0.4]) {
      const nx = -e.dz * f * e.width, nz = e.dx * f * e.width, hs: number[] = [];
      let prev = deckY;
      for (let d = -4; d <= APPROACH_REACH_M; d += cell) {
        const x = e.x + e.dx * d + nx, z = e.z + e.dz * d + nz;
        const near = (treads.get(key(Math.round(x / cell), Math.round(z / cell))) ?? []).filter(t => t.kind === 0 && t.y > prev - 2 && t.y < prev + 1.5);
        const ground = bd.terrainAt(x, z);
        const y = Math.max(near.length ? Math.max(...near.map(t => t.y)) : -Infinity, ground !== null && ground > prev - 2 && ground < prev + 1.5 ? ground : -Infinity);
        if (y === -Infinity) break;
        hs.push(y); prev = y;
      }
      // Only ends that land at grade: the road surface runs on from the deck near its level (an
      // end on a wall or another structure drops away and has no street approach).
      if (hs.length < 4 + 10) continue;
      let left = -Infinity;
      const right = hs.map((_, i) => Math.max(...hs.slice(i)));
      for (let i = 1; i < hs.length - 1; i++) { left = Math.max(left, hs[i - 1]); worst = Math.max(worst, Math.min(left, right[i + 1]) - hs[i]); }
    }
    if (worst > APPROACH_DIP_M) {
      out[bd.id].approachDips! += 1;
      flag('approachDip', bd.id, key(Math.round(e.x / cell), Math.round(e.z / cell)), +worst.toFixed(2));
    }
  }
  function scoreBridge(br: LintBridge): BridgeCounts {
    const c: BridgeCounts = { id: br.id, board: br.board, treadM2: 0, walledM: 0, openM: 0, stepM: 0, lipM: 0, clearanceM: null, buriedM2: 0, supportCells: 0,
      sagM: br.sagM ?? 0, gradeBreakPct: br.gradeBreakPct ?? 0, kinkDeg: br.kinkDeg ?? 0, spanM: Math.round(Math.max(0, ...br.crossings.map(q => q.spanM))) };
    // This bridge's own cells: a drawn tread within 0.3 m of its own level there.
    const own = new Map<number, number>();
    for (let i = Math.floor(br.box.minX / cell); i * cell <= br.box.maxX; i++)
      for (let j = Math.floor(br.box.minZ / cell); j * cell <= br.box.maxZ; j++) {
        // deckAt reads this bridge's drawn tread triangles, whatever their colour (17th Street,
        // the junction decks), so its height is the cell's own tread.
        const level = br.levelAt(i * cell, j * cell);
        if (level !== null) own.set(key(i, j), level);
      }
    // Clearance is read over the under-road's middle, clear of the abutments' rising ground.
    const within = (x: number, z: number) => br.crossings.filter(q => Math.hypot(q.x - x, q.z - z) <= Math.min(4, q.spanM / 2));
    const near = (x: number, z: number) => within(x, z).length > 0;
    for (const [k, y] of own) {
      const [i, j] = unkey(k), x = i * cell, z = j * cell;
      c.treadM2 += area;
      const top = supports.get(k);
      if (top !== undefined && top > y - br.depthM - 3 && top < y + 0.5) c.supportCells++;
      // The surface under the deck: the highest tread more than 0.3 m below it, or the terrain
      // (an under-road at grade is board paint on the terrain).
      const below = (treads.get(k) ?? []).filter(q => q.y < y - 0.3).sort((p, q) => q.y - p.y)[0]?.y;
      const g = ground(k);
      // The deck body reaching a road tread under it (the terrain at an abutment is a landing).
      if (below !== undefined && y - below < br.depthM) c.buriedM2 += area;
      const under = Math.max(below ?? -Infinity, g ?? -Infinity);
      // Where every crossing road here is a deck, one passes over this one (I-20's long link over two
      // flyovers) and no road tread runs under this deck, the terrain below is not an under-road: no
      // clearance to read. A road tread under it, or a road at grade crossing here, is still read.
      const overhead = below === undefined && within(x, z).every(q => q.deck) && (treads.get(k) ?? []).some(q => q.y > y + 0.3);
      if (under > -Infinity && near(x, z) && !overhead && y - br.depthM - under < (c.clearanceM ?? Infinity)) {
        c.clearanceM = y - br.depthM - under;
        // Where the least clearance is read, and over what (a tread or the terrain).
        c.clearanceAt = [x, z, +y.toFixed(2), +under.toFixed(2), below !== undefined && below >= (g ?? -Infinity) ? 'tread' : 'terrain'];
      }
      if (g === null || y - g < 1.5) continue;
      for (const [di, dj] of NB) {
        const kn = key(i + di, j + dj);
        if (own.has(kn)) continue;
        const other = treads.get(kn);
        if (other?.some(q => Math.abs(q.y - y) <= 0.03)) continue;
        // The surface joins this deck as another tread would: flush, or with a lip. A flush join
        // wins over a lower tread under it.
        const beside = o.surfaceAt?.((i + di) * cell, (j + dj) * cell) ?? null;
        if (beside !== null && Math.abs(beside - y) <= 0.03) continue;
        if (other?.some(q => Math.abs(q.y - y) < 0.3) || (beside !== null && Math.abs(beside - y) < 0.3)) {
          // A graded landing can change by >3 cm over one cell. Measure both
          // surfaces at the actual deck edge before calling the height change a lip.
          const landingAt = br.landingAt;
          const dx = di * cell, dz = dj * cell;
          const match = landingAt?.(x + dx, z + dz);
          if (match != null && Math.abs(match - y) < .3) {
            let inside = 0, outside = 1, edgeY = y;
            for (let i = 0; i < 8; i++) {
              const mid = (inside + outside) / 2;
              const level = br.levelAt(x + dx * mid, z + dz * mid);
              if (level === null) outside = mid;
              else { inside = mid; edgeY = level; }
            }
            const nextY = landingAt?.(x + dx * outside, z + dz * outside);
            if (nextY != null && Math.abs(nextY - edgeY) <= .03) continue;
          }
          c.lipM += cell;
          continue;
        }
        if (Math.max(walls.get(k) ?? -Infinity, walls.get(kn) ?? -Infinity) > y + 0.3) { c.walledM += cell; continue; }
        const gn = ground(kn);
        if (gn !== null && Math.abs(gn - y) < 0.5) continue;
        if (other?.some(q => q.y < y - 0.3 && q.y > y - 1.5) || (beside !== null && beside < y - 0.3 && beside > y - 1.5)) { c.stepM += cell; continue; }
        if (o.allowOpen?.(x, z, y)) continue;
        c.openM += cell;
      }
    }
    if (c.clearanceM !== null) c.clearanceM = +c.clearanceM.toFixed(2);
    return c;
  }

  const sites: RoadLintResult['sites'] = {};
  for (const [metric, byBoard] of Object.entries(flagged)) {
    const all: (Site & { board: string })[] = [];
    for (const [board, cells] of Object.entries(byBoard)) {
      const found = sitesOf(cells, cell, metric === 'approachDip' || metric === 'medianGap' ? 1 : 3);
      const s = out[board];
      if (metric === 'stackedRoad') s.stackedRoadSites = found.length;
      if (metric === 'stackedWalk') s.stackedWalkSites = found.length;
      if (metric === 'step') s.stepSites = found.length;
      if (metric === 'open') s.openSites = found.length;
      all.push(...found.map(f => ({ ...f, board })));
    }
    // The largest 40 City-wide, and the largest 8 on every board, so a regression on a small
    // board still shows where it is.
    const top = all.sort((p, q) => q.cells - p.cells), keep = new Set(top.slice(0, 40));
    for (const board of Object.keys(byBoard)) top.filter(t => t.board === board).slice(0, 8).forEach(t => keep.add(t));
    sites[metric] = o.allSites ? top : top.filter(t => keep.has(t));
  }
  for (const s of Object.values(out)) for (const k of Object.keys(s) as (keyof BoardCounts)[]) if (k !== 'medianGapM') s[k] = Math.round(s[k] as number);
  return { boards: out, sites, meshes, ...(bridges ? { bridges } : {}) };
}
