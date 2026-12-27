import { TRACK_BED_WIDTH, TRACK_COLOURS, TRACK_GAUGE, TRACK_RAIL_WIDTH, TRACK_TIE_HALF, TRACK_TIE_PERIOD, TRACK_TIE_SHARE } from './track-bed';
import { hallRailway, plazaCrossing } from './gwcc';
import { trackJoinPoint } from './track-join';
import { drawClaraMeerBridge } from '../city/clara-meer';
import { drawFourthWardPark } from '../city/fourth-ward-park';
import { drawEastTrail, eastTrail, eastTrailDecks, eastTrailOpening, TRAIL_DECK_WIDTH } from './eastside-trail';
import { drawKendedaWalk } from '../city/kendeda-walk';
import { triangleHeight } from './tread-height';
import { bedFlags, cuttingYieldsSteps, type BallastQuad } from './cutting';
import { cutOut, drapeTriangle, type DrapeGround, type TriangleSource } from './drape';
import type { GroundYield } from './surface';
import { drawJunctionDecks } from './junction-decks';
import { keepColumns } from './bridge-approaches';
import { isR16Ground } from '../../../pipeline/prototypes/highway-four-ground/grade';
import { colourDrop, orderForFarSteps, registerFar } from './far-form';
import * as THREE from 'three';
import { breathe, deferIdle, runSync, type Build } from '../core/slice';
import { Builder, Line, compactAttributes, segDist, setByteFaceNormals, type P2 } from '../vignette/geom';
import { PlacementIndex } from '../vignette/spatial';
import { alongOn, taperedJoints, gores, joinedAt, joinedWith, matchRibbon, ribbons, sectionAt, stripePoint, type Ribbon, type Section } from './connector-corridor';
import { PAL } from '../vignette/world';
import { drawRailDeck, railDeck, railStructures, type RailDeck, type RailStructure } from './rail-structures';
import type { GroundGrid } from './grid';
import { lostDeckApplies, seatDecks } from './lost-deck';
import { gulchArms, onGarageRoof } from './gulch-arms';
import { slabAt, hideCovered, lowerService, movedToRamp, slabApplies, slabCovers, wallStations } from './slab';
import { DECK_LIFT, roadWidth, type TerrainCity, type TransportRun } from './transport-data';
import { ribbonSidewalks } from './ribbon-sidewalks';
import { deckForks, deckShoulder, guardOnFill, slabContact } from './deck-edges';
import { attachSidewalks, inBand, pedestrianDeck } from './sidewalk-decks';
import { someConnectorLane, inConnectorLanes, paintedGores } from './connector-paint';
import { FREEDOM_FORK } from './freedom-parkway';
import { clearPiers, deckWidthOf, MIN_PIER_HEIGHT_M, placePierSteps, setPiers, spanFor, supportMatrices, type PierDeck } from './piers';
import { pierObstacles } from './pier-clearance';
import { drawSeventeenthStreet } from '../city/seventeenth-street';
import { drawStreetBridges, MOUTH_FADE_M, mouthLift, onMouth, rampMouthCuts, type MouthCut } from './street-bridges';
import { drawFreewayMediansSteps, type MedianDeckAt } from './freeway-median';
import { pathConcrete, pathWidth, westsidePaths } from './westside-path';

type GroundAt = ((x: number, z: number, run?: TransportRun) => number | null) & { footingTerrain?: TriangleSource & { sampleScene?(x: number, z: number): number | null }; raisedEnds?: WeakMap<P2, number> };
/** Road tread over its support, and the widest band of a deck that lands on the board. */
const LANDING_BAND_M = 1.5, LANDING_BANK_M = 1, LANDING_TOLERANCE_M = .06;
/** Seam ends crossed so obliquely that their corners need more than the usual SEAM_SLIDE_M, listed
 * with the one grade both halves carry along the seam there. 38964506 crosses z 1100 at 26 degrees
 * and needs 8.5 m; the south band's survey falls 6.3% to this node and row 1's 6.9% after it. */
export const STEEP_SEAMS: { node: P2; grade: number }[] = [{ node: [41.78, 1100], grade: -.066 }];
const SEAM_SLIDE_M = 6, STEEP_SLIDE_M = 10, SEAM_PLANE_M = 10;
/** On a lane taper's widened rows: offsets within this far of an edge are measured from the widened
 * edge (its edge line), and the added lane's line runs this far inside the old edge, metres. */
const EDGE_BAND_M = 0.25, ADDED_LINE_M = 0.5;
/** A deck that must arrive this far above the board gets a landing approach. */
const LANDING_RISE_M = .5, LANDING_RISE_MAX_M = 2.5, LANDING_GRADE = .08;

export interface FreightTreadPoint {
  s: number;
  position: THREE.Vector3;
}
export interface SurfaceTransport {
  freightTreads: FreightTreadPoint[][];
  /** Scene y on the specified road deck, or null outside its visible tread. */
  deckAt(x: number, z: number, run: TransportRun): number | null;
  /** deckAt by a full scan of the run's treads, without the index (for tests). */
  deckAtScan(x: number, z: number, run: TransportRun): number | null;
  clearOfFreight(x: number, z: number): boolean;
  /** Graded cuttings for ground ballast the terrain stands over. Carve the board with them
   * (`area.carve`) once the transport is built: they only lower the terrain. */
  cutting: GroundYield[];
  group: THREE.Group;
  setNight?(factor: number): void;
  structuralTier: 'illustrative';
  dispose(): void;
}

// One texture period is 0.8 scene metres along track, and 4.2 metres across.
// Keeping the sleepers and steel in the tread avoids a box draw for each sleeper.
function freightTexture() {
  const w = 128, h = 16;
  const bytes = new Uint8Array(w * h * 4);
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w; col++) {
      const d = Math.abs(((col + 0.5) / w - 0.5) * TRACK_BED_WIDTH);
      const rail = Math.abs(d - TRACK_GAUGE / 2) < TRACK_RAIL_WIDTH / 2;
      const sleeper = d < TRACK_TIE_HALF && row < h * TRACK_TIE_SHARE;
      const color = rail ? TRACK_COLOURS.rail : sleeper ? TRACK_COLOURS.sleeper : TRACK_COLOURS.ballast;
      bytes.set([...color, 255], (row * w + col) * 4);
    }
  }
  const map = new THREE.DataTexture(bytes, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** Attach beside the terrain group. All heights use the board's shared scene zero. */

/** Cell size of deckAt's tread index (metres). */
const TREAD_CELL_M = 8;
const cellKey = (cx: number, cz: number) => (cx + 32768) * 65536 + (cz + 32768);
/**
 * The x/z box of every point triangleHeight accepts for triangle `i`: the triangle grown by its
 * tolerance in barycentric terms (u >= -e|c|, v >= -e|b|, u + v <= 1 + e|c - b|), plus a millimetre.
 * A sliver's tolerance reaches well past its own vertices, so its own box would not do.
 */
function acceptedBox(p: THREE.BufferAttribute, i: number): [number, number, number, number] {
  const ax = p.getX(i), az = p.getZ(i), bx = p.getX(i + 1) - ax, bz = p.getZ(i + 1) - az, cx = p.getX(i + 2) - ax, cz = p.getZ(i + 2) - az;
  const det = bx * cz - bz * cx;
  if (Math.abs(det) < 1e-8) return [Infinity, -Infinity, Infinity, -Infinity];
  const eps = 0.0001 / Math.abs(det), eu = eps * Math.hypot(cx, cz), ev = eps * Math.hypot(bx, bz), ew = eps * Math.hypot(cx - bx, cz - bz);
  const corners = [[-eu, -ev], [1 + ew + ev, -ev], [-eu, 1 + ew + eu]];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [u, v] of corners) {
    const x = ax + u * bx + v * cx, z = az + u * bz + v * cz;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  return [minX - .001, maxX + .001, minZ - .001, maxZ + .001];
}

export function createSurfaceTransport(city: TerrainCity, grid: GroundGrid, terrainGround: GroundAt,
  cut?: { freight: TransportRun; treadY: number }, extra?: StructureExtra, bake?: TransportBake, inspectRampEnd?: InspectRampEnd): SurfaceTransport {
  return runSync(buildSurfaceTransport(city, grid, terrainGround, cut, extra, bake, inspectRampEnd));
}

/** Build-time survey of the actual terminal cross-sections, in structural mesh coordinates. */
export type InspectRampEnd = (ribbon: Ribbon, part: TransportRun, toe: 0 | 1, row: number[][]) => void;

/** One mesh of a baked transport, as assembled: final attributes (positions as drawn, and the whole
 * deck the heights read when the slab hid some). */
export interface BakedTransportMesh {
  /** No normals: they are the byte face normals of `pos` (setByteFaceNormals), made again on adoption. */
  name: string; pos: Float32Array; whole?: Float32Array; color: Uint8Array; uv?: Float32Array; farKeep?: number;
}
/**
 * A transport's drawing, baked (city/downtown-bake.ts): what the draw phase leaves for assembly, with
 * runs as indices into `data.roads`. Replayed, the draw is skipped and these are adopted; everything
 * else (cuttings, piers, deckAt, the far form) runs as usual on them.
 */
export interface BakedTransport {
  meshes: BakedTransportMesh[];
  /** [road index, vertex offsets (remapped, as deckAt reads them), each stored as the difference from the one before]. */
  roadTreads: [number, Int32Array][];
  bridgeRuns: number[]; sharedDecks: number[]; junctionRuns: number[]; attached: number[];
  junctionWidths: [number, number][];
  /** Ballast quads, 12 numbers each, and the number of quads per run. */
  ballast: Float64Array; ballastRuns: number[];
  /** [ring (x, z pairs), floor y]. */
  footbridgeYields: [number[], number][]; deckYields: [number[], number][];
  /** Freight tread points (s, x, y, z) and the number per tread. */
  freightTreads: Float64Array; freightTreadRuns: number[];
}
/** A baked mesh's geometry, as builder.geometry, the far ordering and compactAttributes left it. */
function bakedGeometry(m: BakedTransportMesh) {
  const g = new THREE.BufferGeometry();
  // Normals from the whole deck, as the build made them before the slab hid any of it.
  g.setAttribute('position', new THREE.BufferAttribute(m.whole ?? m.pos, 3));
  setByteFaceNormals(g);
  if (m.whole) g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.color, 3, true));
  if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
  return g;
}
/** Record a transport's drawing (the bake script), or replay one (the page, once the bake checked out). */
export interface TransportBake {
  record?: (baked: BakedTransport) => void; replay?: BakedTransport;
  /** Downtown's: its bridge supports draw before every other board's (terrain/piers.ts setPiers). */
  leadPiers?: boolean;
}

/**
 * createSurfaceTransport as a build that yields between runs (core/slice.ts). Runs draw into the
 * shared builders in the same order either way, so the geometry, vertex order and far prefix are
 * identical (terrain/sliced-build.test.ts fingerprints them).
 */
/** Douglas–Peucker on 3D points: the indices to keep so no dropped point lies farther than tol
 * from the chord between its kept neighbours. Ends always kept. */
export function simplify3(pts: number[][], tol: number): number[] {
  const keep = new Set([0, pts.length - 1]);
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const [a, b] = [pts[i], pts[j]];
    const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], len2 = ab[0]**2 + ab[1]**2 + ab[2]**2 || 1;
    let worst = -1, at = -1;
    for (let k = i + 1; k < j; k++) {
      const p = pts[k], t = Math.max(0, Math.min(1, ((p[0]-a[0])*ab[0] + (p[1]-a[1])*ab[1] + (p[2]-a[2])*ab[2]) / len2));
      const d = Math.hypot(p[0]-a[0]-ab[0]*t, p[1]-a[1]-ab[1]*t, p[2]-a[2]-ab[2]*t);
      if (d > worst) { worst = d; at = k; }
    }
    if (worst > tol) { keep.add(at); stack.push([i, at], [at, j]); }
  }
  return [...keep].sort((x, y) => x - y);
}

/** Two street decks ending at one node less than this apart (radians) merge into one structure. */
export const MERGE_ANGLE = Math.PI / 3;
/** A merge reaches this far from its node, metres. */
export const MERGE_REACH_M = 20;
/** The narrower deck of a merge sits this far under the wider, metres. */
export const MERGE_UNDER_M = 0.04;
/** A branch deck's own profile departs from its owner's over this distance past the nose, metres. */
export const ZONE_FADE_M = 40;
/** Length over which a measured deck's tread comes down to the ground it lands on, metres. */
const TOE_EASE_M = 12;
/** How far a deck on a measured surface rises to meet drawn ground standing just above it (at grade,
 * and at its ends), metres. It never dives: over a cut it keeps the surface. */
const FLUSH_M = .2;
/** In a zone a branch deck follows its owner this far under it, metres (F2's merge uses 0.04). */
export const ZONE_UNDER_M = 0.015;
/** In a climbing zone the branch still follows where within ZONE_BLEND_LO_M of its owner, blending to its
 * own profile by ZONE_BLEND_HI_M, metres. */
export const ZONE_BLEND_LO_M = 0.1, ZONE_BLEND_HI_M = 0.8;
/** A branch deck follows its owner in a zone only where nowhere in it would it move more than this, metres. */
export const ZONE_FOLLOW_MAX_M = 0.5;
/** Decks this far apart in a zone are a real grade separation, metres: no follow, the wall stays. */
export const ZONE_SEPARATION_M = 1.5;
/** On an open shared edge the side face is left out only where the decks are this close in height, metres. */
export const SEAM_FLUSH_M = 0.3;
/** The width kept of a ribbon deck wholly covered by the deck beside, metres (its parapet's own). */
const COVERED_SLIVER_M = .3;
/** Past a gore nose the formerly shared edge is always walled for this distance, metres. */
export const GORE_WALL_M = 80;
/** Two decks meeting at a node close a lip between them over this length each, metres. */
export const JOINT_BLEND_M = 15;
/** Length of the vertical curve that rounds each grade break of an inferred deck, metres. */
export const VERTICAL_CURVE_M = 20;
/**
 * A deck profile with no sag (bridge kit): the upper concave hull of the required heights
 * (s, y), then a moving average over VERTICAL_CURVE_M that rounds each break. Ends keep their
 * heights. Input sorted by s; returns the same stations. Without `curve`, the hull's straight
 * grades are left unrounded.
 */
export function smoothDeckProfile(req: [number, number][], curve = true): [number, number][] {
  const pts = req.filter((p, i) => i === 0 || p[0] > req[i - 1][0]);
  if (pts.length < 3) return req;
  const hull: [number, number][] = [];
  for (const p of pts) {
    while (hull.length >= 2) {
      const [a, b] = [hull[hull.length - 2], hull[hull.length - 1]];
      // Drop b when it lies on or below the chord a→p (keeps the upper, concave chain).
      if ((b[1] - a[1]) * (p[0] - a[0]) <= (p[1] - a[1]) * (b[0] - a[0])) hull.pop(); else break;
    }
    hull.push(p);
  }
  const at = (s: number) => {
    let k = 1;
    while (k < hull.length - 1 && hull[k][0] < s) k++;
    const [a, b] = [hull[k - 1], hull[k]];
    return a[1] + (b[1] - a[1]) * (s - a[0]) / ((b[0] - a[0]) || 1);
  };
  const s0 = pts[0][0], s1 = pts.at(-1)![0];
  if (!curve) return req.map(([s, need]) => [s, Math.max(need, at(s))]);
  // The average of a concave hull lies under it near each break: clearance wins there, so the
  // profile never drops below what the deck must clear.
  return req.map(([s, need]) => {
    const half = Math.min(VERTICAL_CURVE_M / 2, s - s0, s1 - s);
    if (half <= 0) return [s, Math.max(need, at(s))];
    let sum = 0;
    for (let k = 0; k <= 8; k++) sum += at(s - half + (2 * half * k) / 8);
    return [s, Math.max(need, sum / 9)];
  });
}

/**
 * Nodes where unsurveyed decks meet and take one height. Each deck otherwise carries its own far
 * end's height to the joint, and they step there: at Mitchell Street over the rail cut three
 * arrived 1.5 to 3 m apart. The height is the highest bank any of them starts from. Listed nodes
 * only (as MERGE_NODES).
 */
export const LEVEL_NODES: P2[] = [[-483.7, 99]];
/** Ted Turner Drive's arm into the Mitchell level node ends along the edge of Mitchell's deck: level
 * with that deck, a square end would lie on it (or stop short of it at one corner). The end row
 * stands `back` metres up the arm from the node at its centre, `skew` more per metre toward the
 * west. `from` is the arm's last point before the node. */
export const LEVEL_ARM: { from: P2; node: P2; back: number; skew: number } = { from: [-480.78, 90.36], node: [-483.7, 99], back: 5.7, skew: .26 };
/**
 * The block of the rail cut with the MLK Jr Drive and Mitchell Street viaducts. A deck lying wholly
 * in it that crosses the railway is smoothed as a freeway bridge is (smoothDeckProfile). Other decks
 * over the railway have the same fault and keep their shape for now: the Gulch slab's ramps are
 * built to meet one of them.
 */
export const VIADUCT_BLOCK = { minX: -650, maxX: -290, minZ: -90, maxZ: 170 };
/** More decks over the railway smoothed the same way, each named by the first point of its run:
 * downtown decks with the same tooth per track (the follow-up to the viaducts of VIADUCT_BLOCK), a
 * street and its footways together so the footways stay level with it. The last five are paired with
 * the Gulch slab ramps. Check their far ends too, since three start at shared nodes.
 * For the arena street and walk smooth only the railway span beyond the final garage
 * connection (from), preserving all six service decks' original separations. */
export const VIADUCT_DECKS: [number, number, { end: P2; from?: P2 }?][] = [
  [-658.01, 447.3], [-669.65, 433.67], [-566.06, 178.27], [-573.62, -1143.88], [-648.14, -1106],
  [-571.53, -1132.22], [-524.12, 374.16], [12.39, -148.79], [21.42, -135.8], [15.98, -141.71],
  [-293.38, 39.77, { end: [-138.3, -312.93] }],
  [-191.31, -433.3, { end: [-593.48, -175.44], from: [-453.63, -264.22] }],
  [-194.57, -132.27, { end: [-149.51, -290.07] }], [-209.62, -137.07, { end: [-158.74, -301.66] }],
  [-352.86, -296.99, { end: [-580.72, -179.16], from: [-447.53, -257.02] }],
];
/** Joints where a side deck that is not smoothed meets a smoothed one part way along it. The smoothed
 * deck keeps its unsmoothed height there, and its profile is smoothed on each side of the joint:
 * without this the MLK footway passed 0.9 m over the sidewalk that joins it. */
export const PINNED_JOINTS: P2[] = [[-298.42, 26.59]];
/**
 * A footway deck that crosses a roadway at the roadway's own level (a mapped crossing): it is
 * left undrawn (deck, edges, parapets) where it lies within `half` metres of the road's centreline,
 * where it lay across the carriageway. `first` is the footway's first point, `road` the
 * centreline of the roadway it crosses (Mitchell Street at the level node).
 */
export const ROAD_CROSSINGS: { first: P2; road: P2[]; half: number }[] = [
  { first: [-490.94, 85.89], road: [[-571.53, 42.57], [-494.76, 91.75], [-483.7, 99]], half: 5.5 },
];
/** Parapets also stop this far past the deck's clip: with stations 2 m apart a parapet end left right at the edge stood as two posts on Mitchell's far parapet. */
const CROSSING_PARAPET_MARGIN_M = .7;
function onCrossedRoad(run: TransportRun, x: number, z: number, margin = 0): boolean {
  for (const c of ROAD_CROSSINGS) {
    if (Math.hypot(run.pts[0][0] - c.first[0], run.pts[0][1] - c.first[1]) > .05) continue;
    for (let i = 1; i < c.road.length; i++) {
      const [a, b] = [c.road[i - 1], c.road[i]], dx = b[0] - a[0], dz = b[1] - a[1];
      const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < c.half + margin) return true;
    }
  }
  return false;
}
/** Which code path drew a road deck (bridge inventory, road-kit part 2). */
export type DeckSource = 'street-bridge' | 'junction' | 'seventeenth' | 'fitted' | 'profiled' | 'inferred';
/** Dev: every built board transport, for the bridge inventory (terrain/bridge-inventory.ts). */
export const builtTransports = new Map<TerrainCity, {
  board: string; roads: TransportRun[]; rail: TransportRun[];
  deckAt: (x: number, z: number, run: TransportRun) => number | null; source: (run: TransportRun) => DeckSource;
  sceneZero: number; medianTriangles: number; medianDeckAt: MedianDeckAt;
}>();
/** Dev: every unsurveyed deck joint whose height comes across the join (road-kit review). */
export const acrossJoints: { board: string; at: P2; before: number | null; after: number }[] = [];

/** More structure drawn into the shared structural mesh (city/covered-span.ts): no extra draw call. */
export type StructureExtra = (structures: Builder) => void | Build<void>;

export type MergeMate = { run: TransportRun; half: number; node: P2; minor: boolean };
// The Freedom Parkway mainline and North Highland exit part on one deck (freedom-parkway.ts).
const freedomFork = ([x, z]: P2) => x === FREEDOM_FORK[0] && z === FREEDOM_FORK[1];
// Estimated merge extent. Both slabs need one surface while their footprints
// overlap, including the first few metres past the gore.
const FREEDOM_MERGE_M = 40;

export const MERGE_NODES: P2[] = [
  FREEDOM_FORK,
  // F2: Andrew Young International Boulevard's ramp deck joins its overpass over the Connector.
  [1147.4, -700.8],
];
/** Street decks on the listed forks share one surface. The narrower deck
 * (a link on a tie) gives up its paint where it overlaps the wider one. */
export function streetMerges(roads: readonly TransportRun[], nodes: readonly P2[] = MERGE_NODES) {
  const out = new Map<TransportRun, MergeMate[]>();
  const streets = roads.filter(r => r.kind === 'bridge' && r.cls !== 'motorway' && r.pts.length > 1 && !r.replaced && !['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(r.cls));
  const at = new Map<string, { run: TransportRun; dir: P2 }[]>();
  for (const r of streets) for (const i of [0, r.pts.length - 1]) {
    const n = r.pts[i], q = r.pts[i === 0 ? 1 : i - 1], l = Math.hypot(q[0] - n[0], q[1] - n[1]) || 1;
    const k = n.join(',');
    at.set(k, [...at.get(k) ?? [], { run: r, dir: [(q[0] - n[0]) / l, (q[1] - n[1]) / l] }]);
  }
  const widthOf = (r: TransportRun) => r.crossSection?.width ?? roadWidth(r);
  const isLink = (r: TransportRun) => r.sub === 'link' || r.cls.endsWith('_link');
  for (const [k, ends] of at) for (const e of ends) for (const f of ends) {
    const [nx, nz] = k.split(',').map(Number);
    if (!nodes.some(q => Math.hypot(q[0] - nx, q[1] - nz) < 1)) continue;
    if (e === f || e.run === f.run || e.dir[0] * f.dir[0] + e.dir[1] * f.dir[1] < Math.cos(MERGE_ANGLE)) continue;
    const we = widthOf(e.run), wf = widthOf(f.run);
    const minor = we < wf || (we === wf && isLink(e.run) && !isLink(f.run));
    out.set(e.run, [...out.get(e.run) ?? [], { run: f.run, half: wf / 2, node: k.split(',').map(Number) as P2, minor }]);
  }
  return out;
}

/** Deck joints mitred (road kit, Sam's Spring Techwood joints, 2026-11-30): where two decks continue
 * each other at a node with a turn, each slab ended square to its own last segment, opening a V on the
 * bend's outside and a parapet step. Listed nodes only for now (as MERGE_NODES). */
export const MITRE_NODES: P2[] = [
  [264.58, -1576.21], // the Spring Street tertiary link's two pieces
  [246.03, -1566.67], // the Spring Techwood Connector's two pieces, beside the link's diverge
  [245.92, -1572.02], // Spring Street into the Connector
  [248.57, -1620.48], // Spring Street's two pieces at the tertiary link's diverge (6.6 degrees)
];
/** The most a mitred joint turns (radians): sharper is a junction, not a continuation. */
export const MITRE_MAX_TURN = Math.PI / 4;
/** For each mitred deck end, the through tangent at the node, in the run's own direction: both runs
 * of a pair share one end section, along the tangents' bisector. At each listed node the straightest
 * pair of drawn bridge ends is mitred; a third end (a branch) keeps its square end. */
export function deckMitres(roads: readonly TransportRun[], nodes: readonly P2[] = MITRE_NODES) {
  const out = new Map<TransportRun, [P2 | null, P2 | null]>();
  for (const node of nodes) {
    // Each end at the node, with its outward direction (away from the node along the run).
    const ends: { run: TransportRun; last: boolean; out: P2 }[] = [];
    for (const r of roads) {
      if (r.kind !== 'bridge' || r.pts.length < 2 || r.replaced) continue;
      for (const last of [false, true]) {
        const n = last ? r.pts[r.pts.length - 1] : r.pts[0], q = last ? r.pts[r.pts.length - 2] : r.pts[1];
        if (Math.hypot(n[0] - node[0], n[1] - node[1]) > .05) continue;
        const l = Math.hypot(q[0] - n[0], q[1] - n[1]);
        if (l) ends.push({ run: r, last, out: [(q[0] - n[0]) / l, (q[1] - n[1]) / l] });
      }
    }
    let best: [typeof ends[number], typeof ends[number]] | null = null, bestTurn = MITRE_MAX_TURN;
    for (const a of ends) for (const b of ends) {
      if (a === b || a.run === b.run) continue;
      // Straight through: the two outward directions are opposite.
      const turn = Math.acos(Math.max(-1, Math.min(1, -(a.out[0] * b.out[0] + a.out[1] * b.out[1]))));
      if (turn < bestTurn) { bestTurn = turn; best = [a, b]; }
    }
    if (!best || bestTurn < 1e-3) continue;
    for (const [a, b] of [best, [best[1], best[0]]] as const) {
      // The through direction in a's own travel: away from the node at its start, into it at its end.
      const sign = a.last ? -1 : 1, tx = sign * (a.out[0] - b.out[0]), tz = sign * (a.out[1] - b.out[1]), l = Math.hypot(tx, tz);
      const e = out.get(a.run) ?? [null, null];
      e[a.last ? 1 : 0] = [tx / l, tz / l];
      out.set(a.run, e);
    }
  }
  return out;
}

export function* buildSurfaceTransport(city: TerrainCity, grid: GroundGrid, terrainGround: GroundAt,
  cut?: { freight: TransportRun; treadY: number }, extra?: StructureExtra, bake?: TransportBake, inspectRampEnd?: InspectRampEnd): Build<SurfaceTransport> {
  const replay = bake?.replay;
  // The Eastside Trail's bridges run on to the old rail grade (S6 and S7 only; eastside-trail.ts).
  city = eastTrailDecks(city, grid.manifest.vertical.sceneZeroNavd88M);
  const source = city.terrainTransport;
  if (source?.version !== 1) throw new Error('Missing scoped terrain transport. Run pnpm data:city.');
  // Replay skips mesh generation but still indexes these tracks for pier clearance.
  const data = slabApplies(grid.manifest)
    ? { ...source, rail: hallRailway(source.rail, terrainGround, grid.manifest.vertical.sceneZeroNavd88M) }
    : source;
  // Junctions seated at one level on the lost deck's ground (lost-deck.ts DECK_SEATS).
  if (lostDeckApplies(grid.manifest)) seatDecks(terrainGround, data.roads);
  const group = new THREE.Group();
  group.name = 'Surface transport';
  group.userData.structuralHeightTier = 'illustrative';
  const structures = new Builder(), freight = new Builder(), uv: number[] = [];
  // Structure triangles the far form skips (far-form.ts): deck undersides, parapet tops and
  // inner faces. Lane markings are matched by colour when the mesh is built.
  const farDrop = new Set<number>();
  const dropNext = (quads: number) => { const t = structures.pos.length / 9; for (let i = 0; i < 2 * quads; i++) farDrop.add(t + i); };
  const bounds = city.bounds;
  const sceneZero = grid.manifest.vertical.sceneZeroNavd88M;
  const sidepaths = westsidePaths(city);
  // Attach separately mapped sidewalks to the decks draw() will draw (sidewalk-decks.ts).
  let sidewalks: ReturnType<typeof attachSidewalks> =
    { byRoad: new Map(), attached: new Set(), notMerged: [], remainders: [], fullWidth: new Map() };
  // Sidewalk bridges beside Connector ribbon decks: bands of those decks (ribbon-sidewalks.ts).
  let ribbonWalks: ReturnType<typeof ribbonSidewalks> = { byRibbon: new Map(), absorbed: new Set() };
  // Decks fused with their neighbours (freedom-parkway.ts): collect the actual tread
  // triangles and defer their edge faces until every one has drawn its pavement.
  const forkTreads: { owner: TransportRun; ring: [P2, P2, P2] }[] = [];
  const forkFaces: { owner: TransportRun; quad: [number[], number[], number[], number[]]; wall: boolean; nearOnly: boolean }[] = [];
  const freightTreads: FreightTreadPoint[][] = [];
  const footbridgeYields: GroundYield[] = [];
  const deckYields: GroundYield[] = [];
  const ballastRuns: BallastQuad[][] = [];
  // Carve never moves a board's edge cells, so cuttings are clipped to this inset.
  const carvable = { minX: bounds.minX + grid.manifest.stepM + .01, maxX: bounds.maxX - grid.manifest.stepM - .01,
    minZ: bounds.minZ + grid.manifest.stepM + .01, maxZ: bounds.maxZ - grid.manifest.stepM - .01 };
  const inCarvable = (q: BallastQuad) => q.every(([x, , z]) => x >= carvable.minX && x <= carvable.maxX && z >= carvable.minZ && z <= carvable.maxZ);
  // Offsets into the single rendered structural mesh, grouped by source road.
  const roadTreads = new Map<TransportRun, number[]>();
  // Audit-only intent: a folded corner can wind a slab underside upward.
  const buriedFaces = import.meta.env.DEV ? new Set<number>() : undefined;
  const seventeenth = new Builder(), bridgeRuns = new Set<TransportRun>();
  let bridgePositions: THREE.BufferAttribute;
  let structurePositions: THREE.BufferAttribute;
  const underDeck = new Map<TransportRun, THREE.BufferAttribute>();
  const positionsFor = (run: TransportRun) => bridgeRuns.has(run) ? bridgePositions : underDeck.get(run) ?? structurePositions;
  // The mapped street and its walks cross from a textured slab onto
  // structural pavement. In the slab interval there is no second deck.
  function slabTread(x: number, z: number, run: TransportRun) {
    if (!underSlab || !sharedDecks.has(run) || z > -165 || x > -480 || x < -725) return null;
    const h = slabAt(x, z);
    return h !== null && run.pts.some((p, i) => i > 0 && segDist(x, z, run.pts[i-1], p) < roadWidth(run) / 2 + .8) ? h : null;
  }
  /**
   * The height of a run's drawn tread at (x, z): the first of its triangles, in build order, that
   * contains the point. Traffic samples this every frame (a Connector car takes three to six
   * samples), and a motorway run holds thousands of tread triangles, so the triangles are
   * bucketed by 8 m cell, each bucket keeping build order. A bucket holds every triangle whose
   * accepted region (triangleHeight's tolerance included) can reach the cell, so the first hit is
   * the same triangle the full scan finds. The index rebuilds if the tread list or its vertex
   * buffer changes.
   */
  function deckAt(x: number, z: number, run: TransportRun) {
    const halfWidth = junctionWidths.get(run);
    if (halfWidth !== undefined && !run.pts.some((p, i) =>
      i > 0 && segDist(x, z, run.pts[i - 1], p) <= halfWidth + .1)) return null;
    const quads = roadTreads.get(run);
    if (!quads) return null;
    const p = positionsFor(run);
    const bucket = treadIndex(run, quads, p).get(cellKey(Math.floor(x / TREAD_CELL_M), Math.floor(z / TREAD_CELL_M)));
    if (bucket) for (const i of bucket) {
      const h = triangleHeight(p, i, x, z);
      if (h !== null) return h;
    }
    return slabTread(x, z, run);
  }
  /** deckAt without the index: the full scan in build order (tests compare the two). */
  function deckAtScan(x: number, z: number, run: TransportRun) {
    const halfWidth = junctionWidths.get(run);
    if (halfWidth !== undefined && !run.pts.some((p, i) =>
      i > 0 && segDist(x, z, run.pts[i - 1], p) <= halfWidth + .1)) return null;
    const quads = roadTreads.get(run);
    if (quads) for (const i of quads) {
      const h = triangleHeight(positionsFor(run), i, x, z);
      if (h !== null) return h;
    }
    return slabTread(x, z, run);
  }
  const treadIndexes = new Map<TransportRun, { quads: number[]; length: number; p: THREE.BufferAttribute; version: number; cells: Map<number, number[]> }>();
  function treadIndex(run: TransportRun, quads: number[], p: THREE.BufferAttribute) {
    const known = treadIndexes.get(run);
    if (known && known.quads === quads && known.length === quads.length && known.p === p && known.version === p.version) return known.cells;
    const cells = new Map<number, number[]>();
    for (const i of quads) {
      const [minX, maxX, minZ, maxZ] = acceptedBox(p, i);
      for (let cx = Math.floor(minX / TREAD_CELL_M); cx <= Math.floor(maxX / TREAD_CELL_M); cx++)
        for (let cz = Math.floor(minZ / TREAD_CELL_M); cz <= Math.floor(maxZ / TREAD_CELL_M); cz++) {
          const k = cellKey(cx, cz), list = cells.get(k);
          if (list) list.push(i); else cells.set(k, [i]);
        }
    }
    treadIndexes.set(run, { quads, length: quads.length, p, version: p.version, cells });
    return cells;
  }
  // A 3.2 m locomotive, the 2.2 × 2.6 m column on its diagonal and a small margin.
  const pierClearanceM = 3.8;
  const freightSegments = new PlacementIndex<[P2, P2]>();
  for (const run of data.rail) {
    if (run.cls !== 'standard_gauge') continue;
    for (let i = 1; i < run.pts.length; i++) {
      const segment: [P2, P2] = [run.pts[i - 1], run.pts[i]];
      freightSegments.add(segment, segment, pierClearanceM);
    }
  }
  const clearOfFreight = (x: number, z: number) =>
    freightSegments.at(x, z).every(([a, b]) => segDist(x, z, a, b) >= pierClearanceM);

  // West to east: intact rail approaches beyond Piedmont, between Jesse Hill and
  // the freeway, and east of the freeway. Bare earth inside the highway and the
  // Georgia State structures is several metres below the railway. The grade between
  // these bank proxies is schematic. Adjacent freight tracks share the embankment.
  const banks = [[444.07, 321.30], [647.51, 473.99], [866.02, 541.33]].map(([x, z]) =>
    ({ x, z, h: grid.sample(x, z) }));
  const gradeAvailable = data.rail.some(r => r.freightS) && banks.every(bank => bank.h !== null);
  function freightGrade(x: number, z: number, base: number) {
    if (!gradeAvailable || x <= banks[0].x || x >= banks[2].x) return base;
    const i = x < banks[1].x ? 0 : 1;
    const a = banks[i], b = banks[i + 1];
    const fraction = (x - a.x) / (b.x - a.x);
    // The other freight and passenger corridors retain their own structural profiles.
    if (Math.abs(z - (a.z + fraction * (b.z - a.z))) > 42) return base;
    const grade = a.h! + fraction * (b.h! - a.h!) - grid.manifest.vertical.sceneZeroNavd88M;
    const blend = Math.min(1, (x - banks[0].x) / 15, (banks[2].x - x) / 15);
    return base + blend * Math.max(0, grade - base);
  }

  // Nearby mapped surface routes constrain the inferred underside of an
  // unsurveyed deck. Parallel ways and continuations at its abutments do not.
  /** `bed`: a covered run's illustrative bed, which a deck over it clears (not the ground above it). */
  type Crossing = { a: P2; b: P2; radius: number; clearance: number; bed?: (x: number, z: number) => number; rail?: boolean };
  const crossings = new PlacementIndex<Crossing>();
  function indexCrossing(pts: P2[], radius: number, clearance: number, bed?: (x: number, z: number) => number, rail?: boolean) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      crossings.add({ a, b, radius, clearance, bed, rail }, [a, b], radius);
    }
  }
  const surfaceJunctions = new Set<string>();
  let indexed = 0;
  for (const road of city.roads) {
    if (++indexed % 32 === 0) yield 'transport index';
    if (road.bridge || road.tunnel || road.pts.length < 2) continue;
    surfaceJunctions.add(road.pts[0].join(','));
    surfaceJunctions.add(road.pts.at(-1)!.join(','));
    indexCrossing(road.pts, roadWidth(road) / 2,
      ['path','footway','steps','pedestrian','cycleway'].includes(road.cls) ? 2.5 : 5);
  }
  // A covered run lies under its lid: a deck over it clears its bed, not the ground over it.
  for (const rail of data.rail) if (rail.kind === 'ground') indexCrossing(rail.pts, 2.1, 7, rail.bedAt, true);

  yield 'transport index';
  // Connector ribbons drawn as decks on this board, as station intervals (for shared edges).
  const deckIntervals = new Map<Ribbon, [number, number][]>(), deckRuns = new Map<Ribbon, TransportRun[]>();
  for (const run of data.roads) {
    if (run.kind !== 'bridge' || run.cls !== 'motorway' || run.pts.length < 2) continue;
    const r = matchRibbon(run.pts[0], run.pts[1], run.sub === 'link');
    if (!r) continue;
    deckRuns.set(r, [...(deckRuns.get(r) ?? []), run]);
    const a = alongOn(r, run.pts[0]).s, b = alongOn(r, run.pts.at(-1)!).s;
    deckIntervals.set(r, [...(deckIntervals.get(r) ?? []), [Math.min(a, b), Math.max(a, b)]]);
  }
  const forks = deckForks(deckRuns, taperedJoints);
  const touches = slabContact();
  /** A profiled deck's surveyed height (NAVD88) at a plan point near it, or null. */
  const levelOf = (run: TransportRun, x: number, z: number) => nearestLevel(run, x, z)?.y ?? null;
  /** The drawn height (NAVD88) at the nearest point of a profiled run (within 30 m), with that
   * distance: its profile, or its fused surface, blended toward the board on an approach exactly
   * as draw() does (max(bare, bare + w·(y − bare))). */
  const nearestLevel = (run: TransportRun, x: number, z: number): { y: number; d: number } | null => {
    const profile = run.deckNavd88M;
    if (!profile) return null;
    let best = Infinity, y = 0, w = 1;
    for (let i = 1; i < run.pts.length; i++) {
      const [ax, az] = run.pts[i - 1], dx = run.pts[i][0] - ax, dz = run.pts[i][1] - az;
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(ax + dx * f - x, az + dz * f - z);
      if (d >= best) continue;
      best = d; y = profile[i - 1] + (profile[i] - profile[i - 1]) * f;
      if (run.deckWeight) w = run.deckWeight[i - 1] + (run.deckWeight[i] - run.deckWeight[i - 1]) * f;
    }
    if (best >= 30) return null;
    const surface = (run.deckSurface ?? forks.get(run)?.surface)?.(x, z);
    if (surface != null) y = surface;
    if (run.deckWeight) {
      const bare = terrainGround(x, z, run);
      if (bare !== null) y = Math.max(bare + sceneZero, bare + sceneZero + w * (y - bare - sceneZero));
    }
    return { y, d: best };
  };
  /** Whether the lanes of ribbon r at (x, z) are at the given level (NAVD88), within 0.3 m: its
   * deck there if it is decked, else the terrain. Unknown levels count as the same level. */
  const sameLevel = (r: Ribbon, x: number, z: number, level: number | null) => {
    if (level === null) return true;
    const p: P2 = [x, z];
    // The ribbon's deck run nearest the point (runs split a ribbon at stations).
    const nearest = () => (deckRuns.get(r) ?? []).map(q => nearestLevel(q, x, z)).filter(v => v !== null)
      .sort((a, b) => a!.d - b!.d)[0]?.y ?? null;
    const other = decked(r, p) ? nearest()
      : (terrainGround(x, z) ?? null) === null ? null : terrainGround(x, z)! + sceneZero;
    return other === null || Math.abs(other - level) < 0.3;
  };
  const decked = (r: Ribbon, p: P2) => {
    const s = alongOn(r, p).s;
    return (deckIntervals.get(r) ?? []).some(([a, b]) => s >= a - 1 && s <= b + 1);
  };
  function deckJoins(p: P2, owner: TransportRun, run: TransportRun) {
    if (run.kind !== 'bridge' || run.deckNavd88M) return false;
    const key = p.join(',');
    return data!.roads.some(other => other !== owner && other.kind === 'bridge' && !other.deckNavd88M &&
      !sharedDecks.has(other) && other.pts.some(q => q.join(',') === key));
  }
  // Street decks merging into one (road kit, Sam's F2): two street decks ending at one node from
  // the same side (a Y, under MERGE_ANGLE apart) are one structure there, as Andrew Young's ramp
  // joining its overpass. Each opens its parapet where it lies inside the other; the narrower drops
  // its lines inside the wider and sits MERGE_UNDER_M under it, so the overlap never z-fights.
  // Dev A/B (?nomerge, ?nobank): attribute lint counts to the street-merge and bank rules.
  const devOff = (k: string) => import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has(k);
  const forkApproach = data.roads.find(r => r.fused && r.pts.length > 1 && freedomFork(r.pts.at(-1)!));
  const forkLine = forkApproach ? new Line(forkApproach.pts) : undefined;
  const forkTangent = forkLine?.at(forkLine.length);
  const mergeReach = (m: MergeMate) => freedomFork(m.node) ? FREEDOM_MERGE_M : MERGE_REACH_M;
  const mergeMates = devOff('nomerge') ? new Map<TransportRun, MergeMate[]>() : streetMerges(data.roads);
  const mitres = devOff('nomitre') ? new Map<TransportRun, [P2 | null, P2 | null]>() : deckMitres(data.roads);
  // Ramp decks that meet a surveyed street deck (road kit, Fulton's ramp mouths): they pass just
  // under it, with no parapet or lines across it. Dev A/B: ?nomouth.
  const mouths = devOff('nomouth') ? new Map<TransportRun, MouthCut[]>() : rampMouthCuts(city);
  /** A drawn piece of a run keeps the run's mitre only at the ends it shares with it. */
  const sameEnds = (piece: TransportRun, run: TransportRun): [P2 | null, P2 | null] | undefined => {
    const m = mitres.get(run);
    if (!m) return undefined;
    const eq = (a: P2, b: P2) => a[0] === b[0] && a[1] === b[1];
    return [eq(piece.pts[0], run.pts[0]) ? m[0] : null, eq(piece.pts[piece.pts.length - 1], run.pts[run.pts.length - 1]) ? m[1] : null];
  };
  /** Whether (x, z) lies on a merge mate of this deck, at least `margin` inside its edge (only a wider
   * mate, with `minorOnly`: the narrower deck's lines give way, the wider's run through). */
  const onMate = (run: TransportRun, x: number, z: number, margin: number, minorOnly = false) =>
    (mergeMates.get(run) ?? []).some(m => (!minorOnly || m.minor) && Math.hypot(x - m.node[0], z - m.node[1]) < mergeReach(m) && m.run.pts.some((b, i) => i > 0 && segDist(x, z, m.run.pts[i - 1], b) < m.half - margin));
  /** The narrower deck of a merge sits under the wider near their node, fading out beyond. */
  const mateLift = (run: TransportRun, x: number, z: number) => {
    let w = 0;
    for (const m of mergeMates.get(run) ?? []) if (m.minor) w = Math.max(w, Math.min(1, Math.max(0, (mergeReach(m) + 5 - Math.hypot(x - m.node[0], z - m.node[1])) / 5)));
    return -MERGE_UNDER_M * w;
  };
  // For each ribbon, the siblings that share one of its edges in a merge or diverge zone (their rows
  // carry joined, 'none' or 'dash', with this ribbon): its own rows often carry no flag on that edge.
  const joiners = new Map<Ribbon, Ribbon[]>();
  for (const r of ribbons) for (const q of r.rows) for (const w of [q.joined?.inner ? q.joined.innerWith : undefined, q.joined?.outer ? q.joined.outerWith : undefined])
    if (w && !(joiners.get(w) ?? []).includes(r)) joiners.set(w, [...joiners.get(w) ?? [], r]);
  /** Whether (x, z), just beyond this ribbon's edge, lies on a sibling still sharing that edge. */
  const onJoiner = (r: Ribbon, x: number, z: number, level?: number) => (joiners.get(r) ?? []).some(m => {
    const near = alongOn(m, [x, z]), row = sectionAt(m, near.s);
    const half = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) / 2;
    if (near.distance > half + 1) return false;
    if (!(['inner', 'outer'] as const).some(e => !!joinedAt(m, near.s, e) && joinedWith(m, near.s, e) === r)) return false;
    // A sibling ZONE_SEPARATION_M or more away in height is a grade separation: the owner keeps its
    // wall, as the branch side does (zoneApart).
    if (level === undefined) return true;
    const theirs = (deckRuns.get(m) ?? []).map(q => drawnLevel(q, x, z)).filter(v => v !== null).sort((p, q) => p!.d - q!.d)[0];
    return !theirs || Math.abs(theirs.y - level) < ZONE_SEPARATION_M;
  });
  /** Lifts at a profiled deck's two ends that close a lip with a profiled deck sharing that end node
   * (Sam's S3): each blends its last JOINT_BLEND_M halfway to the other's level. */
  const jointLifts = new Map<TransportRun, number[]>();
  function jointLiftOf(run: TransportRun, owner: TransportRun = run) {
    let out = jointLifts.get(run);
    if (out) return out;
    out = [0, 0];
    const ends = [run.pts[0], run.pts[run.pts.length - 1]];
    ends.forEach((p, k) => {
      const mine = levelOf(run, p[0], p[1]);
      if (mine === null) return;
      for (const o of data!.roads) {
        if (o === owner || o === run || o.kind !== 'bridge' || !o.deckNavd88M) continue;
        if (![o.pts[0], o.pts.at(-1)!].some(q => q[0] === p[0] && q[1] === p[1])) continue;
        const theirs = levelOf(o, p[0], p[1]);
        if (theirs === null) continue;
        const d = theirs - mine;
        if (Math.abs(d) > 0.02 && Math.abs(d) < 1.5) { out![k] = d / 2; break; }
      }
    });
    jointLifts.set(run, out);
    return out;
  }
  /** A profiled deck's drawn level (NAVD88, before the tread lift) near (x, z): its level there plus
   * its joint blends, as draw() draws it. Zone following aims at this, not the bare survey. */
  function drawnLevel(run: TransportRun, x: number, z: number) {
    const v = nearestLevel(run, x, z);
    if (!v) return null;
    const lift = jointLiftOf(run);
    if (!lift[0] && !lift[1]) return v;
    let s = 0, best = Infinity, at = 0, total = 0;
    for (let i = 1; i < run.pts.length; i++) {
      const [ax, az] = run.pts[i - 1], dx = run.pts[i][0] - ax, dz = run.pts[i][1] - az, l = Math.hypot(dx, dz);
      const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l || 1)));
      const d = Math.hypot(ax + dx * f - x, az + dz * f - z);
      if (d < best) { best = d; at = s + f * l; }
      s += l; total = s;
    }
    return { y: v.y + lift[0] * Math.max(0, 1 - at / JOINT_BLEND_M) + lift[1] * Math.max(0, 1 - (total - at) / JOINT_BLEND_M), d: v.d };
  }
  function medianProfile(r: Ribbon, p: P2) {
    let nearest: ReturnType<typeof drawnLevel> = null;
    for (const run of deckRuns.get(r) ?? []) {
      const level = drawnLevel(run, ...p);
      if (level && (!nearest || nearest.d > level.d)) nearest = level;
    }
    return nearest ? nearest.y - sceneZero + DECK_LIFT : null;
  }
  const medianDeckAt: MedianDeckAt = (r, p) =>
    deckRuns.has(r) && decked(r, p) ? medianProfile(r, p) : null;
  const ownerCells = new Map<TransportRun, { n: number; cells: Map<number, number[]> }>();
  /** The drawn tread level (NAVD88, before the lift) of any of ribbon r's decks at (x, z), from
   * the treads drawn so far (owners draw first), else its drawn level. */
  function ownerTread(r: Ribbon, x: number, z: number) {
    for (const q of deckRuns.get(r) ?? []) {
      const quads = roadTreads.get(q);
      if (!quads) continue;
      // The owner's treads by TREAD_CELL_M cell, built once it is drawn (owners draw first; a list
      // that grew since is indexed again): zone following asks this at every station.
      let known = ownerCells.get(q);
      if (!known || known.n !== quads.length) {
        const cells = new Map<number, number[]>();
        for (const i of quads) {
          const [minX, maxX, minZ, maxZ] = acceptedBox(builtPositions, i);
          for (let cx = Math.floor(minX / TREAD_CELL_M); cx <= Math.floor(maxX / TREAD_CELL_M); cx++)
            for (let cz = Math.floor(minZ / TREAD_CELL_M); cz <= Math.floor(maxZ / TREAD_CELL_M); cz++) {
              const k = cellKey(cx, cz), list = cells.get(k);
              if (list) list.push(i); else cells.set(k, [i]);
            }
        }
        ownerCells.set(q, known = { n: quads.length, cells });
      }
      // In build order within the cell, as the scan took them.
      for (const i of known.cells.get(cellKey(Math.floor(x / TREAD_CELL_M), Math.floor(z / TREAD_CELL_M))) ?? []) {
        const h = triangleHeight(builtPositions, i, x, z);
        if (h !== null) return h - DECK_LIFT + sceneZero;
      }
    }
    return (deckRuns.get(r) ?? []).map(q => drawnLevel(q, x, z)).filter(v => v !== null).sort((p, q) => p!.d - q!.d)[0]?.y ?? null;
  }
  /** A zone within ZONE_FADE_M of node p on a neighbouring branch piece ending (or starting) there:
   * the offset at that zone's end and the distance already faded, so the next piece carries on. */
  function zoneAtNode(p: P2, self: Ribbon): { dy: number; done: number } | null {
    for (const u of ribbons) {
      if (u === self || u.kind !== 'bridge' || u.rows.length < 2) continue;
      const a = u.line.pts[0], b = u.line.pts[u.line.pts.length - 1];
      const atEnd = Math.hypot(b[0] - p[0], b[1] - p[1]) < 0.5, atStart = !atEnd && Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.5;
      if (!atEnd && !atStart) continue;
      for (const edge of ['inner', 'outer'] as const) {
        const z = u.rows.filter(q => q.joined?.[edge] === 'none').map(q => q.s);
        if (!z.length) continue;
        const se = atEnd ? Math.max(...z) : Math.min(...z), done = atEnd ? u.line.length - se : se;
        if (done >= ZONE_FADE_M || chainClimbs(u, edge)) continue;
        const sib = joinedWith(u, se, edge), run = deckRuns.get(u)?.[0];
        if (!sib || !run) continue;
        const pe = u.line.at(se), lv = ownerTread(sib, pe.x, pe.z), mine = levelOf(run, pe.x, pe.z);
        if (lv === null || mine === null) continue;
        const dy = lv - ZONE_UNDER_M - mine;
        if (Math.abs(dy) <= ZONE_FOLLOW_MAX_M) return { dy, done };
      }
    }
    return null;
  }
  /** Whether a branch ribbon's zone on this edge climbs away from its owner by more than
   * ZONE_FOLLOW_MAX_M anywhere (A5's ramp rises 1.2 m over its 40 m zone). */
  const climbsMemo = new Map<string, boolean>();
  function climbs(r: Ribbon, edge: 'inner' | 'outer') {
    const key = r.key + edge;
    let v = climbsMemo.get(key);
    if (v !== undefined) return v;
    v = false;
    const run = deckRuns.get(r)?.[0];
    if (run?.deckNavd88M) for (const q of r.rows) {
      const sib = q.joined?.[edge] === 'none' ? q.joined[edge === 'inner' ? 'innerWith' : 'outerWith'] : undefined;
      if (!sib) continue;
      const c: P2 = [(q.inner[0] + q.outer[0]) / 2, (q.inner[1] + q.outer[1]) / 2];
      const lv = decked(sib, c) ? ownerTread(sib, c[0], c[1]) : null, mine = levelOf(run, c[0], c[1]);
      if (lv !== null && mine !== null && Math.abs(lv - ZONE_UNDER_M - mine) > ZONE_FOLLOW_MAX_M) { v = true; break; }
    }
    climbsMemo.set(key, v);
    return v;
  }
  /** A zone runs across branch pieces joined end to end (their owners may be different pieces of one
   * mainline): it is followed or not as
   * a whole, or the pieces would disagree at their joint (a seam across the deck at A5). */
  function chainClimbs(r: Ribbon, edge: 'inner' | 'outer') {
    const owners = (x: Ribbon) => new Set(x.rows.map(q => q.joined?.[edge] === 'none' ? q.joined[edge === 'inner' ? 'innerWith' : 'outerWith'] : undefined).filter(Boolean));
    const mine = owners(r);
    if (!mine.size) return false;
    const seen = new Set<Ribbon>([r]), queue = [r];
    while (queue.length) {
      const x = queue.shift()!;
      if (climbs(x, edge)) return true;
      const ends = [x.line.pts[0], x.line.pts[x.line.pts.length - 1]];
      for (const y of ribbons) {
        if (seen.has(y) || y.kind !== 'bridge' || y.link !== r.link) continue;
        const yEnds = [y.line.pts[0], y.line.pts[y.line.pts.length - 1]];
        if (!ends.some(a => yEnds.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5))) continue;
        if (!owners(y).size) continue;
        seen.add(y); queue.push(y);
      }
    }
    return false;
  }
  /** Branch ribbons whose zone climbs away (no zone following); the gore wedge uses their own level. */
  const climbingRibbons = new Set<Ribbon>();
  // Rail viaducts (Sam, 2026-11-29): the tracks on one structure ride one surface (scene y) and
  // share one deck, drawn after the tracks; a lone track keeps its own deck.
  const railDecks: { st: RailStructure<TransportRun>; deck: RailDeck; surface: (x: number, z: number) => number }[] = [];
  for (const st of railStructures(data.rail)) {
    // Levels read off the board's own ground, as the approach fills were (city.ts).
    const deck = railDeck(st, data.rail, (x, z) => { const y = grid.sample(x, z); return y !== null && Number.isFinite(y) ? y - sceneZero : null; });
    // The freight corridor's schematic bank grade (freightGrade) lifts every freight track: the
    // deck carries the same lift, so it stays under its tracks.
    if (deck) railDecks.push({ st, deck, surface: (x, z) => freightGrade(x, z, deck.surface(x, z)) });
  }
  const railDeckOf = new Map(railDecks.flatMap(d => d.st.runs.map(r => [r, d.surface] as const)));
  const railTrackIndex = new Map(railDecks.flatMap(d => d.st.runs.map((r, k) => [r, k] as const)));
  /** The structures drawn so far, read as a position attribute (tread triangles of decks already drawn). */
  const builtPositions = { getX: (i: number) => structures.pos[3 * i], getY: (i: number) => structures.pos[3 * i + 1], getZ: (i: number) => structures.pos[3 * i + 2] } as unknown as THREE.BufferAttribute;
  // Covered runs reach past their mouths over the open tracks' last metres: those stay undrawn.
  const MOUTH_WIDEN_M = 0.45, MOUTH_WIDEN_LEN_M = 40;
  const trims = data.rail.flatMap(r => r.trimOthers ?? []);
  const mouthRuns = data.rail.filter(r => !r.trimOthers && r.pts.length > 1 && [r.pts[0], r.pts[r.pts.length - 1]]
    .some(p => trims.some(t => Math.hypot(t.at[0] - p[0], t.at[1] - p[1]) < 0.05)));
  function* draw(run: TransportRun, use: 'road' | 'freight' | 'tram', owner = run) {
    const boundary = gulch?.cuts.get(owner);
    if (run.pts.length < 2) return;
    // Only this matched freight strip shares the illustrative bed. Roads retain terrain support.
    const bed = run.bedAt;
    const groundAt: GroundAt = bed ? (x,z) => bed(x,z) : cut && run === cut.freight ? () => cut.treadY - .13 : (x,z) => terrainGround(x,z,run);
    const line = new Line(run.pts);
    if (!line.length) return;
    // A covered run draws only into its portals' recesses, each end to its own depth.
    const drawEnds = run.drawEnds === undefined ? undefined : typeof run.drawEnds === 'number' ? [run.drawEnds, run.drawEnds] as const : run.drawEnds;
    const trimAt = (p: P2) => run.trimOthers ? 0 : trims.find(t => Math.hypot(t.at[0] - p[0], t.at[1] - p[1]) < 0.05)?.m ?? 0;
    const trimEnds = [trimAt(run.pts[0]), trimAt(run.pts[run.pts.length - 1])] as const;
    const near = (p: P2 | undefined, q: P2) => !!p && Math.hypot(p[0] - q[0], p[1] - q[1]) < .05;
    // State Farm Drive joins the smoothed arena street here. Its original
    // parapets would otherwise stick through the new surface on both sides.
    const stateFarm = run.cls === 'tertiary' && slabApplies(grid.manifest)
      ? run.pts.find(p => near(p, [-530.55, -232.83])) : undefined;
    const levelArm = run.kind === 'bridge' && near(run.pts.at(-2), LEVEL_ARM.from) && near(run.pts.at(-1), LEVEL_ARM.node);
    // Open tracks that leave a mouth overlap at its switch, and at a crossover between mouths, on one
    // floor: each stands 15 mm over the last (the shared-deck rule below), or their sleepers flicker.
    const stackLift = Math.max(0, mouthRuns.indexOf(run)) * 0.015;
    // ...and widen by up to MOUTH_WIDEN_M a side at the mouth, fading over MOUTH_WIDEN_LEN_M: tracks
    // leaving one portal 4.9 m apart and converging left green ground in a wedge between their 4.2 m
    // strips (south portal, 2026-11-30).
    const mouthEnds = mouthRuns.includes(run) ? [0, 1].filter(e => trimAt(e ? run.pts[run.pts.length - 1] : run.pts[0])) : [];
    const mouthWiden = (s: number) => {
      // A recess track draws only its lead and recess: as wide as the open tracks at the mouth.
      if (use === 'freight' && run.trimOthers) return 1 + MOUTH_WIDEN_M / 2.1;
      let k = 0;
      for (const e of mouthEnds) k = Math.max(k, 1 - (e ? line.length - s : s) / MOUTH_WIDEN_LEN_M);
      return 1 + Math.max(0, k) * MOUTH_WIDEN_M / 2.1;
    };
    const bridge = run.kind === 'bridge', fused = bridge && !!run.fused;
    const mitre = bridge ? sameEnds(run, owner) : undefined;
    const shared = bridge && use === 'freight' ? railDeckOf.get(run) : undefined;
    // Tracks on one deck each stand 12 mm above the last, so strips overlapping at a switch never
    // share a depth (sleepers against ballast flickered).
    const sharedLift = shared ? (railTrackIndex.get(run) ?? 0) * 0.012 : 0;
    const onEdge = ([x, z]: P2) => x === bounds.minX || x === bounds.maxX || z === bounds.minZ || z === bounds.maxZ;
    const start = run.pts[0], end = run.pts[run.pts.length - 1];
    // An unsurveyed deck that meets another unsurveyed deck has no support there and
    // no meaningful bare earth (often the floor of the cut). Carry its other end's
    // height to the joint, as at a board edge, unless both ends are such joints.
    // Both branches meet the fork on the approach deck's transverse row.
    const fork = bridge && run.fused && forkTangent && freedomFork(start) ? forkTangent : undefined;
    const joinStart = deckJoins(start, owner, run), joinEnd = deckJoins(end, owner, run);
    const startCut = onEdge(start) || (joinStart && !joinEnd && !onEdge(end));
    const endCut = onEdge(end) || (joinEnd && !joinStart && !onEdge(start));
    function support(p:P2) {
      if (use!=='road') return null;
      for(const parent of junctionNodes.get(p.join(',')) ?? []) {
        for(const i of roadTreads.get(parent) ?? []) {
          const y=triangleHeight(sharedPositions,i,...p);
          if(y!==null) return y-.12;
        }
      }
      return null;
    }
    const firstSupport=support(start),lastSupport=support(end);
    const elevation=(p:P2,height:number|null) => height===null ? grid.sample(...p) : height+grid.manifest.vertical.sceneZeroNavd88M;
    // A joint whose own far end is a board edge has nothing to carry: the cut floor under
    // it is not the deck. Take the joining deck's height from its own far end instead
    // (Andrew Young International Blvd over the Connector, release 18's ellis-high).
    const across = (p: P2) => {
      if (!deckJoins(p, owner, run) || !onEdge(p === start ? end : start)) return null;
      const key = p.join(',');
      for (const other of data!.roads) {
        if (other === owner || other.kind !== 'bridge' || other.deckNavd88M || sharedDecks.has(other)) continue;
        const at = other.pts.findIndex(q => q.join(',') === key);
        if (at < 0 || (at !== 0 && at !== other.pts.length - 1)) continue;
        const far = at === 0 ? other.pts.at(-1)! : other.pts[0];
        if (onEdge(far)) continue;
        const y = elevation(far, support(far));
        if (import.meta.env.DEV && y !== null) acrossJoints.push({ board: String((city as { name?: string }).name), at: p, before: elevation(p, support(p)), after: y });
        return y;
      }
      return null;
    };
    const acrossStart = bridge && !startCut ? across(start) : null, acrossEnd = bridge && !endCut ? across(end) : null;
    const startHeight = bridge && !startCut ? acrossStart ?? elevation(start,firstSupport) : null;
    // The short Midtown South building-to-sidewalk span crosses a DEM crease.
    const southFootbridge = bridge && use === 'road' && run.cls === 'footway' && !run.deckNavd88M &&
      [start, end].some(([x, z]) => Math.hypot(x - 371.18, z + 1870.12) < .05) &&
      [start, end].some(([x, z]) => Math.hypot(x - 360.93, z + 1870.15) < .05);
    const endHeight = bridge && !endCut ? acrossEnd ?? elevation(end,lastSupport) : null;
    const profile = run.deckNavd88M;
    if (bridge && !profile && ((startCut && endCut) || (!startCut && startHeight === null) || (!endCut && endHeight === null))) return;
    // A level node (LEVEL_NODES): every unsurveyed deck meeting there takes the highest bank any starts from.
    const levelAt = (p: P2) => {
      if (!bridge || profile || !LEVEL_NODES.some(n => Math.hypot(p[0] - n[0], p[1] - n[1]) < .05)) return null;
      const banks = data!.roads.flatMap(o => o.kind !== 'bridge' || o.deckNavd88M ? [] : [o.pts[0], o.pts.at(-1)!].some(q => q.join(',') === p.join(','))
        ? [grid.sample(...o.pts[0]), grid.sample(...o.pts.at(-1)!)] : []).filter(v => v !== null);
      return banks.length ? Math.max(...banks) : null;
    };
    // A board cut can pass through mid-air. Carry the in-board support to that edge.
    const h0 = levelAt(start) ?? startHeight ?? endHeight, h1 = levelAt(end) ?? endHeight ?? startHeight;
    const sidepath = sidepaths.has(run);
    const ribbon = use === 'road' && run.cls === 'motorway'
      ? matchRibbon(run.pts[0],run.pts[1],run.sub==='link') : undefined;
    const shoulders = forks.get(owner);
    const deckSurface = run.deckSurface ?? shoulders?.surface;
    const travelWidth = ribbon ? ribbon.lanes*3.55 : 0;
    const mapped = ribbon ? travelWidth + 2 * deckShoulder(ribbon) : sidepath ? pathWidth : eastTrail(city, run) ? TRAIL_DECK_WIDTH : use === 'road' ? roadWidth(run) : 4.2;
    // A ramp deck ending where OSM adds a lane (ramp-decks.ts laneGain) widens
    // across its length to the next ribbon's section at the joint, so the wider
    // deck's slab end does not stand over open air. Shoulders keep their width.
    const gain = ribbon && profile && run.widenInto ? matchRibbon(end, run.widenInto, run.sub === 'link') : undefined;
    const gainEnds = gain && ribbon !== gain ? [sectionAt(ribbon!, alongOn(ribbon!, end).s), sectionAt(gain, alongOn(gain, end).s)] : undefined;
    const width = (use === 'road' ? sidewalks.fullWidth.get(owner) : undefined) ?? run.crossSection?.width ?? mapped;
    // This road deck's sidewalk bands (sidewalk-decks.ts), by station along the owner road (a slice
    // starts part-way along it). Its edge parapet gives way where a segment lies wholly in a band, only
    // while the main deck's own bands are drawn. Never on a Connector ribbon deck.
    const attachedWalks = bridge && use === 'road' && !ribbon ? sidewalks.byRoad.get(owner) : undefined;
    const ownerStart = attachedWalks && owner !== run ? new Line(owner.pts).cum[Math.max(0, owner.pts.indexOf(run.pts[0]))] : 0;
    let mainDeck = false;
    // A ribbon deck's sidewalk bands (ribbon-sidewalks.ts), by ribbon station.
    const ribbonBands = bridge && use === 'road' && ribbon ? ribbonWalks.byRibbon.get(ribbon) : undefined;
    const ribbonStation = new Map<number, number>();
    const rs = (st: number) => { let v = ribbonStation.get(st); if (v === undefined) { const p = line.at(st); ribbonStation.set(st, v = alongOn(ribbon!, [p.x, p.z]).s); } return v; };
    const sidewalkOpen = (side: 1 | -1, s0: number, s1: number) =>
      mainDeck && (!!attachedWalks?.some(w => w.side === side && inBand(w, ownerStart + s0) && inBand(w, ownerStart + s1)) ||
        !!ribbonBands?.some(w => w.side === side && w.at(rs(s0)) !== null && w.at(rs(s1)) !== null));
    // An approach carries the inventory deck width at the abutment and blends
    // to the mapped street width where its profile weight reaches bare earth.
    function taper(s: number) {
      const weights = run.deckWeight;
      if (!weights || !run.crossSection) return mouthWiden(s);
      const vertex = line.vertexAt(s), index = Math.min(Math.floor(vertex), weights.length - 2);
      const weight = weights[index] + (weights[index+1]-weights[index])*(vertex-index);
      return (mapped + weight * (width - mapped)) / width;
    }
    // Keep original corners as well as intermediate terrain samples. A structural
    // tread follows a single chord between its two DEM endpoint proxies.
    // A through bed under a slab has a straight grade between its two
    // eased ends. Keep the source bends and omit redundant 2 m rows.
    const hall = use === 'freight' && !!bed && !drawEnds;
    const stations = [0];
    for (let i = 1; i < line.cum.length; i++) {
      if (!bridge || !profile || run.deckWeight) {
        for (let s = line.cum[i - 1] + 2; s < line.cum[i]; s += 2)
          if (!hall || s <= 12 || s >= line.length - 12) stations.push(s);
      }
      if (line.cum[i] > line.cum[i - 1]) stations.push(line.cum[i]);
    }

    // A covered run's track ends exactly at the back of each recess, however shallow (Codex: a 1 m
    // recess between stations 0 and 2 m drew nothing).
    if (drawEnds) {
      for (const s of [drawEnds[0], line.length - drawEnds[1]]) if (s > 0 && s < line.length) stations.push(s);
      stations.sort((a, b) => a - b);
    }
    if (trimEnds[0] || trimEnds[1]) {
      for (const s of [trimEnds[0], line.length - trimEnds[1]]) if (s > 0 && s < line.length) stations.push(s);
      stations.sort((a, b) => a - b);
    }
    const seam = Math.min(width, line.length / 2);
    if (bridge) {
      stations.push(seam, line.length - seam);
      stations.sort((a, b) => a - b);
    }
    // No row may stand past a skewed end (LEVEL_ARM).
    if (levelArm) {
      const last = line.length - LEVEL_ARM.back - LEVEL_ARM.skew * width / 2 - .3;
      stations.splice(0, stations.length, ...stations.filter(s => s <= last || s === line.length));
    }
    // Stations only the lane dashes need (a dash every 12 m, 3 m long): the tread, fascia,
    // parapets and solid lines follow the profile and the ribbon's rows, and skip them.
    const dashOnly = new Set<number>(), base = new Set(stations);
    if (ribbon) {
      // Inside a merge or diverge zone (joined or covered rows) the edges move row by row, so the
      // structure keeps every station there.
      const at0 = alongOn(ribbon, [start[0], start[1]]).s;
      const zone = (d: number) => !!(joinedAt(ribbon, at0 + d, 'inner') || joinedAt(ribbon, at0 + d, 'outer') || sectionAt(ribbon, at0 + d).covered);
      for (let s=0; s<line.length; s+=12) for (const d of [s, Math.min(s+3,line.length)]) { stations.push(d); if (!base.has(d) && !zone(d)) dashOnly.add(d); }
      for (const row of ribbon.rows) {
        const pt=ribbon.line.at(row.s);
        const at=alongOn(ribbon,[start[0],start[1]]).s;
        const s=row.s-at;
        if (s>0 && s<line.length && Math.hypot(line.at(s).x-pt.x,line.at(s).z-pt.z)<1) { stations.push(s); dashOnly.delete(s); }
      }
      stations.sort((a,b)=>a-b);
    }
    // A station exactly where a ribbon band hands its walk to a footway bridge, and at the nose a
    // shared edge ends or its lines start (TransportRun.sharedEdges, linesFrom).
    const handsTo = bridge && use === 'road' && ribbon ? ribbonWalks.byRibbon.get(ribbon)?.flatMap(w => w.handsTo) : undefined;
    const cutAt = [...handsTo ?? [], ...run.sharedEdges?.map(e => e.to) ?? [], ...run.linesFrom ? [run.linesFrom] : []];
    if (cutAt.length) {
      for (const p of cutAt) for (let i = 1; i < run.pts.length; i++) {
        const [ax, az] = run.pts[i - 1], dx = run.pts[i][0] - ax, dz = run.pts[i][1] - az, l = Math.hypot(dx, dz);
        const t = ((p[0] - ax) * dx + (p[1] - az) * dz) / (l * l || 1);
        if (t <= 0 || t >= 1 || Math.abs((p[0] - ax) * dz - (p[1] - az) * dx) / (l || 1) > 12) continue;
        stations.push(line.cum[i - 1] + t * l);
      }
      stations.sort((a, b) => a - b);
    }
    // A ramp mouth breaks the deck where its centre and edges cross the street deck, and eases
    // onto it over MOUTH_FADE_M.
    const mouth = bridge && use === 'road' ? mouths.get(owner) : undefined;
    if (mouth) {
      for (const c of mouth.flatMap(m => m.cross)) for (let i = 1; i < run.pts.length; i++) {
        const [ax, az] = run.pts[i - 1], dx = run.pts[i][0] - ax, dz = run.pts[i][1] - az, l = Math.hypot(dx, dz);
        const t = ((c[0] - ax) * dx + (c[1] - az) * dz) / (l * l || 1);
        if (t < 0 || t > 1 || Math.abs((c[0] - ax) * dz - (c[1] - az) * dx) / (l || 1) > .05) continue;
        const at = line.cum[i - 1] + t * l;
        for (const d of [-MOUTH_FADE_M, -MOUTH_FADE_M / 2, 0, MOUTH_FADE_M / 2, MOUTH_FADE_M]) if (at + d > 0 && at + d < line.length) stations.push(at + d);
      }
      stations.sort((a, b) => a - b);
    }
    if (run.rampApproach) {
      // The solved stations and the ribbon's own section rows can coincide
      // after projection. A millimetre-long sliver is a bad tread-height
      // triangle, particularly where an edge widens through the joint.
      const distinct = [0];
      for (const s of stations) if (s - distinct.at(-1)! >= .025 && s < line.length - .025) distinct.push(s);
      distinct.push(line.length);
      stations.splice(0, stations.length, ...distinct);
    }
    // A fused viaduct's measured surface is not flat between stations: it keeps every one.
    // So does any deck whose ribbon shares, covers or tapers an edge anywhere (its edges move row
    // by row), and any deck beside a Connector lane (its parapet opens and closes per segment, so a
    // longer segment would open more wall): the dash stations drop only on plain decks.
    const nearLanes = (() => {
      const reach = width / 2 + 4.5, own0 = new Set(ribbon ? [ribbon] : []);
      for (let s = 0; s <= line.length; s += 10) { const p = line.at(Math.min(s, line.length)); if (inConnectorLanes(p.x, p.z, reach, own0)) return true; }
      const p = line.at(line.length); return inConnectorLanes(p.x, p.z, reach, own0);
    })();
    const plain = !deckSurface && !nearLanes && !ribbon?.rows.some(q => q.joined || q.covered || q.added);
    const structural = dashOnly.size && plain ? stations.filter(s => !dashOnly.has(s)) : stations;
    // A deck shares an option lane with its sibling until the gore opens: the part the owner
    // covers (connector-corridor, one surface owner) is the owner's tread, so this deck's tread,
    // shoulder and lines stop at the owner's edge there.
    // An edge shared with a sibling that is itself a deck here has no shoulder: the two decks
    // meet at the lane edge instead of lying across each other by their shoulders. Beside a
    // sibling at grade the deck keeps its shoulder and parapet.
    function uncovered(row: { s: number; inner: P2; outer: P2; covered?: { inner?: number; outer?: number } }, f: number) {
      // The deck beside covers it past that deck's edge (2 cm under it, so no crack shows). Where it
      // covers all of it, a sliver stays along that edge, carrying this deck's side 0 parapet there.
      const edge = crossing(row);
      if (edge !== null) {
        const w = Math.hypot(row.outer[0]-row.inner[0], row.outer[1]-row.inner[1]) || 1, under = edge + .02 / w;
        // The side 0 edge itself (and anything beyond it) moves out to that edge; the rest stays at
        // least the sliver's width further on.
        const side0 = -(mapped - travelWidth) / 2 / travelWidth;
        f = Math.min(f, f <= side0 + 1e-9 ? under : Math.max(under, Math.min(side0, under) + COVERED_SLIVER_M / w));
      }
      for (const side of ['inner', 'outer'] as const) {
        const other = joinedAt(ribbon!, row.s, side) && joinedWith(ribbon!, row.s, side);
        if (!other || !decked(other, side === 'inner' ? row.inner : row.outer)) continue;
        f = side === 'inner' ? Math.max(f, 0) : Math.min(f, 1);
      }
      if (!row.covered) return f;
      const w = Math.hypot(row.outer[0]-row.inner[0], row.outer[1]-row.inner[1]) || 1;
      if (row.covered.inner) f = Math.max(f, row.covered.inner / w);
      if (row.covered.outer) f = Math.min(f, 1 - row.covered.outer / w);
      return f;
    }
    /** Where a row, inner edge (0) to outer (1) and on, crosses the edge of the deck covering it. */
    function crossing({ inner: [ix, iz], outer: [ox, oz] }: { inner: P2; outer: P2 }) {
      const edge = run.coveredBeyond;
      for (let i = 1; edge && i < edge.length; i++) {
        const [ax, az] = edge[i - 1], ex = edge[i][0] - ax, ez = edge[i][1] - az, dx = ox - ix, dz = oz - iz;
        const det = ex * dz - ez * dx, u = det ? ((ix - ax) * dz - (iz - az) * dx) / det : -1;
        if (u >= 0 && u <= 1) return ((ix - ax) * ez - (iz - az) * ex) / det;
      }
      return null;
    }
    // The ribbon's section at a station, once per station: every lateral offset there projects the
    // same axis point (a ribbon deck asks for several offsets per station, strip after strip).
    const rowAt = new Map<number, Section>();
    function lateral(s:number,off:number): P2 {
      const p=line.at(s);
      if (!ribbon) {
        if (levelArm && s === line.length) {
          const q = line.at(s - LEVEL_ARM.back + LEVEL_ARM.skew * off * p.nx);
          return [q.x + off * q.nx, q.z + off * q.nz];
        }
        if (fork && s === 0) return [p.x + off * fork.nx, p.z + off * fork.nz];
        // A mitred end: the section lies along the joint's bisector, as wide across the run.
        const m = s === 0 ? mitre?.[0] : s === line.length ? mitre?.[1] : null;
        if (m) { const k = off / (m[0]*p.dx + m[1]*p.dz); return [p.x + k*m[1], p.z - k*m[0]]; }
        return onSeam(s,p.x+off*p.nx,p.z+off*p.nz);
      }
      let row=rowAt.get(s);
      if (!row) rowAt.set(s, row=sectionAt(ribbon,alongOn(ribbon,[p.x,p.z]).s));
      if (!gainEnds) {
        const f = uncovered(row, .5 - (shoulders?.offset(row, off) ?? off)/travelWidth);
        // On a lane taper's widened rows the shoulders stay their own width: beyond an edge the
        // offset is metres, so the deck meets its neighbour edge to edge at the joint (Sam's S3).
        // Near an edge (its edge line) the offset is metres from the widened edge too.
        const edgeBand = EDGE_BAND_M / travelWidth;
        if (row.added && (f < edgeBand || f > 1 - edgeBand)) {
          const w = Math.hypot(row.outer[0]-row.inner[0], row.outer[1]-row.inner[1]) || 1;
          const ux = (row.outer[0]-row.inner[0])/w, uz = (row.outer[1]-row.inner[1])/w;
          const low = f < 0.5;
          // A branch taper's added side eases its shoulder from the branch's to this deck's own.
          const addedSide = row.added.inner !== undefined ? low : row.added.outer !== undefined ? !low : false;
          const past = low ? f < 0 : f > 1;
          const scale = past && addedSide && row.added.shoulder !== undefined ? row.added.shoulder / ((mapped - travelWidth) / 2) : 1;
          const beyond = (low ? f : f - 1) * travelWidth * scale, from = low ? row.inner : row.outer;
          return onSeam(s, from[0] + ux * beyond, from[1] + uz * beyond);
        }
        // Between its edges a taper row keeps its section before widening: lane lines stay on their
        // lanes, as traffic does, and the added lane's line runs just inside the old edge (a split
        // taper's rows widen from the middle and keep the old share-out).
        return onSeam(s,...stripePoint(row.lanes && !row.added?.split ? { ...row, ...row.lanes } : row,f));
      }
      const [mine, next] = gainEnds, w = s / line.length;
      const inner: P2 = [row.inner[0] + w*(next.inner[0]-mine.inner[0]), row.inner[1] + w*(next.inner[1]-mine.inner[1])];
      const outer: P2 = [row.outer[0] + w*(next.outer[0]-mine.outer[0]), row.outer[1] + w*(next.outer[1]-mine.outer[1])];
      const travel = Math.hypot(outer[0]-inner[0], outer[1]-inner[1]), shoulder = mapped - travelWidth;
      return onSeam(s,...stripePoint({ s: row.s, inner, outer }, .5 - off*(travel+shoulder)/(travelWidth+shoulder)/travel));
    }
    // A profiled deck that crosses a board seam obliquely ends on the seam itself:
    // each end corner slides along the run onto the boundary, so the neighbouring
    // board's half meets it edge to edge. Clamping a perpendicular end row left a
    // 0.6 m wedge on each side (the Baker flyovers at x = 1000).
    function onSeam(s:number,px:number,pz:number): P2 {
      if (!profile) return [px,pz];
      if (s!==0 && s!==line.length) return [px,pz];
      const e = s===0 ? start : end;
      if (!onEdge(e)) return [px,pz];
      const p=line.at(s), across = e[0]===bounds.minX || e[0]===bounds.maxX;
      const step = across ? (e[0]-px)/p.nz : (e[1]-pz)/-p.nx;
      // A longer slide would mean a near-parallel crossing.
      if (!Number.isFinite(step) || Math.abs(step) > (steepSeam(e) ? STEEP_SLIDE_M : SEAM_SLIDE_M)) return [px,pz];
      return across ? [e[0], pz-step*p.nx] : [px+step*p.nz, e[1]];
    }
    const steepEnds = !!profile && [start, end].some(e => onEdge(e) && !!steepSeam(e));
    function steepSeam(e: P2) {
      return STEEP_SEAMS.find(q => Math.hypot(q.node[0]-e[0], q.node[1]-e[1]) < .05);
    }
    /** A profiled deck corner as drawn: the station it is taken at and, near a listed steep seam,
     * the plane it lies on (rise above the end's node, with its share of the deck's own profile).
     * Corners reaching past that seam are drawn as the end's own (clamped to the edge, their
     * parapets ran across the other board's half). Within SEAM_PLANE_M of the node both halves lie
     * on one plane at the shared grade, easing back to their own surveys by twice that, so they
     * agree on the seam and no line sinks under its tread. */
    function corner(s: number, off: number): { at: number; plane: { height: number; share: number } | null } {
      // A corner short of a skewed seam that already reaches past it takes the end's own, which
      // slid along the run: clamped straight to the edge instead, it folded the parapet inwards.
      if (profile && run.slidesAtSeam) for (const [e, tip] of [[start, 0], [end, line.length]] as const) {
        if (s === tip || Math.abs(s - tip) > SEAM_SLIDE_M || !onEdge(e)) continue;
        const across = e[0]===bounds.minX || e[0]===bounds.maxX, [x, z] = lateral(s, off);
        if (across ? x < bounds.minX || x > bounds.maxX : z < bounds.minZ || z > bounds.maxZ) return { at: tip, plane: null };
      }
      if (profile) for (const [e, tip] of [[start, 0], [end, line.length]] as const) {
        if (Math.abs(s - tip) > 2 * SEAM_PLANE_M || !onEdge(e)) continue;
        const seam = steepSeam(e);
        if (!seam) continue;
        const across = e[0]===bounds.minX || e[0]===bounds.maxX;
        let [x, z] = lateral(s, off), at = s;
        if (s !== tip && (across ? x < bounds.minX || x > bounds.maxX : z < bounds.minZ || z > bounds.maxZ))
          [x, z] = lateral(at = tip, off);
        const p = line.at(tip), d = (x - e[0]) * p.dx + (z - e[1]) * p.dz;
        const t = Math.max(0, Math.min(1, 2 - Math.abs(d) / SEAM_PLANE_M));
        const node = profile[tip === 0 ? 0 : profile.length - 1];
        return { at, plane: { height: node + seam.grade * d, share: 1 - t * t * (3 - 2 * t) } };
      }
      return { at: s, plane: null };
    }
    // A road deck that lands on the board, not on another deck or the board's edge,
    // follows the board across its width over the last seam (keeping its 12 cm tread).
    // Surveyed profiles keep their own ends: they often meet other structures.
    const landsOn = bridge && use === 'road' && !profile;
    const lands = [landsOn && !startCut && firstSupport === null, landsOn && !endCut && lastSupport === null];
    // 1 at a landing end, 0 a seam away: the slab thins into the road over that seam.
    const settle = (s: number) => Math.max(
      lands[0] ? Math.max(0, 1 - s / seam) : 0, lands[1] ? Math.max(0, 1 - (line.length - s) / seam) : 0);
    const toeDistance = (s: number) => Math.min(
      (run.rampToe === 'start' || run.rampToe === 'both') && start === owner.pts[0] ? s : Infinity,
      (run.rampToe === 'end' || run.rampToe === 'both') && end === owner.pts.at(-1) ? line.length - s : Infinity);
    const toeLift = (s: number) => {
      // A measured deck eases its tread lift out evenly over a long run (1% on its own grade);
      // over 2 m the lift alone is a 6% pitch.
      if (fused) return Math.min(1, toeDistance(s) / Math.min(TOE_EASE_M, line.length));
      const f = Math.min(1, toeDistance(s) / 2);
      return f * f * (3 - 2 * f);
    };
    // An approach raised over a terrain opening (an undercroft slot) has no measured end.
    const raised = landsOn ? [terrainGround.raisedEnds?.get(start), terrainGround.raisedEnds?.get(end)].map(h => h !== undefined && Number.isFinite(h) ? h : undefined) : [];
    const inferred = new Map<number, number>();
    if (bridge && !profile) {
      // Sample the full tread width. Smooth the minimum upward along the span
      // so an intervening bank or crossing raises the approach on both sides.
      const below = new Map<Crossing, number>();
      for (const s of stations) {
        const p = line.at(s);
        for (const route of crossings.at(p.x, p.z)) {
          const {a, b} = route;
          const dx = b[0] - a[0], dz = b[1] - a[1];
          const cross = p.dx * dz - p.dz * dx;
          if (Math.abs(cross) <= .01) continue;
          const along = ((a[0]-p.x)*dz - (a[1]-p.z)*dx) / cross;
          const fraction = ((a[0]-p.x)*p.dz - (a[1]-p.z)*p.dx) / cross;
          const at = s + along;
          if (Math.abs(along) > 2 || fraction < 0 || fraction > 1 ||
              at <= route.radius || line.length-at <= route.radius) continue;
          below.set(route, at);
        }
      }
      for (const s of stations) {
        const p = line.at(s);
        let minimum = -Infinity;
        const divisions = Math.ceil(width / 1.5);
        for (let i = 0; i <= divisions; i++) {
          const [x,z] = lateral(s, width * (i / divisions - .5));
          const h = groundAt(x,z);
          if (h !== null) minimum = Math.max(minimum,h);
        }
        for (const [{radius, clearance, bed}, at] of below) {
          if (Math.abs(at - s) > radius) continue;
          // Clear the route where it crosses, not the bank under each nearby station.
          const c = line.at(at), h = bed ? bed(c.x, c.z) : groundAt(c.x, c.z);
          if (h !== null) minimum = Math.max(minimum, h + clearance + 1);
        }
        // The approach already includes the tread lift. At its edge use the
        // structural datum and carry that level across the clearance span.
        // No drawn ground under the whole width (a deck over an undercroft slot): keep the chord.
        if (!Number.isFinite(minimum)) minimum = h0! + (h1! - h0!) * (s / line.length) - sceneZero;
        const raisedEnd = s < seam ? raised[0] : line.length - s < seam ? raised[1] : undefined;
        if (raisedEnd !== undefined) minimum = (s === 0 || s === line.length)
          ? raisedEnd : Math.max(minimum, raisedEnd);
        inferred.set(s,minimum);
      }
      // Steepen the approach when a crossing is close to an abutment. The
      // propagated clearance must come back to the bank at an in-board end.
      for (const ordered of [stations, [...stations].reverse()]) {
        let last = ordered[0], height = inferred.get(last)!;
        const end = ordered.at(-1)!;
        const bank = inferred.get(end)!;
        for (const s of ordered.slice(1)) {
          if (s === last) continue;
          const slope = Math.max(.15, (height - bank) / Math.abs(end - last));
          height = Math.max(inferred.get(s)!, height - slope * Math.abs(s - last));
          inferred.set(s, height);
          last = s;
        }
      }
      // Bridge kit (road kit, bridges): an inferred deck is one smooth structure, never a copy of
      // the ground's bumps. Its profile is the upper concave hull of what it must clear (straight
      // grades, a crest or one grade, no sag), with each grade break rounded into a vertical curve.
      // Bridges over the freeways (beside or across Connector lanes), and the listed viaducts over the
      // railway (VIADUCT_BLOCK, VIADUCT_DECKS), their footways with them so they stay level with the street's
      // (without this each track raised its own tooth: MLK Jr Drive rose and fell 5 m). A street deck
      // elsewhere keeps its sidewalk decks' level beside it.
      const b = VIADUCT_BLOCK, overRail = [...below.keys()].some(route => route.rail);
      const listed = overRail ? VIADUCT_DECKS.find(([x, z, gulch]) => Math.hypot(start[0] - x, start[1] - z) < .05 &&
        (!gulch || slabApplies(grid.manifest) && Math.hypot(end[0] - gulch.end[0], end[1] - gulch.end[1]) < .05)) : undefined;
      const viaduct = !!listed || overRail && run.pts.every(([x, z]) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
      if (bridge && use === 'road' && !profile && (viaduct || run.bridgeLayer !== undefined && run.crossSection || nearLanes && !['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(run.cls)) && h0 != null && h1 != null && stations.length > 2)
        // The viaducts keep straight grades: a rounded break widens the lint's steps and open edges.
      {
        const i = run.pts.findIndex(p => PINNED_JOINTS.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .05));
        const pin = i > 0 ? line.cum[i] : undefined;
        const joint = listed?.[2]?.from;
        const garage = joint ? run.pts.findIndex(p => Math.hypot(p[0] - joint[0], p[1] - joint[1]) < .05) : -1;
        const from = garage > 0 ? line.cum[garage] : undefined;
        const spanStations = from === undefined ? stations : stations.filter(st => st >= from);
        const need = spanStations.map(st => [st, st === pin || st === from ? inferred.get(st)! :
          Math.max(inferred.get(st)!, h0 + (h1 - h0) * st / line.length - sceneZero)] as [number, number]);
        const spans = pin === undefined ? [need] : [need.filter(([st]) => st <= pin), need.filter(([st]) => st >= pin)];
        for (const span of spans) for (const [st, y] of smoothDeckProfile(span, !viaduct)) inferred.set(st, y);
      }
    }
    const roadTop: number[] = [];
    // An elevated shoulder carries a low concrete parapet except where the
    // adjacent pavement opens for a merge. Check the outside of both ends and
    // the middle against all mapped travel strips, including the managed lane.
    const ownRibbons: ReadonlySet<Ribbon> = new Set(ribbon ? [ribbon] : []);
    /** Parapet probe results on this deck, by point and level (opens). */
    const opened = new Map<string, boolean>();
    // Probes only matter beside a Connector lane: one check along the run (half the deck plus the
    // probes' 3.9 m reach) spares every per-segment probe on the many decks with none near.
    const besideLanes = nearLanes;
    // The merge and diverge zones along this deck's edges (joined rows), as ribbon stations.
    const zoneRows = (edge: 'inner' | 'outer') => ribbon ? ribbon.rows.filter(q => q.joined?.[edge]).map(q => q.s) : [];
    const zones = { inner: zoneRows('inner'), outer: zoneRows('outer') };
    /** The gore nose on an edge: the end of its zone nearest this deck (null when none). */
    const noseOf = (edge: 'inner' | 'outer') => {
      const z = zones[edge];
      if (!z.length || !ribbon) return null;
      const lo = Math.min(...z), hi = Math.max(...z), here = alongOn(ribbon, start).s;
      // The nose is the zone end facing away from the shared node: the end that is not at a ribbon end.
      const atStart = lo < 1, atEnd = hi > ribbon.line.length - 1;
      return atStart && !atEnd ? hi : atEnd && !atStart ? lo : Math.abs(hi - here) < Math.abs(lo - here) ? hi : lo;
    };
    const zoneSpan = (edge: 'inner' | 'outer', s: number) => { const z = zones[edge]; return z.length > 0 && s >= Math.min(...z) - 1 && s <= Math.max(...z) + 1; };
    /** Zone following (Sam's A5, 2026-11-29): in a merge or diverge zone the branch deck follows its
     * owner's surface ZONE_UNDER_M under it (one surface, as F2's merge; under, so the two never
     * z-fight), and its own profile departs only past the nose, over ZONE_FADE_M. So the open shared
     * edge has no step. A zone where the two stand ZONE_SEPARATION_M or more apart is a real grade
     * separation: no lift there, and its shared edge keeps its wall (zoneApart). */
    /** A zone whose branch would move more than ZONE_FOLLOW_MAX_M anywhere is climbing away inside
     * it (A5's ramp rises 1.2 m over its 40 m zone): following there sinks the deck into the
     * ground past the nose, so the deck keeps its own profile and the open edge shows the step. */
    const climbing = { inner: ribbon ? chainClimbs(ribbon, 'inner') : false, outer: ribbon ? chainClimbs(ribbon, 'outer') : false };
    if (ribbon && (climbing.inner || climbing.outer)) climbingRibbons.add(ribbon);
    if (import.meta.env.DEV && (climbing.inner || climbing.outer)) ((globalThis as { __zoneClimbing?: unknown[] }).__zoneClimbing ??= []).push({ board: String((city as { name?: string }).name), ribbon: ribbon?.key, at: start, climbing });
    function zoneOffset(x: number, z: number, y: number, evenClimbing = false): { dy: number; w: number } | null {
      if (!ribbon || !profile) return null;
      const sr = alongOn(ribbon, [x, z]).s;
      for (const edge of ['inner', 'outer'] as const) {
        if ((climbing[edge] && !evenClimbing) || !zones[edge].length || ribbon.rows.every(q => q.joined?.[edge] !== 'none')) continue;
        const lo = Math.min(...zones[edge]), hi = Math.max(...zones[edge]);
        const d = sr < lo ? lo - sr : sr > hi ? sr - hi : 0;
        const w = Math.max(0, 1 - d / ZONE_FADE_M);
        if (w <= 0) continue;
        const se = Math.max(lo, Math.min(hi, sr)), sib = joinedWith(ribbon, se, edge);
        if (!sib) continue;
        if (d > 0) {
          // Past the zone the offset is the one at the zone's end, fading: the owner may have
          // parted or ended by now, and the deck's own profile takes over smoothly.
          const pe = ribbon.line.at(se), mine = levelOf(run, pe.x, pe.z), lv = decked(sib, [pe.x, pe.z]) ? ownerTread(sib, pe.x, pe.z) : null;
          if (lv === null || mine === null) continue;
          return { dy: lv - ZONE_UNDER_M - mine, w };
        }
        if (!decked(sib, [x, z])) continue;
        // The owner's drawn tread where it lies here (owners draw first), else its drawn level.
        const lv = ownerTread(sib, x, z);
        if (lv === null) continue;
        return { dy: lv - sceneZero - ZONE_UNDER_M - y, w };
      }
      return null;
    }
    const zoneLift = (x: number, z: number, y: number) => {
      if (devOff('nozl')) return 0;
      // A climbing zone (A5) still follows where the decks are nearly flush, so its first metres are
      // one surface with no seam, and blends to its own profile as it climbs away.
      const climb = climbing.inner || climbing.outer, o = zoneOffset(x, z, y, climb);
      if (!o || Math.abs(o.dy) >= ZONE_SEPARATION_M) return 0;
      // A smoothstep, so the deck bends gently: a linear blend left a crease the ink drew across it.
      const t = Math.max(0, Math.min(1, (Math.abs(o.dy) - ZONE_BLEND_LO_M) / (ZONE_BLEND_HI_M - ZONE_BLEND_LO_M)));
      const f = climb ? 1 - t * t * (3 - 2 * t) : 1;
      return o.w * o.dy * f;
    };
    /** zoneLift once per station, from the deck's centreline: per vertex, the far side of the deck
     * read the owner's level elsewhere and the section twisted (a dark, cracked patch at A5). */
    const zoneLifts = new Map<number, number>();
    const zoneCarry: ({ dy: number; done: number } | null)[] = [null, null];
    if (ribbon && profile && use === 'road' && !devOff('nozl')) [start, end].forEach((p, k) => {
      if (zones.inner.length || zones.outer.length) return;
      zoneCarry[k] = zoneAtNode(p, ribbon);
    });
    const zoneLiftAt = (s: number) => {
      let v = zoneLifts.get(s);
      if (v === undefined) {
        const c = line.at(s), vertex = line.vertexAt(s), index = Math.min(Math.floor(vertex), profile!.length - 2);
        const yc = (nearestLevel(run, c.x, c.z)?.y ?? profile![index] + (profile![index+1]-profile![index])*(vertex-index)) - sceneZero
          + jointLift[0] * Math.max(0, 1 - s / JOINT_BLEND_M) + jointLift[1] * Math.max(0, 1 - (line.length - s) / JOINT_BLEND_M);
        v = zoneLift(c.x, c.z, yc);
        // Past a zone's end on the next piece (or before its start on the previous one), the lift
        // the zone had at the shared node fades out over ZONE_FADE_M: no step at the joint.
        if (!v && ribbon && !zoneOffset(c.x, c.z, yc)) for (const k of [0, 1] as const) {
          const carry = zoneCarry[k];
          if (carry) v += carry.dy * Math.max(0, 1 - (carry.done + (k === 0 ? s : line.length - s)) / ZONE_FADE_M);
        }
        zoneLifts.set(s, v);
        if (import.meta.env.DEV) ((globalThis as { __zoneLifts?: unknown[] }).__zoneLifts ??= []).push({ x: +c.x.toFixed(1), z: +c.z.toFixed(1), yc: +yc.toFixed(2), lift: +v.toFixed(2), o: zoneOffset(c.x, c.z, yc), ribbon: ribbon?.key });
      }
      return v;
    };
    /** A shared edge in a zone with a real grade separation keeps its wall (listed as an exception). */
    const zoneApart = (x: number, z: number, y: number) => {
      // Judged whether or not the zone is followed: a climbing zone can still be a grade separation.
      const o = zoneOffset(x, z, y, true);
      return !!o && o.w >= 1 && Math.abs(o.dy) >= ZONE_SEPARATION_M;
    };
    // Lifts at this deck's two ends that close a lip with a profiled deck sharing that end node.
    const jointLift = bridge && use === 'road' && profile ? jointLiftOf(run, owner) : [0, 0];
    // Parapets are decided per station segment, then drawn per closed run as one simplified
    // polyline (bridge kit: continuous walls at a fraction of a quad per station).
    const wallRuns: { pts: number[][]; others: number[][] }[] = [{ pts: [], others: [] }, { pts: [], others: [] }];
    const offsetFrom = (p: number[], other: number[], distance: number) => {
      const length = Math.hypot(p[0]-other[0], p[2]-other[2]) || 1;
      return [p[0]+distance*(p[0]-other[0])/length, p[1], p[2]+distance*(p[2]-other[2])/length];
    };
    function flushWall(side: 0 | 1) {
      const run = wallRuns[side];
      if (run.pts.length >= 2) {
        // Dev: every wall run with its deck, for tracing a lint site to the deck that stands it.
        if (import.meta.env.DEV) ((globalThis as { __wallRuns?: unknown[] }).__wallRuns ??= []).push({ board: String((city as { name?: string }).name), cls: owner.cls, ribbon: ribbon?.key ?? null, side, pts: run.pts.map(q => [+q[0].toFixed(1), +q[2].toFixed(1)]) });
        const merged = (pts: number[][]) => simplify3(pts, .02);
        const inner = (k: number) => offsetFrom(run.pts[k], run.others[k], fused ? .003 : -.28);
        const keep = fused ? run.pts.map((_, i) => i) : slabApplies(grid.manifest) ? wallStations(run.pts, run.pts.map((_, k) => inner(k)), (x, z) => terrainGround(x, z), merged) : merged(run.pts);
        const up = ([x,y,z]: number[]) => [x,y+.85,z];
        for (let k = 1; k < keep.length; k++) {
          const i = keep[k - 1], j = keep[k];
          const [a, b] = [run.pts[i], run.pts[j]];
          const p = inner(i), q = inner(j);
          if (fused) {
            // A fused deck's parapets have their thickness outside the paved edge.
            const overhang = .28;
            const u = offsetFrom(a, run.others[i], overhang), v = offsetFrom(b, run.others[j], overhang);
            // The inner face stands just outside the edge (the clip below would take it from inside),
            // so it reaches down past the tread: ending level, the slit inks as a row of dots.
            const under = ([x,y,z]: number[]) => [x,y-.05,z];
            forkFaces.push(
              { owner, quad: [u, v, up(v), up(u)], wall: true, nearOnly: false },
              { owner, quad: [under(q), under(p), up(p), up(q)], wall: true, nearOnly: true },
              { owner, quad: [up(u), up(v), up(q), up(p)], wall: true, nearOnly: true },
            );
            continue;
          }
          structures.quad(a,b,up(b),up(a),PAL.concrete);
          dropNext(2);
          structures.quad(q,p,up(p),up(q),PAL.concrete);
          structures.quad(up(a),up(b),up(q),up(p),PAL.concrete);
        }
      }
      wallRuns[side] = { pts: [], others: [] };
    }
    /** Whether the last parapet segment on each side was opened as a shared merge or diverge edge:
     * the deck beside covers that edge, so its side face would only show as a dark seam (A5). */
    const sharedOpen = [false, false];
    function parapet(a: number[], b: number[], otherA: number[], otherB: number[], side: 0 | 1) {
      sharedOpen[side] = false;
      // Stop the old rails at the west shoulder of the 8.4 m crossing.
      // From there to the flat apron (x = -496.1) the ramp has its own edges.
      if (stateFarm) {
        const x = (a[0] + b[0]) / 2;
        if (x > stateFarm[0] - 4.2 - CROSSING_PARAPET_MARGIN_M && x < -496.1) { flushWall(side); return; }
      }
      if (shoulders?.shared(a, b, side)) {
        sharedOpen[side] = true;
        flushWall(side);
        return;
      }
      const run_ = wallRuns[side];
      const last = run_.pts.at(-1);
      if (last && (Math.abs(last[0]-a[0]) > 1e-6 || Math.abs(last[1]-a[1]) > 1e-6 || Math.abs(last[2]-a[2]) > 1e-6)) flushWall(side);
      // An ordinary bank ends the wall. A mainline continuing onto fill keeps its outer guard.
      const above = (p: number[]) => { const g = terrainGround(p[0], p[2]); return g === null ? Infinity : p[1] - g; };
      if (above(a) < 1 && above(b) < 1 && !guardOnFill(run, side)) { flushWall(side); return; }
      if (mouth && onMouth(mouth, (a[0]+b[0])/2, (a[2]+b[2])/2)) { flushWall(side); return; }
      // An edge on the deck beside it (up to their gore nose): one deck there, split by paint, with no
      // wall across the other's lanes and no side face to show as a hairline (Sam, Spring Techwood,
      // 2026-12-01).
      const shares = run.sharedEdges?.find(e => e.side === side);
      if (shares) {
        const [ox, oz] = run.pts[0], dx = shares.to[0] - ox, dz = shares.to[1] - oz;
        // Only a segment wholly upstream of that point (a little slack for the edge's skew there).
        const past = (p: number[]) => ((p[0] - ox) * dx + (p[2] - oz) * dz) / Math.hypot(dx, dz) - Math.hypot(dx, dz);
        if ((past(a) + past(b)) / 2 < 0 && Math.max(past(a), past(b)) < .5) { sharedOpen[side] = true; flushWall(side); return; }
        // Past it the two are separate structures with a gap between: walled, as past any gore nose
        // (the lane probe below would open it where the two run level).
        if (past(a) < GORE_WALL_M) {
          if (!run_.pts.length) { run_.pts.push(a); run_.others.push(otherA); }
          run_.pts.push(b); run_.others.push(otherB);
          return;
        }
      }
      // A merging street deck's edge inside its mate is open: the two are one deck there (F2).
      if (!fused && mergeMates.has(run)) {
        const p = offsetFrom(a, otherA, .5), q = offsetFrom(b, otherB, .5);
        if (onMate(run, (p[0]+q[0])/2, (p[2]+q[2])/2, 0)) { flushWall(side); return; }
      }
      // Never a wall between lanes still splitting (Sam, A5, 2026-11-29): along an edge a merge or
      // diverge shares, there is no barrier at all upstream of the gore nose, whatever the levels
      // (the branch deck follows its owner's surface there: zoneLift; a real grade separation keeps
      // its wall: zoneApart). Past the nose the two decks are
      // separate structures with a gore between, so that edge is always walled.
      if (ribbon) {
        const mid = alongOn(ribbon, [(a[0]+b[0])/2, (a[2]+b[2])/2]).s, edge = side === 0 ? 'inner' : 'outer';
        const midY = (a[1]+b[1])/2 - DECK_LIFT;
        if (joinedAt(ribbon, mid, edge) && !zoneApart((a[0]+b[0])/2, (a[2]+b[2])/2, midY)) {
          // The side face goes only where the owner is flush (in a climbing zone it would leave a void).
          const o = zoneOffset((a[0]+b[0])/2, (a[2]+b[2])/2, midY, true);
          sharedOpen[side] = !!o && o.w >= 1 && Math.abs(o.dy) < SEAM_FLUSH_M;
          flushWall(side); return;
        }
        // The owner's side of the same shared edge: a sibling joined to it lies just beyond.
        const out = offsetFrom([(a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2], [(otherA[0]+otherB[0])/2, 0, (otherA[2]+otherB[2])/2], .5);
        if (onJoiner(ribbon, out[0], out[2], midY + sceneZero)) {
          // The side face goes only where the sibling is flush (a climbing one would show the void under it).
          const theirs = (joiners.get(ribbon) ?? []).flatMap(m => deckRuns.get(m) ?? []).map(q => drawnLevel(q, out[0], out[2])).filter(v => v !== null).sort((p, q) => p!.d - q!.d)[0];
          sharedOpen[side] = !!theirs && Math.abs(theirs.y - (midY + sceneZero)) < SEAM_FLUSH_M;
          flushWall(side); return;
        }
        const nose = noseOf(edge);
        if (nose !== null && Math.abs(mid - nose) < GORE_WALL_M && !zoneSpan(edge, mid)) {
          if (!run_.pts.length) { run_.pts.push(a); run_.others.push(otherA); }
          run_.pts.push(b); run_.others.push(otherB);
          return;
        }
      }
      // On one fused viaduct (sweet-auburn-transport.ts viaductSurfaces) the next
      // member's lanes start beyond both shoulders: striped separation, no barrier.
      // The deck's own lanes never open its parapet: where a shared edge has no shoulder (one
      // surface owner, connector-corridor) the inward probe lies on this deck's own lane.
      // A lane beside the deck opens the parapet only at the same level (road kit, primitive 1):
      // a pushed sibling deck lying alongside a metre lower keeps the wall. An unsurveyed deck's
      // level is its own drawn tread.
      const opens = (x: number, z: number, y: number) => {
        // A probe past the board's edge at a listed steep seam lands on the same ramp's own
        // continuation in the next board, which opened the parapet along the slid corner (the kink).
        if (steepEnds && (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ)) return false;
        // Neighbouring segments probe exactly the same points: asked once per deck. Exact keys, so two
        // probes a hair apart either side of the margin never share an answer.
        const key = x + ',' + z + ',' + y;
        const known = opened.get(key);
        if (known !== undefined) return known;
        let level: number | undefined;
        // A station belongs to both adjacent segments. A decision based
        // on their other endpoints cannot be reused across that station.
        let segmentDependent = false;
        const open = someConnectorLane(x, z, .18, ownRibbons, r => {
          if (!sameLevel(r, x, z, level ??= levelOf(run, x, z) ?? y + sceneZero)) return false;
          // A fitted viaduct has one continuous slab across the ways.
          // Only separately built sections need the shoulder contact test.
          if (ribbon && !fused && !run.deckSurface && decked(r, [x,z])) {
            segmentDependent = true;
            if (!touches(ribbon, r, side, a, b)) return false;
          }
          return true;
        });
        if (!segmentDependent) opened.set(key, open);
        return open;
      };
      if (besideLanes) for (const distance of deckSurface ? [-.28, .7, 1.8, 2.6, 3.7] : [-.28, .7, 1.8]) {
        const p = offsetFrom(a, otherA, distance), q = offsetFrom(b, otherB, distance);
        if (opens(p[0], p[2], a[1]) || opens(q[0], q[2], b[1]) || opens((p[0]+q[0])/2, (p[2]+q[2])/2, (a[1]+b[1])/2)) { flushWall(side); return; }
      }
      if (!run_.pts.length) { run_.pts.push(a); run_.others.push(otherA); }
      run_.pts.push(b); run_.others.push(otherB);
    }
    // A single road can have many bands. Carry the count across them so
    // even a succession of short strips hands control back to the frame budget.
    let stripStations = 0;
    function* strip(left: number, right: number, lift: number, color: string, depth = 0, textured = false, dashed = false, leftSide = true, rightSide = true,
      paint?: (s: number) => boolean, shift?: (s: number) => number | null, offsetsAt?: (s: number) => [number, number] | null, capEnds = false) {
      const railJoin = (s: number) => textured && (s === 0 ? run.trackJoins?.[0] : s === line.length ? run.trackJoins?.[1] : undefined);
      if (use === 'freight') lift += stackLift;
      lift += run.treadLift ?? 0;
      // A capped strip's first and last sections, for its end walls.
      let firstSection: number[][] | null = null, lastSection: number[][] | null = null, secondSection: number[][] | null = null, beforeLast: number[][] | null = null;
      let capFirstS = -1, capLastS = -1;
      const offsets = [left, right];
      const ends = bridge ? [0, line.length].map(s => {
        return offsets.map(off => {
          const [x,z]=lateral(s,off);
          const joined = s === 0 ? acrossStart : acrossEnd;
          return raised[s === 0 ? 0 : 1] ?? (joined !== null ? joined - grid.manifest.vertical.sceneZeroNavd88M : null) ?? (s===0 ? firstSupport : lastSupport) ?? groundAt(THREE.MathUtils.clamp(x,bounds.minX,bounds.maxX),THREE.MathUtils.clamp(z,bounds.minZ,bounds.maxZ));
        });
      }) : [];
      const laneLine = color === PAL.lineYellow || color === PAL.lineWhite;
      let prev: number[][] | null = null, lastS = 0;
      let tread: FreightTreadPoint[] | undefined;
      let ballast: BallastQuad[] | null = null;
      // Ground ballast quads draw once their run is complete: whether each one is draped
      // or drawn flat over a cutting bed depends on its neighbours.
      const pending = new Map<BallastQuad[], ((flat: boolean) => void)[]>();
      const range = textured ? run.freightS : undefined;
      function midpoint(s: number, a: number[], b: number[]) {
        const distance = range![0] + (range![1] - range![0]) * s / line.length;
        tread!.push({ s: distance, position: new THREE.Vector3(
          (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2) });
      }
      for (const s of dashed || paint || shift || offsetsAt ? stations : structural) {
        if (++stripStations % 24 === 0) yield 'transport strip';
        if (prev && s === lastS) continue;
        const p = line.at(s);
        // All five partial runs retain their eastern portion. Keep the
        // original stations and supports for the remainder of each way.
        if (boundary && p.x < boundary.x - 1e-6) { prev = null; continue; }
        const section: number[][] = [];
        // A line that moves across the deck (a lane taper's line): offsets shift per station, and
        // the line breaks where there is none. A band that widens: its own offsets per station.
        const sh = shift ? shift(s) : 0;
        const own = offsetsAt ? offsetsAt(s) : null;
        if (sh === null || (offsetsAt && !own)) { prev = null; continue; }
        for (const [i, offset] of offsets.entries()) {
          const off = ((own ? own[i] : offset)+sh)*taper(s), { at, plane } = corner(s, off);
          const join = railJoin(s);
          if (join) {
            const [x, z] = trackJoinPoint(join, -off, join.axis === 0 ? p.dx : p.dz);
            section.push([x, join.bed, z]);
            continue;
          }
          const [px,pz]=lateral(at,off);
          const x = THREE.MathUtils.clamp(px,bounds.minX,bounds.maxX);
          const z = THREE.MathUtils.clamp(pz,bounds.minZ,bounds.maxZ);
          let y = shared ? shared(x, z) + sharedLift : bridge ? h0! + (h1! - h0!) * (s / line.length) - sceneZero : groundAt(x, z);
          if (y === null) break;
          if (shared) {
            // The structure's surface already meets each track end's own height.
          } else if (profile) {
            const vertex = line.vertexAt(at);
            const index = Math.min(Math.floor(vertex), profile.length - 2);
            y = profile[index] + (profile[index+1]-profile[index])*(vertex-index) - sceneZero;
            if (plane) y = plane.height - sceneZero + plane.share * (y - (plane.height - sceneZero));
            const surface = deckSurface?.(x, z);
            if (surface != null) y = surface - sceneZero;
            if (fused) {
              const flush = (px: number, pz: number, from: number) => {
                const bank = run.holdsLevel?.(px, pz) ? null : groundAt(px, pz);
                return bank === null ? 0 : THREE.MathUtils.clamp(bank - from, 0, FLUSH_M);
              };
              const centre = y;
              let rise = flush(x, z, centre);
              // The tread runs straight between its two edges, so a lane line takes at least their
              // rise: sampling only the ground beneath it, it could end up under the pavement.
              if (laneLine) {
                const half = width * taper(s) / 2;
                const [low, high] = [-half, half].map(side => {
                  const [ex, ez] = lateral(at, side);
                  const level = deckSurface?.(ex, ez);
                  return flush(ex, ez, level == null ? centre : level - sceneZero);
                });
                rise = Math.max(rise, low + (high - low) * THREE.MathUtils.clamp((off + half) / (2 * half), 0, 1));
              }
              y += rise;
            } else if (run.rampToe) {
              // Match crossfall at the receiving edge. Sampling the bank at
              // every station here would bend the grade back down into the cut.
              const distance = toeDistance(at);
              const blendM = Math.min(12, line.length);
              if (distance < blendM) {
                const toe = run.rampToe === 'start' || (run.rampToe === 'both' && at < line.length/2) ? 0 : line.length;
                const bank = groundAt(...lateral(toe, off));
                const base = profile[toe === 0 ? 0 : profile.length - 1] - sceneZero;
                const f = 1 - distance / blendM;
                if (bank !== null) y += (bank - base) * f * f * (3 - 2 * f);
              }
            } else if (run.deckWeight) {
              const weights = run.deckWeight;
              const weight = weights[index] + (weights[index+1]-weights[index])*(vertex-index);
              const bare = groundAt(x,z);
              // A held deck lets ground come up flush with its tread, and rides only on what would
              // otherwise stand through it.
              if (bare !== null) y = run.held ? Math.max(y, bare - DECK_LIFT + 1e-4) : Math.max(bare, bare + weight * (y - bare));
            }
            // Deck joints meet without a lip (Sam, S3; road kit primitive 3): each of two decks
            // sharing an end node blends its last JOINT_BLEND_M halfway to the other's level.
            y += jointLift[0] * Math.max(0, 1 - at / JOINT_BLEND_M) + jointLift[1] * Math.max(0, 1 - (line.length - at) / JOINT_BLEND_M);
            if (!run.rampApproach) y += zoneLiftAt(at);
          } else if (bridge) {
            // Match the lateral grade of the approach just at the abutment. DEM
            // samples inside the freeway never set the height of the span.
            const end = s < line.length / 2 ? 0 : 1;
            const blend = Math.max(0, 1 - Math.min(s, line.length - s) / seam);
            const ref = end ? h1! : h0!;
            if (!(end ? endCut : startCut) && ends[end][i] !== null) y += blend * (ends[end][i]! - (ref - sceneZero));
          }
          // A shared viaduct deck is already level at its approaches and clears the Connector by ~9 m;
          // its own approach tracks are not routes beneath it (Codex: a 4.7 m lift at the east switch).
          if (inferred.size && !shared && (s > 0 || startCut) && (s < line.length || endCut)) y = Math.max(y, inferred.get(s)!);
          if (bridge && mergeMates.has(run)) y += mateLift(run, x, z);
          if (mouth) y += mouthLift(mouth, x, z, y + sceneZero);
          if (textured && !shared) y = freightGrade(x, z, y);
          // A fused deck's lane lines keep their step over the tread where it eases down to the ground.
          const step = fused && laneLine ? lift - DECK_LIFT - (run.treadLift ?? 0) : 0;
          let top = y + (lift - step) * toeLift(at) + step;
          if (run.rampApproach) {
            const ground = groundAt(x, z);
            // At a near-flush sample, a small tessellation difference between
            // tiers can leave a ground crease in the asphalt.
            if (ground !== null && ground - top <= .025) top = Math.max(top, ground);
          }
          section.push([x, top, z]);
        }
        if (section.length < 2 || (!bridge && groundAt(p.x, p.z) === null)) { prev = null; ballast = null; continue; }
        if (mouth && (color === PAL.lineWhite || color === PAL.lineYellow) &&
          section.some(([x, , z]) => onMouth(mouth, x, z))) { prev = null; continue; }
        // A covered run (drawEnds) carries treads only as far as it draws: the train runs into a
        // portal's recess and is clipped there, not drawn on under the lid.
        const treadHere = !drawEnds || s <= drawEnds[0] + 1e-6 || line.length - s <= drawEnds[1] + 1e-6;
        if (!treadHere) tread = undefined;
        if (range && range.every(Number.isFinite) && treadHere) {
          if (!prev || !tread) {
            tread = [];
            freightTreads.push(tread);
          } else {
            // The middle of a twisted quad lies on its drawn triangle diagonal.
            midpoint((lastS + s) / 2, prev[0], section[1]);
          }
          midpoint(s, section[0], section[1]);
        }
        const seen = (!drawEnds || (lastS + s) / 2 < drawEnds[0] || line.length - (lastS + s) / 2 < drawEnds[1])
          && (lastS + s) / 2 >= trimEnds[0] && line.length - (lastS + s) / 2 >= trimEnds[1];
        // Whole dashes only: one the run's end would cut short is left out (no orphan fragments
        // where a ribbon ends at a joint).
        const drawQuad = prev && seen && !(bridge && use === 'road' && onCrossedRoad(run, line.at((lastS + s) / 2).x, line.at((lastS + s) / 2).z)) && (!dashed || ((lastS+s)/2 % 12 < 3 && Math.floor((lastS+s)/24)*12 + 3 <= line.length + 1e-6)) && (!paint || paint((lastS+s)/2));
        // A skipped quad breaks the ballast run, so quads either side aren't neighbours.
        if (!drawQuad) ballast = null;
        if (prev && drawQuad) {
          const [a, b] = prev, [d, c] = section;
          if (fused && mainDeck) {
            const plan = ([x, , z]: number[]): P2 => [x, z];
            forkTreads.push({ owner, ring: [plan(a), plan(b), plan(c)] }, { owner, ring: [plan(a), plan(c), plan(d)] });
          }
          // Keep the solved grade through small terrain creases. The ramp is a
          // hard surface, so lower only the cells that would break its tread.
          if (mainDeck && run.rampApproach) {
            const quad = [a, b, c, d] as BallastQuad;
            const probes = [...quad, [0, 1, 2].map(i => (a[i]+c[i])/2), [0, 1, 2].map(i => (b[i]+d[i])/2)];
            const inTread = probes.some(([x, y, z]) => (groundAt(x, z) ?? -Infinity) > y + .002);
            if (inTread && Math.min(toeDistance(s), toeDistance(lastS)) > 5 && inCarvable(quad)) {
              const floor = Math.min(...quad.map(p => p[1])) - .003;
              deckYields.push({ ring: quad.map(([x, , z]) => [x, z]), floor: () => floor });
            }
          }
          if (southFootbridge && depth > 0) {
            const floorY = Math.min(a[1], b[1], c[1], d[1]) - .05;
            footbridgeYields.push({ ring: [a, b, c, d].map(([x, , z]) => [x, z]), floor: () => floorY });
          }
          // Upward-facing top, optionally with concrete or steel fascia on both sides.
          const toeTerrain = mainDeck && run.rampToe && Math.min(toeDistance(s), toeDistance(lastS)) < 5
            ? terrainGround.footingTerrain : undefined;
          if (use === 'road' && depth > 0 && !toeTerrain) roadTop.push(structures.pos.length / 3, structures.pos.length / 3 + 3);
          const drawn = (terrainGround as DrapeGround).triangles;
          // Ground ballast, for graded cuttings. The East cut's freight sits in its own slot.
          const graded = textured && !bridge && run !== cut?.freight && !run.bedAt;
          // Ground ballast may draw after the loop, so it keeps this quad's own start station.
          const s0 = lastS;
          // The texture's across coordinate: where a strip widens at a mouth, the extra ballast runs
          // past the texture's edge (it repeats the edge) and the rails keep their gauge.
          const wide = (at: number) => run.deckWeight && run.crossSection ? 1 : mouthWiden(at);
          const u = (side: number, at: number) => .5 + (side - .5) * wide(at);
          const draw = (flat: boolean) => { const lastS = s0; if (!flat && graded && drawn && !railJoin(s0) && !railJoin(s)) {
            // Ground ballast follows the drawn terrain between its 2 m stations, so a
            // crease in the bank can't show through it (terrain/drape.ts). The raise is
            // capped at 25 cm: a graded cut sits below its bank on purpose, and the
            // freight treads (and trains) keep the station heights.
            const corners = [[a, u(0, lastS), lastS], [b, u(1, lastS), lastS], [c, u(1, s), s], [d, u(0, s), s]] as const;
            for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
              const tri = [corners[i], corners[j], corners[k]];
              drapeTriangle(drawn, tri[0][0], tri[1][0], tri[2][0], lift, (...vs) => {
                freight.tri(vs[0].slice(0, 3), vs[1].slice(0, 3), vs[2].slice(0, 3), color);
                for (const v of vs) uv.push(v[3] * tri[0][1] + v[4] * tri[1][1] + v[5] * tri[2][1],
                  (v[3] * tri[0][2] + v[4] * tri[1][2] + v[5] * tri[2][2]) / TRACK_TIE_PERIOD);
              }, .25);
            }
          } else if (toeTerrain) {
            const emit = (p: number[], q: number[], r: number[]) => {
              roadTop.push(structures.pos.length / 3);
              structures.tri(p.slice(0, 3), q.slice(0, 3), r.slice(0, 3), color);
            };
            const maxRaise = run.toeDrapeM ?? .025;
            const clearance = run.toeDrapeM === undefined ? 0 : .008;
            drapeTriangle(toeTerrain, a, b, c, clearance, emit, maxRaise);
            drapeTriangle(toeTerrain, a, c, d, clearance, emit, maxRaise);
          } else {
            (textured ? freight : structures).quad(a, b, c, d, color);
            if (textured) uv.push(u(0, lastS), lastS / TRACK_TIE_PERIOD, u(1, lastS), lastS / TRACK_TIE_PERIOD, u(1, s), s / TRACK_TIE_PERIOD, u(0, lastS), lastS / TRACK_TIE_PERIOD, u(1, s), s / TRACK_TIE_PERIOD, u(0, s), s / TRACK_TIE_PERIOD);
          } };
          if (graded) {
            if (!ballast) { ballastRuns.push(ballast = []); pending.set(ballast, []); }
            ballast.push([a, b, c, d]);
            pending.get(ballast)!.push(draw);
          } else draw(false);
          if (textured && !bridge && gradeAvailable) {
            // Close exposed ballast faces where the raised approach clears the bare earth.
            for (const [left, right] of [[a, d], [c, b]]) {
              const base = hall ? terrainGround : groundAt;
              const gy = base(left[0], left[2]), hy = base(right[0], right[2]);
              if (gy !== null && hy !== null && (left[1] - gy > .25 || right[1] - hy > .25)) {
                structures.quad(left, right, [right[0], hy, right[2]], [left[0], gy, left[2]], PAL.ballastFreight);
              }
            }
          }
          if (depth) {
            // Bridge kit: every elevated road deck carries continuous parapets (walks included).
            const walled = (p: number[], q: number[]) => (!run.parapetAt || run.parapetAt((p[0] + q[0]) / 2, (p[2] + q[2]) / 2)) &&
              !(bridge && use === 'road' && onCrossedRoad(run, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, CROSSING_PARAPET_MARGIN_M));
            if (bridge && use === 'road') {
              // Where an attached sidewalk band runs beside the deck, its outer parapet stands instead.
              if (leftSide && walled(a, d) && !sidewalkOpen(1, lastS, s) && !eastTrailOpening(city, run, a, d)) parapet(a, d, b, c, 0);
              if (rightSide && walled(b, c) && !sidewalkOpen(-1, lastS, s) && !eastTrailOpening(city, run, b, c)) parapet(b, c, a, d, 1);
            }
            // a, b sit at the previous station; c, d at this one.
            const thick = [depth * (1 - settle(lastS)) * toeLift(lastS), depth * (1 - settle(s)) * toeLift(s)];
            const down = ([x, y, z]: number[], at = 0) => [x, y - thick[at], z];
            const [da, db, dc, dd] = [down(a), down(b), down(c, 1), down(d, 1)];
            // Under a street deck (a ramp mouth) the side faces are buried 4 cm down and only showed
            // as a hairline through its pavement.
            // Each face by its own edge: the ramp crosses the street's edge obliquely.
            const buried = (p: number[], q: number[]) => !!mouth && onMouth(mouth, (p[0]+q[0])/2, (p[2]+q[2])/2);
            const fascia = (quad: [number[], number[], number[], number[]]) => {
              if (fused) forkFaces.push({ owner, quad, wall: false, nearOnly: false });
              else structures.quad(...quad, PAL.concreteDark);
            };
            if (leftSide && !sharedOpen[0] && !buried(a, d)) fascia([a, d, dd, da]);
            if (rightSide && !sharedOpen[1] && !buried(b, c)) fascia([b, db, dc, c]);
            // Below the shortest permissible pier, the toe meets a retained bank.
            // Use the same structural batch and keep walls out of neighbouring ground lanes.
            if (run.rampToe) {
              const retained = (x: number, z: number) => !!run.retains?.(x, z);
              const wall = (a: number[], b: number[], flip: boolean, whole = retained((a[0]+b[0])/2, (a[2]+b[2])/2)) => {
                const ga = groundAt(a[0], a[2]), gb = groundAt(b[0], b[2]);
                if (ga === null || gb === null || (!whole && Math.max(a[1] - ga, b[1] - gb) > MIN_PIER_HEIGHT_M) ||
                    Math.max(a[1] - ga, b[1] - gb) <= .05 ||
                    inConnectorLanes((a[0]+b[0])/2, (a[2]+b[2])/2, .15, ownRibbons)) return;
                const p = [a[0], ga - .02, a[2]], q = [b[0], gb - .02, b[2]];
                if (flip) structures.quad(b, a, p, q, PAL.concreteDark);
                else structures.quad(a, b, q, p, PAL.concreteDark);
              };
              if (leftSide && !sharedOpen[0]) wall(da, dd, false);
              if (rightSide && !sharedOpen[1]) wall(db, dc, true);
              // Where the retained stretch ends, close it across, in steps that follow the bank.
              const before = run.retains && lastS > 0 ? line.at(lastS - .05) : null;
              const middle = line.at((lastS + s) / 2);
              if (before && retained(before.x, before.z) && !retained(middle.x, middle.z)) {
                const mix = (k: number) => da.map((v, i) => v + (db[i] - v) * k / 8);
                for (let k = 0; k < 8; k++) wall(mix(k), mix(k + 1), false, true);
              }
            }
            // Boxed in by retaining walls there is nothing to see, and the mesh's depth offset drew
            // the underside through the wall's top edge as a dashed pale line.
            if (!run.retains?.((a[0] + c[0]) / 2, (a[2] + c[2]) / 2)) {
              buriedFaces?.add(structures.pos.length / 3);
              buriedFaces?.add(structures.pos.length / 3 + 3);
              // A road deck's top casts the deck's shadow, so its underside is redundant far away.
              // A freight deck's top is in the freight mesh, which doesn't cast: its underside is
              // the viaduct's only horizontal shadow caster and must stay in the far prefix.
              if (use !== 'freight') dropNext(1);
              structures.quad(da, dd, dc, db, PAL.concreteDark);
            }
            // A profiled deck that ends on a listed steep seam is open there: from outside the cut shows the
            // inside of its side faces (a speckled strip at 38964506's seam). Close the end; the
            // neighbouring board's half closes its own, back to back inside the joined deck.
            if (profile && use === 'road') {
              if (lastS === 0 && onEdge(start) && steepSeam(start)) structures.quad(a, da, db, b, PAL.concreteDark);
              if (s === line.length && onEdge(end) && steepSeam(end)) structures.quad(d, c, dc, dd, PAL.concreteDark);
            }
          }
        }
        if ((capEnds || (inspectRampEnd && mainDeck && ribbon)) && section.length === 2) {
          if (firstSection && !secondSection) secondSection = section;
          if (!firstSection) capFirstS = s;
          firstSection ??= section; beforeLast = lastSection; lastSection = section; capLastS = s;
        }
        prev = section;
        lastS = s;
      }
      // An abutment at each end of a capped strip (a sidewalk band): its end stands on the ground, a
      // concrete wall from the tread down to the terrain, never floating (Sam, #776).
      // A block ABUTMENT_M deep into the band, faced on every side.
      const ABUTMENT_M = .8;
      // A band that runs to its deck's end where the deck joins another deck stops in the air against
      // that deck: no block there, which stood as a pier under the sidewalk (Sam, Spring Techwood).
      const joinsDeck = (p: P2) => data!.roads.some(o => o !== owner && o.kind === 'bridge' && o.pts.length > 1 &&
        [o.pts[0], o.pts[o.pts.length - 1]].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .05));
      // Nor where the walk leaves the band on a footway bridge of its own (ribbon-sidewalks.ts).
      const hands = (section: number[][] | null) => !!section && !!handsTo?.some(p => segDist(p[0], p[1], [section[0][0], section[0][2]], [section[1][0], section[1][2]]) < 1.5);
      const openEnd = [capFirstS <= 1e-6 && joinsDeck(start) || hands(firstSection),
        capLastS >= line.length - 1e-6 && joinsDeck(end) || hands(lastSection)];
      // A rail across a handed band end, from the deck's edge to the walk's near edge.
      if (capEnds) for (const [end, next] of [[firstSection, secondSection], [lastSection, beforeLast]] as const) {
        if (!end || !next || !hands(end)) continue;
        const p = handsTo!.find(q => segDist(q[0], q[1], [end[0][0], end[0][2]], [end[1][0], end[1][2]]) < 1.5)!;
        const far = (i: number) => Math.hypot(end[i][0] - p[0], end[i][2] - p[1]);
        const inner = far(0) > far(1) ? 0 : 1, a = end[inner], b = end[1 - inner];
        const span = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
        const along = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[2]) * (b[2] - a[2])) / span;
        const f = (along - roadWidth({ cls: 'footway' }) / 2) / span;
        if (f * span < .3) continue;
        const mix = (u: number[], v: number[]) => u.map((x, i) => x + (v[i] - x) * Math.min(1, f));
        flushWall(0);
        wallRuns[0] = { pts: [a, mix(a, b)], others: [next[inner], mix(next[inner], next[1 - inner])] };
        flushWall(0);
      }
      if (inspectRampEnd && mainDeck && ribbon) {
        if (firstSection && capFirstS < 1e-6) inspectRampEnd(ribbon, run, 0, firstSection);
        if (lastSection && capLastS > line.length - 1e-6) inspectRampEnd(ribbon, run, 1, lastSection);
      }
      if (capEnds) for (const [k, [end, next]] of ([[firstSection, secondSection], [lastSection, beforeLast]] as const).entries()) {
        if (!end || !next || openEnd[k]) continue;
        const [a, b] = end, ga = terrainGround(a[0], a[2]), gb = terrainGround(b[0], b[2]);
        if (ga === null || gb === null || Math.max(a[1] - ga, b[1] - gb) < .3) continue;
        const into = (p: number[], q: number[]) => { const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, f = Math.min(1, ABUTMENT_M / l); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f]; };
        const c = into(a, next[0]), d = into(b, next[1]);
        const foot = (p: number[]) => [p[0], (terrainGround(p[0], p[2]) ?? Math.min(ga, gb)) - .2, p[2]];
        const [fa, fb, fc, fd] = [foot(a), foot(b), foot(c), foot(d)];
        structures.quad(a, b, fb, fa, PAL.concrete);
        structures.quad(d, c, fc, fd, PAL.concrete);
        structures.quad(b, d, fd, fb, PAL.concrete);
        structures.quad(c, a, fa, fc, PAL.concrete);
      }
      flushWall(0);
      flushWall(1);
      // A bedded quad stays flat over its carved bed, unless it reaches the board's edge
      // cells, which carve never moves (there only the drape can help).
      for (const [quads, draws] of pending) {
        const flags = bedFlags(quads, (x, z) => terrainGround(x, z));
        draws.forEach((draw, i) => draw(flags[i] && inCarvable(quads[i])));
      }
    }

    if (use === 'freight') {
      yield* strip(2.1, -2.1, 0.13, '#ffffff', bridge && !shared ? 0.85 : 0, true);
    } else if (use === 'tram') {
      for (const offset of [-0.7175, 0.7175]) {
        yield* strip(offset + .12, offset - .12, .06, '#534e48');
        yield* strip(offset + .045, offset - .045, .075, '#b6b5ae');
      }
    } else {
      const walkway = ['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(run.cls);
      const color = run.tread ?? (ribbon ? PAL.asphaltHwy : sidepath || eastTrail(city, run) ? pathConcrete : walkway ? PAL.sidewalk : PAL.asphalt);
      // At a deck toe the two shoulders and the center follow different
      // triangles of bare earth. Carry that crossfall into the pavement mesh.
      // A landing deck bands only its last seam, and only where the board under it bends
      // more than JOINT_TOLERANCE_M across; the rest of the span stays one strip. Seam
      // stations are shared, so the bands meet the strip without T-junction gaps. An end
      // that straddles a bank keeps one band: following the fall would fold the tread.
      const nearLanding = (s: number) => (lands[0] && s < seam) || (lands[1] && s > line.length - seam);
      let cuts = [.5, -.5];
      if (!run.deckWeight && lands.some(Boolean)) {
        const fine = Math.max(1, Math.ceil(width / LANDING_BAND_M));
        const candidates = Array.from({ length: fine + 1 }, (_, i) => .5 - i / fine);
        // The row the deck lands on decides; the seam behind it blends from there.
        const rows = (lands[0] ? [0] : []).concat(lands[1] ? [line.length] : []).map(st =>
          candidates.map(f => groundAt(...lateral(st, f * width)) ?? NaN));
        const ok = rows.length && rows.every(r => r.every(Number.isFinite));
        // A bank is a fold across the row, not a steady crossfall.
        const fall = ok ? Math.max(...rows.map(r => Math.max(...r.map((h, i) =>
          Math.abs(h - (r[0] + (r.at(-1)! - r[0]) * i / (r.length - 1))))))) : Infinity;
        if (ok && fall <= LANDING_BANK_M) cuts = keepColumns(candidates.map(f => f * width), rows, LANDING_TOLERANCE_M).map(i => candidates[i]);
      }
      const landing = cuts.length > 2;
      // A fused viaduct deck follows a measured surface with crossfall. 6 m bands
      // keep its tread within a centimetre or two of that surface, under the
      // markings drawn 3 cm above it.
      const uniform = !!run.deckWeight || (!!deckSurface && !landing);
      const bands = run.deckWeight ? 2 * Math.ceil(width / 6) : uniform ? Math.ceil(width / 6) : cuts.length - 1;
      mainDeck = true;
      for (let i = 0; i < bands; i++) {
        const [l, r] = uniform ? [.5 - i/bands, .5 - (i+1)/bands] : [cuts[i], cuts[i + 1]];
        yield* strip(width * l, width * r, DECK_LIFT, color,
          walkway ? .4 : .95, false, false, i === 0, i+1 === bands, landing ? nearLanding : undefined);
      }
      if (landing) yield* strip(width * .5, -width * .5, DECK_LIFT, color, walkway ? .4 : .95, false, false, true, true, s => !nearLanding(s));
      mainDeck = false;
      // Each attached sidewalk (sidewalk-decks.ts): a band of this deck beyond its edge where the mapped
      // sidewalk runs beside it, on the same tread, with the outer parapet.
      for (const walk of attachedWalks ?? []) {
        const inner = walk.side * width * .5, outer = walk.side * (width * .5 + walk.band);
        const beside = (st: number) => inBand(walk, ownerStart + st);
        if (walk.side > 0) yield* strip(outer, inner, DECK_LIFT, PAL.sidewalk, .95, false, false, true, false, beside);
        else yield* strip(inner, outer, DECK_LIFT, PAL.sidewalk, .95, false, false, false, true, beside);
      }
      // Each ribbon sidewalk band: beyond the deck's edge on that side, as wide as the sidewalk is
      // out (smoothly, ribbon-sidewalks.ts), with the parapet on its outer edge.
      for (const walk of ribbonBands ?? []) {
        const edge = walk.side * width * .5;
        const offsetsAt = (st: number): [number, number] | null => {
          const w = walk.at(rs(st));
          return w === null ? null : walk.side > 0 ? [edge + w, edge] : [edge, edge - w];
        };
        if (walk.side > 0) yield* strip(edge, edge, DECK_LIFT, PAL.sidewalk, .95, false, false, true, false, undefined, undefined, offsetsAt, true);
        else yield* strip(edge, edge, DECK_LIFT, PAL.sidewalk, .95, false, false, false, true, undefined, undefined, offsetsAt, true);
      }
      // A deck over the Leonard Tate opening (sweet-auburn-transport.ts) can sit on
      // the misclassified freeway roof the board keeps beside the street. Lower the
      // drawn ground under its full width to just below the slab so terrain never
      // shows through. Straight runs share one ring.
      if (run.yieldsGround && profile && !walkway) deckYields.push(...deckFootprintYields());
      function deckFootprintYields(): GroundYield[] {
        const edge = (st: number) => [-.5, .5].map(f => {
          const [px, pz] = lateral(st, f * width * taper(st));
          const x = THREE.MathUtils.clamp(px, bounds.minX, bounds.maxX), z = THREE.MathUtils.clamp(pz, bounds.minZ, bounds.maxZ);
          const vertex = line.vertexAt(st), index = Math.min(Math.floor(vertex), profile!.length - 2);
          const own = profile![index] + (profile![index+1]-profile![index])*(vertex-index);
          return [x, z, (deckSurface?.(x, z) ?? own) - sceneZero] as const;
        });
        const rows = stations.filter((st, k) => k === 0 || st !== stations[k-1]).map(edge);
        type Row = (typeof rows)[number];
        type Open = { rows: Row[]; floor: number };
        const out: GroundYield[] = [];
        let open: Open | null = null as Open | null;
        const straight = (pts: Row[number][]) => pts.slice(1, -1).every(([x, z]) =>
          segDist(x, z, [pts[0][0], pts[0][1]], [pts.at(-1)![0], pts.at(-1)![1]]) < .05);
        const close = () => {
          if (open && open.rows.length > 1) {
            const first = open.rows[0], last = open.rows.at(-1)!, floorY: number = open.floor;
            out.push({ ring: [first[0], last[0], last[1], first[1]].map(([x, z]) => [x, z] as [number, number]), floor: () => floorY });
          }
          open = null;
        };
        for (let k = 1; k < rows.length; k++) {
          const quad = [rows[k-1][0], rows[k-1][1], rows[k][1], rows[k][0]];
          if (quad.some(p => !Number.isFinite(p[2]))) { close(); continue; }
          // Just under the tread: only ground that would show through it is lowered,
          // never a trench under a deck that rests on its fill.
          const floorY = Math.min(...quad.map(p => p[2])) + DECK_LIFT - .05;
          // A yield only lowers ground above its floor, so every station over the roof
          // carries one: a hump between the 5 m ground nodes can rise through the tread
          // while all four corners stay below it.
          if (!quad.some(([x, z]) => run.yieldsGround!(x, z))) { close(); continue; }
          if (open) {
            const next: Open = { rows: [...open.rows, rows[k]], floor: Math.min(open.floor, floorY) };
            if (straight(next.rows.map(r => r[0])) && straight(next.rows.map(r => r[1])) && Math.abs(open.floor - floorY) < .15) { open = next; continue; }
            close();
          }
          open = { rows: [rows[k-1], rows[k]], floor: floorY };
        }
        close();
        // Only convex rings with real area: coincident stations make slivers.
        return out.filter(({ ring }) => {
          const turns = ring.map(([x0, z0], i) => {
            const [x1, z1] = ring[(i+1)%4], [x2, z2] = ring[(i+2)%4];
            return (x1-x0)*(z2-z1)-(z1-z0)*(x2-x1);
          });
          return turns.every(t => t > 1e-4) || turns.every(t => t < -1e-4);
        });
      }
      if (roadTop.length) roadTreads.set(owner, [...(roadTreads.get(owner) ?? []), ...roadTop]);
      if (ribbon) {
        for (let i=0;i<=ribbon.lanes;i++) {
          const offset=travelWidth*(.5-i/ribbon.lanes);
          const edge = i === 0 ? 'inner' : i === ribbon.lanes ? 'outer' : null;
          if (!edge) { yield* strip(offset+.14,offset-.14,.15,PAL.lineWhite,0,false,true); continue; }
          // An edge shared with a merge or diverge sibling: the owner dashes it, the other
          // branch leaves it to the owner (connector-corridor, one surface owner).
          const at0 = alongOn(ribbon, start).s;
          const flag = (s: number) => joinedAt(ribbon, at0 + s, edge);
          const shared = ribbon.rows.some(row => row.joined?.[edge]);
          // Where another deck covers this one's start, its edge lines begin past that (linesFrom).
          const from = run.linesFrom ? Math.hypot(run.linesFrom[0] - run.pts[0][0], run.linesFrom[1] - run.pts[0][1]) : 0;
          // Where the deck beside covers its edge, the line runs just inside that deck's edge.
          const beside = edge === 'outer' && run.coveredBeyond ? (s: number): [number, number] => {
            const p = line.at(s), row = sectionAt(ribbon, alongOn(ribbon, [p.x, p.z]).s), at = crossing(row);
            const w = Math.hypot(row.outer[0]-row.inner[0], row.outer[1]-row.inner[1]) || 1;
            const mid = at === null ? offset : Math.max(offset, (.5 - at) * travelWidth + .31 * travelWidth / w);
            return [mid + .14, mid - .14];
          } : undefined;
          yield* strip(offset+.14,offset-.14,.15,i===0 && !ribbon.link ? PAL.lineYellow : PAL.lineWhite,0,false,false,true,true,
            shared || from ? s => s >= from && !(shared && flag(s)) : undefined, undefined, beside);
          if (shared) yield* strip(offset+.14,offset-.14,.15,PAL.lineWhite,0,false,false,true,true,s => flag(s) === 'dash' && s % 12 < 3 && Math.floor(s / 12) * 12 + 3 <= line.length + 1e-6);
        }
        // A lane taper on a deck (connector-corridor TAPER_M) paints its opening lane's line the way
        // connector-paint does at grade: straight from the opening edge, or from the middle.
        if (ribbon.rows.some(row => row.added)) {
          const at0 = alongOn(ribbon, start).s;
          yield* strip(.14, -.14, .15, PAL.lineWhite, 0, false, true, true, true, undefined, (s: number) => {
            const row = ribbon.rows[Math.max(0, ribbon.rows.findIndex(q => q.s > at0 + s) - 1)];
            const a = row?.added;
            if (!a) return null;
            const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) || 1;
            let f: number | null;
            if (a.split) f = w >= 6 ? 0.5 : null;
            // The added lane's line is the old edge of the lanes (lateral keeps a taper row's
            // section before widening), its stripe ADDED_LINE_M inside it, clear of the edge band, until the added width closes.
            else { const m = a.outer ?? a.inner ?? 0; f = m < 0.3 ? null : a.outer !== undefined ? 1 - ADDED_LINE_M / travelWidth : ADDED_LINE_M / travelWidth; }
            return f === null ? null : (0.5 - f) * travelWidth;
          });
        }
      } else if (run.crossSection) {
        const { lanes, opposing } = run.crossSection;
        // Inventory lanes end where the taper would squeeze them below 2.5 m.
        // The mapped street's own centre line takes over at the toe.
        const paint = (s: number) => width * taper(s) / lanes >= 2.5;
        for (let lane=1; lane<lanes; lane++) {
          const off = width * (.5 - lane/lanes);
          const center = lane === opposing;
          yield* strip(off+.09,off-.09,.15,center ? PAL.lineYellow : PAL.lineWhite,0,false,!center,true,true,st => paint(st) && !onMate(run, ...lateral(st, off * taper(st)), .3, true));
        }
      } else if (!walkway && width >= 9) yield* strip(.1, -.1, .15, PAL.lineYellow, 0, false, false, true, true, mergeMates.has(run) ? st => !onMate(run, ...lateral(st, 0), .3, true) : undefined);
    }
  }

  // The draw phase, skipped by a replayed bake (which fills these from the bake instead).
  let sharedDecks: Set<TransportRun> = new Set(), junctionRuns: TransportRun[] = [];
  const junctionWidths = new Map<TransportRun, number>();
  // Triangles of ways that have moved onto one of the Gulch slab's road ramps (slab.ts).
  const rampCopies: [number, number][] = [];
  // Garage decks stay visible under the street, right up to their endpoints.
  const garageFaces = new Set<number>();
  let roadTriangles = 0;
  let medianTriangles = 0;
  // Read by draw() for roads drawn after the junction decks.
  let sharedPositions = new THREE.Float32BufferAttribute([], 3);
  const junctionNodes = new Map<string,TransportRun[]>();
  const underSlab = slabApplies(grid.manifest);
  let gulch = underSlab && !replay ? gulchArms(data.roads, !!cut) : undefined;
  if (!replay) {
  yield 'transport junctions';
  sharedDecks = drawStreetBridges(city, grid.manifest.vertical.sceneZeroNavd88M, terrainGround, structures, roadTreads, mouths);
  yield 'transport street bridges';
  drawKendedaWalk(city, sceneZero, terrainGround, structures, roadTreads, sharedDecks);
  drawClaraMeerBridge(city, sceneZero, terrainGround, structures, roadTreads, sharedDecks);
  drawFourthWardPark(city, terrainGround, structures);
  drawEastTrail(city, terrainGround, structures);
  yield 'transport park decks';
  const landWalks = new Map<TransportRun,P2[][]>();
  junctionRuns = drawJunctionDecks(city, grid.manifest.vertical.sceneZeroNavd88M, structures, roadTreads, junctionWidths, landWalks);
  for (const run of junctionRuns) sharedDecks.add(run);
  yield 'transport junctions';
  sharedPositions = new THREE.Float32BufferAttribute(structures.pos,3);
  for(const run of sharedDecks) if(run.cls==='secondary' || run.cls==='tertiary') {
    for(const p of run.pts) {
      const key=p.join(',');
      junctionNodes.set(key,[...(junctionNodes.get(key)??[]),run]);
    }
  }
  drawSeventeenthStreet(city, sceneZero, (x,z) => {
    const h = grid.sample(x,z);
    return h === null ? null : h-sceneZero;
  }, seventeenth, roadTreads, bridgeRuns, terrainGround.footingTerrain);
  yield 'transport 17th street';
  for(const [owner,parts] of landWalks) for(const pts of parts) { yield* draw({...owner,pts,kind:"ground"},"road",owner); yield 'transport walk'; }
  // Owners before branches: a merge or diverge's branch deck follows its owner's drawn tread in the
  // zone (zoneOffset), so every owner is drawn first.
  const isBranch = (r: TransportRun) => r.cls === 'motorway' && r.pts.length > 1 && !!matchRibbon(r.pts[0], r.pts[1], r.sub === 'link')?.rows.some(q => q.joined?.inner === 'none' || q.joined?.outer === 'none');
  const deckOrder = [...data.roads.filter(r => !isBranch(r)), ...data.roads.filter(isBranch)];
  {
    const walkwayRun = (r: TransportRun) => ['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(r.cls);
    const ribbonDeck = (r: TransportRun) => r.cls === 'motorway' && !!matchRibbon(r.pts[0], r.pts[1], r.sub === 'link');
    // An unprofiled deck cut at both ends (board edges, or joints to other unsurveyed decks, exactly as
    // draw() decides) isn't drawn: it can't take in a sidewalk.
    const onEdge = ([x, z]: readonly number[]) => x === bounds.minX || x === bounds.maxX || z === bounds.minZ || z === bounds.maxZ;
    const cutBothEnds = (r: TransportRun) => {
      const a = r.pts[0], e = r.pts[r.pts.length - 1], ja = deckJoins(a, r, r), je = deckJoins(e, r, r);
      return (onEdge(a) || (ja && !je && !onEdge(e))) && (onEdge(e) || (je && !ja && !onEdge(a)));
    };
    const drawable = deckOrder.filter(r => r.kind === 'bridge' && r.pts.length > 1 && !r.replaced && !r.drawTread &&
      !gulch?.owners.has(r) && !sharedDecks.has(r) && !bridgeRuns.has(r) && (!walkwayRun(r) || pedestrianDeck(r)) &&
      !ribbonDeck(r) && !(!r.deckNavd88M && cutBothEnds(r)));
    const why = import.meta.env.DEV ? new Map<TransportRun, Record<string, number>>() : undefined;
    const reserved = gulch?.walks;
    sidewalks = attachSidewalks(reserved ? data.roads.filter(r => !reserved.has(r)) : data.roads, drawable,
      r => (r.crossSection?.width ?? (sidepaths.has(r) ? pathWidth : eastTrail(city, r) ? TRAIL_DECK_WIDTH : roadWidth(r))) / 2, why);
    // Each ribbon's deck runs on this board, as station intervals: a band is drawn only on them.
    const deckSpans = new Map<Ribbon, [number, number][]>();
    for (const run of data.roads.filter(ribbonDeck)) {
      const r = matchRibbon(run.pts[0], run.pts[1], run.sub === 'link');
      if (!r) continue;
      const a = alongOn(r, run.pts[0] as P2).s, e = alongOn(r, run.pts[run.pts.length - 1] as P2).s;
      deckSpans.set(r, [...(deckSpans.get(r) ?? []), [Math.min(a, e), Math.max(a, e)]]);
    }
    ribbonWalks = ribbonSidewalks(data.roads.filter(r => !sidewalks.attached.has(r)), [...deckSpans.keys()], r => (r.lanes * 3.55 + (r.link ? 1.4 : 3.6)) / 2,
      (r, s) => !!deckSpans.get(r)?.some(([a, e]) => s >= a - 0.5 && s <= e + 0.5));
    for (const walk of ribbonWalks.absorbed) sidewalks.attached.add(walk);
    if (import.meta.env.DEV) (globalThis as { __sidewalkDecks?: unknown[] }).__sidewalkDecks = [
      ...((globalThis as { __sidewalkDecks?: unknown[] }).__sidewalkDecks ?? []),
      { board: String((city as { name?: string }).name), merged: sidewalks.attached.size, notMerged: sidewalks.notMerged.map(r => r.pts[0]),
        // Dev: for each sidewalk not merged, the nearest road deck and why it isn't drawable.
        why: sidewalks.notMerged.map(w => {
          const m = new Line(w.pts).at(new Line(w.pts).length / 2);
          let best: TransportRun | undefined, bd = Infinity;
          for (const r of deckOrder) if (r.kind === 'bridge' && r.pts.length > 1 && !walkwayRun(r)) {
            for (const q of r.pts) { const d = Math.hypot(q[0] - m.x, q[1] - m.z); if (d < bd) { bd = d; best = r; } }
          }
          return { at: [Math.round(m.x), Math.round(m.z)], road: best?.name ?? best?.cls, samples: why?.get(w), shared: best ? sharedDecks.has(best) : null,
            bridgeRun: best ? bridgeRuns.has(best) : null, tread: !!best?.drawTread, ribbon: best ? ribbonDeck(best) : null, drawable: best ? drawable.includes(best) : null };
        }),
        mergedAt: [...sidewalks.attached].map(r => { const l = new Line(r.pts); const p = l.at(l.length / 2); return [Math.round(p.x), Math.round(p.z), Math.round(l.length)]; }) }];
  }
  yield 'transport sidewalk plan';
  for (const road of deckOrder) {
    if (gulch?.owners.has(road) && !gulch.cuts.has(road)) continue;
    if (sharedDecks.has(road) || bridgeRuns.has(road) || sidewalks.attached.has(road)) continue;
    if (road.kind !== 'bridge' || road.pts.length < 2) continue;
    if (underSlab && plazaCrossing(road) && road.pts.every(p => slabAt(...p) !== null)) {
      sharedDecks.add(road);
      roadTreads.set(road, []); // Use slabTread on both the fresh and replayed drawing.
      continue;
    }
    if (road.drawTread) {
      const { drawTread } = road;
      roadTreads.set(road, drawTread.steps ? yield* drawTread.steps(structures, sceneZero, terrainGround) : drawTread(structures, sceneZero, terrainGround));
      yield 'source-fitted road';
      continue;
    }
    const first = structures.pos.length / 9;
    // Lidar spans may cross a junction internal to one OSM way. Give each
    // carriageway piece its own width and keep the original deck lookup key.
    let from = 0;
    for (let i=1; i<road.pts.length-1; i++) {
      const junction = !road.deckNavd88M && surfaceJunctions.has(road.pts[i].join(','));
      const changesRibbon = road.cls === 'motorway' &&
        matchRibbon(road.pts[i-1],road.pts[i],road.sub==='link') !== matchRibbon(road.pts[i],road.pts[i+1],road.sub==='link');
      // A surface way ending on a shared interior vertex joins the tread there.
      if (junction || changesRibbon) {
        yield* draw({...road,pts:road.pts.slice(from,i+1),deckNavd88M:road.deckNavd88M?.slice(from,i+1),deckWeight:road.deckWeight?.slice(from,i+1)},'road',road);
        from=i;
      }
    }
    yield* draw(from ? {...road,pts:road.pts.slice(from),deckNavd88M:road.deckNavd88M?.slice(from),deckWeight:road.deckWeight?.slice(from)} : road,'road',road);
    if (underSlab && lowerService(road)) {
      for (let t = first; t < structures.pos.length / 9; t++) garageFaces.add(t);
    } else if (underSlab && movedToRamp(road.pts)) rampCopies.push([first, structures.pos.length / 9]);
    yield 'transport bridge ' + road.cls;
  }
  // Register after the original profiles are solved. A lower approach
  // sharing a node in plan must not inherit an upper support.
  if (gulch) {
    gulch.draw(structures, sceneZero, terrainGround, roadTreads, deckYields, farDrop, buriedFaces);
    for (const run of gulch.owners) sharedDecks.add(run);
    for (const run of gulch.walks) sidewalks.attached.add(run);
    gulch = undefined;
    yield 'Gulch streets';
  }
  // A merged sidewalk's stretches off any road deck: decks of their own, as before (sidewalk-decks.ts).
  for (const rest of sidewalks.remainders) { yield* draw(rest, 'road', rest); yield 'transport sidewalk'; }
  // Clip the barriers and exposed slab sides against the full paved union.
  // Using the drawn rows also follows the shared transverse row at the toe.
  // Each tread's plan box, taken once: East S8 puts 2,193 faces against 1,624 treads, which in one
  // step held a phone's frame for about a second (docs/plans/row-seams.md).
  const forkBoxes = forkTreads.map(({ ring: [p, q, r] }) => [Math.min(p[0], q[0], r[0]), Math.max(p[0], q[0], r[0]),
    Math.min(p[1], q[1], r[1]), Math.max(p[1], q[1], r[1])]);
  let clipped = 0;
  for (const { owner, quad: [a, b, c, d], wall, nearOnly } of forkFaces) {
    if (++clipped % 64 === 0) yield 'transport forks';
    const xs = [a[0], b[0], c[0], d[0]], zs = [a[2], b[2], c[2], d[2]];
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    let faces = [[a, b, c], [a, c, d]];
    for (let i = 0; i < forkTreads.length; i++) {
      const box = forkBoxes[i];
      if (box[1] < minX || box[0] > maxX || box[3] < minZ || box[2] > maxZ) continue;
      const deck = forkTreads[i], ring = deck.ring;
      // The fascia sits on its own edge; only a neighbouring tread can hide it.
      if (!wall && deck.owner === owner) continue;
      const outside: number[][][] = [];
      for (const [p, q, r] of faces) cutOut(p, q, r, ring, (u, v, w) => {
        const ux = v[0] - u[0], uy = v[1] - u[1], uz = v[2] - u[2];
        const vx = w[0] - u[0], vy = w[1] - u[1], vz = w[2] - u[2];
        // Adjacent clipping triangles can leave degenerate boundary slivers.
        if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-6) outside.push([u, v, w]);
      });
      faces = outside;
      if (!faces.length) break;
    }
    for (const [p, q, r] of faces) {
      if (nearOnly) farDrop.add(structures.pos.length / 9);
      structures.tri(p, q, r, wall ? PAL.concrete : PAL.concreteDark);
    }
  }
  // The road decks' triangles end here: the ones the Gulch slab may cover (slab.ts).
  if (city.roads.some(r => r.cls === 'motorway') || deckRuns.size) {
    const footing = terrainGround.footingTerrain;
    const bare = footing?.sampleScene ? (x: number, z: number) => footing.sampleScene!(x, z) : terrainGround;
    const start = structures.pos.length;
    yield* drawFreewayMediansSteps(bounds, bare, medianDeckAt, structures);
    medianTriangles = (structures.pos.length - start) / 9;
  }
  yield 'transport medians';
  roadTriangles = structures.pos.length / 9;
  for (const r of data.rail) if (!r.replaced) { yield* draw(r, r.cls === 'tram' ? 'tram' : 'freight'); yield 'transport rail'; }
  for (const { st, deck, surface } of railDecks) drawRailDeck((a, b, c, d, color) => structures.quad(a, b, c, d, color), st, { ...deck, surface }, PAL.concrete, PAL.concreteDark,
    (x, z) => { const y = grid.sample(x, z); return y !== null && Number.isFinite(y) ? y - sceneZero : null; });
  yield 'transport rail decks';
  // Elevated gores (Sam's A5; road kit primitive 5): where a merge or diverge between two decks
  // parts, the wedge up to a lane apart is deck, at the two decks' surveyed levels, with chevrons.
  {
    const deckGores = new Set<string>();
    const level = (g: (typeof gores)[number], p: P2) => {
      let best: number | null = null;
      for (const r of [g.left, g.right]) for (const q of deckRuns.get(r) ?? []) {
        const v = nearestLevel(q, p[0], p[1]);
        if (v && v.d < 12) best = best === null ? v.y : Math.max(best, v.y);
      }
      return best;
    };
    const up = (a: number[], b: number[], c: number[]) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
    const quad = (a: number[], b: number[], c: number[], d: number[], color: string) => up(a, b, c) ? structures.quad(a, b, c, d, color) : structures.quad(a, d, c, b, color);
    for (const g of devOff('nogore') ? [] : gores) {
      if (g.left.kind !== 'bridge' || g.right.kind !== 'bridge') continue;
      if (!g.ring.some(([x, z]) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ)) continue;
      const n = g.ring.length / 2;
      const rows: number[][][] = [];
      // The decks' shoulders reach into the wedge: it starts beyond them, where the travel edges are
      // farther apart than both shoulders, and is inset by each.
      const sa = deckShoulder(g.left), sb = deckShoulder(g.right);
      for (let i = 0; i < n; i++) {
        const a0 = g.ring[i], b0 = g.ring[g.ring.length - 1 - i], d = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
        if (d <= sa + sb + 0.2) { if (rows.length) break; continue; }
        const ux = (b0[0] - a0[0]) / d, uz = (b0[1] - a0[1]) / d;
        const a: P2 = [a0[0] + ux * sa, a0[1] + uz * sa], b: P2 = [b0[0] - ux * sb, b0[1] - uz * sb];
        // Each side sits where its deck is drawn: the owner at its level; the branch (the side whose
        // rows join the other in the zone) follows the owner ZONE_UNDER_M under it at the nose and
        // departs to its own level over ZONE_FADE_M, as zone following draws it.
        const own = (r: Ribbon, p: P2) => { let best: { y: number; d: number } | null = null; for (const q of deckRuns.get(r) ?? []) { const v = nearestLevel(q, p[0], p[1]); if (v && v.d < 12 && (!best || v.d < best.d)) best = v; } return best?.y ?? null; };
        const branch = (r: Ribbon) => r.rows.some(q => q.joined?.inner === 'none' || q.joined?.outer === 'none');
        const along = Math.hypot(a0[0] - g.ring[0][0], a0[1] - g.ring[0][1]), w = Math.min(1, along / ZONE_FADE_M);
        const la = own(g.left, a), lb = own(g.right, b);
        const side = (mine: number | null, other: number | null, r: Ribbon) => mine === null ? null : other !== null && branch(r) && !climbingRibbons.has(r) ? other - ZONE_UNDER_M + w * (mine - other + ZONE_UNDER_M) : mine;
        const ya = side(la, lb, g.left) ?? level(g, a), yb = side(lb, la, g.right) ?? level(g, b);
        if (ya === null || yb === null) { rows.length = 0; break; }
        rows.push([[a[0], ya - sceneZero + DECK_LIFT, a[1]], [b[0], yb - sceneZero + DECK_LIFT, b[1]]]);
      }
      if (rows.length < 2) continue;
      for (let i = 1; i < rows.length; i++) quad(rows[i - 1][0], rows[i][0], rows[i][1], rows[i - 1][1], PAL.asphaltHwy);
      // Chevrons: a bar from the minor edge to the owner edge one row on, every other row.
      const lift = (p: number[]) => [p[0], p[1] + .03, p[2]];
      for (let i = 0; i + 1 < rows.length; i += 2) {
        const p = lift(rows[i][0]), q = lift(rows[i + 1][1]);
        const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * .15, nz = dx / l * .15;
        quad([p[0] - nx, p[1], p[2] - nz], [p[0] + nx, p[1], p[2] + nz], [q[0] + nx, q[1], q[2] + nz], [q[0] - nx, q[1], q[2] - nz], PAL.lineWhite);
      }
      deckGores.add(g.joint);
    }
    if (import.meta.env.DEV && deckGores.size) paintedGores.set(String((city as { name?: string }).name) + '#decks', deckGores);
  }
  if (extra) {
    yield 'transport gores';
    const steps = extra(structures);
    if (steps) yield* steps;
    yield 'transport extra';
  }
  } else {
    const run = (i: number) => { const r = data.roads[i]; if (!r) throw Error(`baked transport: no road ${i}`); return r; };
    for (const [i, steps] of replay.roadTreads) { let at = 0; roadTreads.set(run(i), Array.from(steps, d => at = (at + d) | 0)); }
    for (const i of replay.bridgeRuns) bridgeRuns.add(run(i));
    for (const i of replay.sharedDecks) sharedDecks.add(run(i));
    junctionRuns = replay.junctionRuns.map(run);
    for (const [i, w] of replay.junctionWidths) junctionWidths.set(run(i), w);
    for (const i of replay.attached) sidewalks.attached.add(run(i));
    let q = 0;
    for (const n of replay.ballastRuns) {
      const quads: BallastQuad[] = [];
      for (let k = 0; k < n; k++, q += 12) {
        const b = replay.ballast;
        quads.push([[b[q], b[q + 1], b[q + 2]], [b[q + 3], b[q + 4], b[q + 5]], [b[q + 6], b[q + 7], b[q + 8]], [b[q + 9], b[q + 10], b[q + 11]]]);
      }
      ballastRuns.push(quads);
    }
    const yieldOf = ([ring, floorY]: [number[], number]): GroundYield => {
      const pts: [number, number][] = [];
      for (let k = 0; k < ring.length; k += 2) pts.push([ring[k], ring[k + 1]]);
      return { ring: pts, floor: () => floorY };
    };
    footbridgeYields.push(...replay.footbridgeYields.map(yieldOf));
    deckYields.push(...replay.deckYields.map(yieldOf));
    let f = 0;
    for (const n of replay.freightTreadRuns) {
      const tread: FreightTreadPoint[] = [];
      for (let k = 0; k < n; k++, f += 4) { const t = replay.freightTreads; tread.push({ s: t[f], position: new THREE.Vector3(t[f + 1], t[f + 2], t[f + 3]) }); }
      freightTreads.push(tread);
    }
  }
  // Every yield comes before the meshes: a build dropped at one has nothing to free.
  const cutting = yield* cuttingYieldsSteps(ballastRuns, (x, z) => terrainGround(x, z), carvable);
  // Only the first builder may yield during ordering. No far form is registered yet.
  yield 'transport meshes';
  const map = freightTexture();
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[] = [];
  const bridgeNight = { value: 0 };
  let farKeep = 0;
  const bakedMeshes: BakedTransportMesh[] = [];
  for (const [builder, name] of [[structures, 'Decks and embedded rails'], [seventeenth, '17th Street Bridge'], [freight, 'Freight track']] as const) {
    const baked = replay?.meshes.find(m => m.name === name);
    if (replay ? !baked : !builder.pos.length) continue;
    const geometry = baked ? bakedGeometry(baked) : builder.geometry({ byteNormals: true });
    const isFreight = builder === freight;
    let covered: number[] = [];
    const moved = new Set<number>();
    if (baked?.farKeep !== undefined) farKeep = baked.farKeep;
    if (builder === structures && !baked) {
      const marking = colourDrop(geometry, [PAL.lineWhite, PAL.lineYellow]);
      let ordered;
      try {
        const order = orderForFarSteps(geometry, t => farDrop.has(t) || marking(t));
        ordered = isR16Ground(grid.manifest.bounds) ? yield* order : runSync(order);
      } finally {
        if (!ordered) { geometry.dispose(); map.dispose(); }
      }
      const { keep, newOfOld } = ordered;
      farKeep = keep;
      if (underSlab) for (let t = 0; t < roadTriangles; t++) {
        if (!garageFaces.has(t)) covered.push(newOfOld[t]);
      }
      for (const [from, to] of rampCopies) for (let t = from; t < to; t++) moved.add(newOfOld[t]);
      // deckAt and the ground audit index triangles by their first vertex.
      const remap = (i: number) => 3 * newOfOld[i / 3];
      for (const [run, list] of roadTreads) if (!bridgeRuns.has(run)) roadTreads.set(run, list.map(remap));
      if (buriedFaces) {
        const moved = [...buriedFaces].map(remap);
        buriedFaces.clear();
        for (const i of moved) buriedFaces.add(i);
      }
    }
    const drawnPositions = geometry.getAttribute('position') as THREE.BufferAttribute;
    // A baked mesh the slab hid parts of: the drawn positions, and the whole deck that heights read.
    const whole = baked?.whole ? new THREE.BufferAttribute(baked.whole, 3) : drawnPositions;
    if (builder === seventeenth) bridgePositions = whole;
    if (builder === structures) {
      structurePositions = whole;
      if (baked?.whole) {
        // Most runs can sample the drawn mesh directly. Copy just the
        // runs with a collapsed tread, keeping their triangle order.
        structurePositions = drawnPositions;
        const drawn = baked.pos, source = baked.whole;
        for (const [run, list] of roadTreads) {
          if (bridgeRuns.has(run) || !list.some(i => {
            // Collapse leaves vertex one untouched.
            for (let k = 3 * i + 3; k < 3 * i + 9; k++) if (drawn[k] !== source[k]) return true;
            return false;
          })) continue;
          const treads = new Float32Array(list.length * 9);
          for (let j = 0; j < list.length; j++) {
            const start = list[j] * 3;
            for (let k = 0; k < 9; k++) treads[9 * j + k] = source[start + k];
            list[j] = j * 3;
          }
          underDeck.set(run, new THREE.BufferAttribute(treads, 3));
        }
      }
    }
    // Drawn without them; deck heights still read the whole deck (structurePositions).
    if (covered.length) geometry.setAttribute('position', hideCovered(whole, covered, (x, z) => terrainGround(x, z), moved));
    if (!baked) {
      // Colours to bytes after the far ordering, which compares exact floats. Positions stay float:
      // the deck heights and the slab compare them exactly.
      compactAttributes(geometry);
      if (isFreight) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    }
    if (bake?.record) {
      const array = (n: string) => geometry.getAttribute(n)?.array;
      const pos = array('position') as Float32Array, color = array('color'), normal = array('normal');
      // Adoption makes byte face normals again (bakedGeometry): only those can be left out.
      if (!(color instanceof Uint8Array) || !(normal instanceof Int8Array)) throw Error(`transport bake: ${name} colours or normals are not bytes (?perf&pack=off?)`);
      bakedMeshes.push({ name, pos, whole: covered.length ? whole.array as Float32Array : undefined, color,
        uv: isFreight ? array('uv') as Float32Array : undefined, farKeep: builder === structures ? farKeep : undefined });
    }
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide,
      map: isFreight ? map : null, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    if (builder === seventeenth) {
      // Contractor night photographs show lit steel and pier faces. Fill the
      // vertex colours locally without adding point lights to the whole City.
      material.onBeforeCompile = shader => {
        shader.uniforms.bridgeNight = bridgeNight;
        shader.vertexShader = 'varying float bridgeSpill;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `#include <begin_vertex>
          float bankFade = smoothstep(-207.0,-167.0,position.x) * (1.0-smoothstep(112.0,136.0,position.x));
          float pierDistance = min(min(abs(position.x+135.0), abs(position.x+75.0)),
            min(abs(position.x+22.0),min(abs(position.x-26.0),abs(position.x-62.0))));
          float pool = mix(.35,1.0,1.0-smoothstep(1.5,16.0,pierDistance));
          float nearSpan = 1.0-smoothstep(20.0,36.0,abs(position.z+4192.0+.30*position.x));
          bridgeSpill = (1.0-.77*abs(normal.y)) * bankFade * pool * nearSpan;`);
        shader.fragmentShader = 'uniform float bridgeNight; varying float bridgeSpill;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          'outgoingLight += diffuseColor.rgb * vec3(.54, .40, .25) * bridgeNight * bridgeSpill;\n#include <opaque_fragment>');
      };
    }
    const mesh = new THREE.Mesh(geometry, material);
    if (builder === structures && buriedFaces) mesh.userData.groundAuditBuriedFaces = buriedFaces;
    // For the road lint (road-lint.ts): the positions of the triangles the slab shrank to a point.
    if (import.meta.env.DEV && (covered.length || baked?.whole)) mesh.userData.drawnFrom = whole;
    mesh.name = name;
    mesh.castShadow = !isFreight; // The structural batch also contains the freight deck undersides.
    mesh.receiveShadow = true;
    if (builder === structures) registerFar(mesh, farKeep, { shadow: 'always' });
    group.add(mesh);
    meshes.push(mesh);
  }
  cutting.push(...footbridgeYields, ...deckYields.filter(y => y.ring.every(([x, z]) =>
    x >= carvable.minX && x <= carvable.maxX && z >= carvable.minZ && z <= carvable.maxZ)));
  // The mesh attributes now own their copies. Drop build-time arrays held by the transport closures.
  const hasBridge = replay ? replay.meshes.some(m => m.name === '17th Street Bridge') : seventeenth.vertices > 0;
  if (bake?.record) {
    const index = new Map(data.roads.map((r, i) => [r, i]));
    // Only runs of data.roads: deckAt and the piers never ask after a sidewalk remainder's own key.
    const ids = (runs: Iterable<TransportRun>) => [...runs].flatMap(r => index.has(r) ? [index.get(r)!] : []);
    const ring = (y: GroundYield): [number[], number] => [y.ring.flatMap(([x, z]) => [x, z]), y.floor(y.ring[0][0], y.ring[0][1])];
    bake.record({
      meshes: bakedMeshes,
      roadTreads: [...roadTreads].flatMap(([r, list]) => index.has(r) ? [[index.get(r)!, Int32Array.from(list, (v, k) => v - (k ? list[k - 1] : 0))] as [number, Int32Array]] : []),
      bridgeRuns: ids(bridgeRuns), sharedDecks: ids(sharedDecks), junctionRuns: ids(junctionRuns), attached: ids(sidewalks.attached),
      junctionWidths: [...junctionWidths].flatMap(([r, w]) => index.has(r) ? [[index.get(r)!, w] as [number, number]] : []),
      ballast: Float64Array.from(ballastRuns.flatMap(run => run.flatMap(q => q.flatMap(v => [v[0], v[1], v[2]])))), ballastRuns: ballastRuns.map(run => run.length),
      footbridgeYields: footbridgeYields.map(ring), deckYields: deckYields.map(ring),
      freightTreads: Float64Array.from(freightTreads.flatMap(t => t.flatMap(p => [p.s, p.position.x, p.position.y, p.position.z]))), freightTreadRuns: freightTreads.map(t => t.length),
    });
  }
  for (const builder of [structures, seventeenth, freight]) builder.release();
  uv.length = 0;
  // The far draw range now owns this decision. The height sampler needs only the
  // ordered vertex buffer and the tread index, so release the temporary face set.
  farDrop.clear();
  let disposed = false;
  // Piers and bents under every elevated road deck (terrain/piers.ts), drawn City-wide as one
  // instanced mesh. Midtown's measured decks keep their own bents (midtown-connector-piers.ts),
  // and 17th Street its surveyed ones.
  {
    const boardName = String((city as { name?: string }).name);
    const midtownBents = /^(midtown|brookwood)|^r16$/.test(boardName);
    const walkway = (r: TransportRun) => ['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(r.cls);
    const ribbonOf = (r: TransportRun) => r.cls === 'motorway' && r.pts.length > 1 ? matchRibbon(r.pts[0], r.pts[1], r.sub === 'link') : undefined;
    const decks: PierDeck[] = [];
    for (const run of data.roads) {
      if (run.kind !== 'bridge' || run.pts.length < 2 || run.replaced || run.ownSupports || bridgeRuns.has(run)) continue;
      if (sidewalks.attached.has(run) || (underSlab && sharedDecks.has(run) && (onGarageRoof(run) || plazaCrossing(run)))) continue;
      if (midtownBents && run.sourceAxis && run.deckNavd88M && !run.deckWeight && !walkway(run)) continue;
      const ribbon = ribbonOf(run);
      const half = junctionWidths.get(run);
      const widthM = sidewalks.fullWidth.get(run) ?? (half !== undefined ? 2 * half : ribbon
        ? ribbon.lanes * 3.55 + (ribbon.link ? 1.4 : 3.6) : walkway(run) ? 2.5 : deckWidthOf(run));
      const depthM = walkway(run) ? 0.4 : sharedDecks.has(run) ? (junctionRuns.includes(run) ? 0.85 : 0.8) : 0.95;
      // A separately solved landing can be shorter than the nominal span even
      // though its high end is a joint in mid-air. Give it a bent if the feet clear.
      const span = run.rampApproach ? Math.min(spanFor(run), new Line(run.pts).length / 2) : spanFor(run);
      decks.push({ run, deckAt: (x, z) => deckAt(x, z, run), depthM, widthM, span });
    }
    // Rail viaducts (rail-structures.ts): one pier line under each structure's deck, along its
    // centreline, as wide as its outline (the deck slab is 0.85 m deep under the track's 0.08 m).
    for (const { st, deck, surface } of railDecks) {
      const rows = deck.rows;
      if (rows.length < 2) continue;
      const centre = rows.map(r => [st.ox + st.dx * r.s - st.dz * (r.lo + r.hi) / 2, st.oz + st.dz * r.s + st.dx * (r.lo + r.hi) / 2] as P2);
      const widthM = rows.reduce((t, r) => t + (r.hi - r.lo), 0) / rows.length;
      const run: TransportRun = { kind: 'bridge', cls: 'standard_gauge', pts: centre };
      const inside = (x: number, z: number) => {
        const s = (x - st.ox) * st.dx + (z - st.oz) * st.dz, c = -(x - st.ox) * st.dz + (z - st.oz) * st.dx;
        const k = rows.findIndex(r => r.s >= s);
        if (k <= 0) return false;
        return c >= rows[k].lo && c <= rows[k].hi;
      };
      decks.push({ run, deckAt: (x, z) => (inside(x, z) ? surface(x, z) + 0.08 : null), depthM: 0.85, widthM, span: spanFor(run), anyFoot: widthM > 18 });
    }
    const groundRoads = city.roads.filter(r => !r.tunnel && !r.bridge && !(r.cls === 'motorway' && r.pts.length > 1 && matchRibbon(r.pts[0], r.pts[1], r.sub === 'link')));
    const lanes = new Map<PierDeck, ReadonlySet<Ribbon>>();
    let current: PierDeck | null = null;
    for (const d of decks) { const r = ribbonOf(d.run); lanes.set(d, new Set(r ? [r] : [])); }
    // A column never stands on another deck's tread beneath this one.
    // The decks whose plan box meets each deck's (grown 40 m): the only ones a column can stand on.
    const boxOfRun = (r: TransportRun) => { const xs = r.pts.map(p => p[0]), zs = r.pts.map(p => p[1]);
      return [Math.min(...xs) - 40, Math.max(...xs) + 40, Math.min(...zs) - 40, Math.max(...zs) + 40]; };
    // Every road deck is an obstacle, the surveyed ones that keep their own bents included.
    const obstacleDecks = data.roads.filter(r => r.kind === 'bridge' && r.pts.length > 1 && !r.replaced)
      .map(r => ({ run: r, deckAt: (x: number, z: number) => deckAt(x, z, r) }));
    const boxes = new Map<TransportRun, number[]>(obstacleDecks.map(d => [d.run, boxOfRun(d.run)]));
    const neighbours = new Map(decks.map(d => {
      const [a0, a1, b0, b1] = boxes.get(d.run) ?? boxOfRun(d.run);
      return [d, obstacleDecks.filter(o => { if (o.run === d.run) return false; const [c0, c1, e0, e1] = boxes.get(o.run)!; return c0 <= a1 && c1 >= a0 && e0 <= b1 && e1 >= b0; })];
    }));
    // The column's whole footprint (its corners, 0.3 m out, and its centre) stays off any deck
    // beneath this one (Codex round 2: the centre alone let an edge clip a lower deck).
    const onLowerDeck = (x: number, z: number, deck: PierDeck, dx: number, dz: number) => {
      const near = neighbours.get(deck)!;
      if (!near.length) return false;
      const own = deck.deckAt(x, z) ?? Infinity;
      const a = 0.6 + 0.3, b = 0.8 + 0.3;
      const pts: P2[] = [[x, z], ...[[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + dz * u + dx * v, z - dx * u + dz * v] as P2)];
      return near.some(o => pts.some(([px, pz]) => { const y = o.deckAt(px, pz); return y !== null && y < own - 1; }));
    };
    // Supports are scenery (no traffic or terrain reads them), so they are placed when the main
    // thread is idle, off the City's critical path to ready.
    // Capture only the flag. Capturing bake here would keep the uncut replay
    // mesh in the closure scope shared with deckAt for the life of the board.
    const leadPiers = bake?.leadPiers;
    const place = async () => {
      if (disposed) return;
      const obstacles = pierObstacles(groundRoads, (x, z) => inConnectorLanes(x, z, 1, current ? lanes.get(current) : undefined), data.rail.filter(r => r.kind === 'ground'));
      await breathe(0);
      if (disposed) return;
      const build = placePierSteps({ decks, ground: (x, z) => terrainGround(x, z), clear: (x, z, dx, dz, deck) => {
        current = deck;
        return obstacles(x, z, dx, dz, 0.6 + 1.2, 0.8 + 1.2) && !onLowerDeck(x, z, deck, dx, dz);
      } });
      // Idle callbacks can arrive with no time left. Let the browser paint between
      // batches, and publish only the complete set while this board is still mounted.
      let deadline = performance.now() + 5;
      let step = build.next();
      while (!step.done) {
        if (performance.now() >= deadline) {
          await breathe(0);
          if (disposed) return;
          deadline = performance.now() + 5;
        }
        step = build.next();
      }
      const supports = step.value;
      setPiers(city, supportMatrices(underSlab ? supports.filter(p => !slabCovers(p.x, p.top, p.z, (x, z) => terrainGround(x, z))) : supports), leadPiers);
    };
    deferIdle(() => {
      void place().catch(error => console.warn('City: bridge support placement failed', error));
    }, 4000);
  }
  if (import.meta.env.DEV) {
    const junctions = new Set(junctionRuns);
    builtTransports.set(city, { board: String((city as { name?: string }).name), roads: data.roads, rail: data.rail, deckAt, sceneZero, medianTriangles, medianDeckAt,
      source: run => junctions.has(run) ? 'junction' : sharedDecks.has(run) ? 'street-bridge' : bridgeRuns.has(run) ? 'seventeenth'
        : run.drawTread ? 'fitted' : run.deckNavd88M ? 'profiled' : 'inferred' });
  }
  return { group, freightTreads, deckAt, deckAtScan, clearOfFreight, cutting, structuralTier: 'illustrative',
    setNight: hasBridge ? factor => { bridgeNight.value = factor; } : undefined, dispose() {
    disposed = true;
    group.removeFromParent();
    builtTransports.delete(city);
    clearPiers(city);
    for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); }
    map.dispose();
    group.clear();
  } };
}

/**
 * Landing approaches for unsurveyed road decks. Where a mapped route passes under a
 * deck within its last seam, the deck must still clear it at the abutment. Instead
 * of plunging to the board, the deck keeps that height and the board street rises to
 * meet it on a bridge approach (bridge-approaches.ts), which traffic also follows.
 * Heights are inferred from the crossing's bare earth plus the same clearances.
 */
export function landingPortals(city: TerrainCity, bare: (x: number, z: number) => number | null, zero: number) {
  const data = city.terrainTransport;
  if (!data) return [];
  const { bounds } = city;
  const ends = new Map<string, number>();
  // A crossing can raise an end only within one seam plus the route's
  // radius along the bridge. Its straight-line distance is no greater.
  // Index whole ways in source order to preserve the ground sample order.
  let maxSeam = 0;
  for (const r of data.roads) if (r.kind === 'bridge') {
    for (const p of r.pts) {
      const key = p.join(',');
      ends.set(key, (ends.get(key) ?? 0) + 1);
    }
    maxSeam = Math.max(maxSeam, r.crossSection?.width ?? roadWidth(r));
  }
  if (!maxSeam) return [];
  const routes = new PlacementIndex<{ pts: P2[]; radius: number; clearance: number }>();
  for (const road of city.roads) {
    if (road.bridge || road.tunnel || road.pts.length < 2) continue;
    const radius = roadWidth(road) / 2, clearance = ['path','footway','steps','pedestrian','cycleway'].includes(road.cls) ? 2.5 : 5;
    routes.add({ pts: road.pts, radius, clearance }, road.pts, maxSeam + radius + 1e-6);
  }
  const portals: { edge: number[][]; direction: number[]; curbs: number[]; slope: number; landing: true; landingPoint: P2 }[] = [];
  for (const run of data.roads) {
    if (run.kind !== 'bridge' || run.deckNavd88M || run.deckWeight || run.pts.length < 2 || run.cls === 'motorway' ||
      ['footway', 'pedestrian', 'steps', 'path', 'cycleway'].includes(run.cls)) continue;
    const line = new Line(run.pts);
    const width = run.crossSection?.width ?? roadWidth(run), seam = Math.min(width, line.length / 2);
    for (const last of [false, true]) {
      const p = last ? run.pts.at(-1)! : run.pts[0];
      if (p[0] === bounds.minX || p[0] === bounds.maxX || p[1] === bounds.minZ || p[1] === bounds.maxZ) continue;
      if ((ends.get(p.join(',')) ?? 0) > 1) continue;
      const bank = bare(...p);
      if (bank === null) continue;
      let need = -Infinity;
      for (const { pts, radius, clearance } of routes.at(...p)) for (let j = 1; j < pts.length; j++) {
        const a = pts[j - 1], b = pts[j];
        for (let i = 1; i < run.pts.length; i++) {
          const hit = segmentHit(run.pts[i - 1], run.pts[i], a, b);
          if (!hit) continue;
          const at = line.cum[i - 1] + hit * (line.cum[i] - line.cum[i - 1]);
          const fromEnd = last ? line.length - at : at;
          if (fromEnd <= radius || fromEnd > seam + radius) continue;
          const c = line.at(at), h = bare(c.x, c.z);
          if (h !== null) need = Math.max(need, h + clearance + 1);
        }
      }
      // Past a few metres the deck end needs surveyed structure, not an inferred causeway.
      if (need - bank < LANDING_RISE_M || need - bank > LANDING_RISE_MAX_M) continue;
      const at = line.at(last ? line.length : 0), out = last ? 1 : -1;
      // Follow the street that continues the deck, as streetPortals does; a deck whose
      // street turns away at the abutment keeps its own end.
      let direction: number[] | null = null;
      // A continuation shares the endpoint, so it is in the same cell.
      for (const road of routes.at(...p)) {
        const i = road.pts.findIndex(q => q[0] === p[0] && q[1] === p[1]);
        if (i !== 0 && i !== road.pts.length - 1) continue;
        const next = i === 0 ? road.pts[1] : road.pts.at(-2)!;
        const len = Math.hypot(next[0] - p[0], next[1] - p[1]);
        if (!len) continue;
        const d = [(next[0] - p[0]) / len, (next[1] - p[1]) / len];
        if (d[0] * out * at.dx + d[1] * out * at.dz >= Math.cos(Math.PI / 6)) direction = d;
      }
      if (!direction) continue;
      const half = width / 2;
      const side = (k: number) => [at.x - k * out * half * at.nx, at.z - k * out * half * at.nz, need + zero];
      // Down to the street at a steady grade, so the approach ends where that grade meets it.
      portals.push({ edge: [side(1), side(-1)], direction, curbs: [0, 1], slope: -LANDING_GRADE, landing: true, landingPoint: p });
    }
  }
  return portals;
}

/** Fraction along p→q where it crosses a→b, or null. */
function segmentHit(p: P2, q: P2, a: P2, b: P2) {
  const rx = q[0] - p[0], rz = q[1] - p[1], sx = b[0] - a[0], sz = b[1] - a[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * sz - (a[1] - p[1]) * sx) / den, u = ((a[0] - p[0]) * rz - (a[1] - p[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}
