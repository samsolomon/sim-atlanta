import { Line, pointInRing, segDist, type Builder, type P2 } from '../vignette/geom';
import { drawHighlandUnderpass } from './highland-underpass';
import { roadWidth, type TerrainCity, type TransportRun } from './transport-data';

/**
 * The Eastside Trail through Old Fourth Ward and Inman Park, on the S6, S7 and S8 rows (they load under ?east=1).
 * Plan positions are OSM. The paving is 14 ft (4.3 m) of concrete, 18 ft (5.5 m) with its soft
 * shoulders, checked on aerial imagery (docs/landmarks/old-fourth-ward.md); the
 * bridge decks stand at the old rail grade, read from the USGS 1 m DEM about 10 m beyond each mapped
 * end (the mapped bridge ways stop short of where the ground reaches that grade, so each deck is run
 * on to meet it, over a solid abutment). Girder depth and colour, the abutments, the North Avenue pier
 * and the lamps are estimated from photographs; the painted panels are generic colour, not copies of
 * any artwork (docs/landmarks/old-fourth-ward.md). Nothing here reaches the rail strip, 4.5 to 14.5 m
 * west of the centreline.
 */
export const TRAIL_WIDTH = 4.3;
export const TRAIL_SHOULDER = .6;
/** A bridge deck carries the concrete and both shoulders' width, as one slab. */
export const TRAIL_DECK_WIDTH = TRAIL_WIDTH + 2 * TRAIL_SHOULDER;
export const SHOULDER = '#c9bd9f';
/** Lamps stand this far west of the centreline, between the shoulder and the rail strip. */
export const LAMP_OFFSET = 3;
/** Reported spacing is about 90 ft. Stationed on z, half a step off the rows' round-numbered seams: each
 *  row bakes only its own light map, so a pool must not cross one. */
const LAMP_STEP_Z = 25;
const LAMP_HEIGHT = 4.6;

const PANEL_M = 3.2;

type Ground = (x: number, z: number) => number | null;
type Road = { cls: string; name?: string | null; bridge?: boolean; tunnel?: boolean; pts: P2[] };

export const eastTrailCity = (city: TerrainCity) => 'name' in city && ['east-s6', 'east-s7', 'east-s8'].includes(city.name as string);

export const eastTrail = (city: TerrainCity, road: { cls: string; name?: string | null }) =>
  eastTrailCity(city) && road.cls === 'cycleway' && /eastside trail/i.test(road.name ?? '');

export type TrailBridge = {
  id: string;
  /** The mapped bridge way's first node. */
  from: P2;
  /** Metres the deck runs on past the mapped start and end, and its scene height at each far end. */
  run: [number, number];
  y: [number, number];
  style: 'steel' | 'concrete';
};

/** Heights: scene y = NAVD88 − 323.8. The grade is the 1 m DEM's on the trail beyond each end,
 *  seated to the drawn 5 m ground where the run-on stops. */
export const TRAIL_BRIDGES: TrailBridge[] = [
  { id: 'ponce-de-leon', from: [2493.02, -2180.19], run: [9, 9], y: [-41.9, -41.85], style: 'steel' },
  { id: 'north-avenue-west', from: [2552.67, -1930.18], run: [8, 8], y: [-39.7, -40.1], style: 'concrete' },
  { id: 'north-avenue-east', from: [2570.62, -1928.63], run: [14, 7], y: [-39.4, -39.0], style: 'concrete' },
  { id: 'ralph-mcgill', from: [2836.47, -1520.79], run: [10, 10], y: [-33.8, -32.7], style: 'steel' },
];

/** The mapped ramp off the Ponce bridge's north-west corner, held at the trail's grade so it still meets
 *  the deck: it was built after the DEM was flown (2018), so its real slope isn't in the data. `mouth` is
 *  on the deck's edge, where the ramp starts and the deck's parapet opens. Heights: at the mouth, at the
 *  second mapped node, and from there on (clear of the drawn ground). */
export const PONCE_RAMP = { from: [2489.35, -2182.1] as P2, mouth: [2489.8, -2182.18] as P2, y: [-41.9, -41.85, -41.7] as const };

/** The footbridge from Ponce City Market's second floor to the bank under the trail, where the mapped
 *  steps climb on. Without a height it slid down to the ground below. It stops 21 m short of the trail's
 *  centreline, clear of the rail strip. Its level (an estimate) is the second floor's; the bank point is
 *  where the drawn 5 m ground climbs to meet it. */
export const PCM_LINK = { from: [2467.31, -2082.86] as P2, bank: [2492.95, -2081.44] as P2, y: -44.8 };

/** True for a parapet segment (corners as [x, y, z]) to leave out at the ramp's mouth: the trail deck's
 *  wall across it, and the ramp's own half-metre stubs from the mouth to its first mapped node. */
export function eastTrailOpening(city: TerrainCity, run: { cls: string; name?: string | null }, a: number[], b: number[]) {
  if (!eastTrailCity(city)) return false;
  const deck = eastTrail(city, run), length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return length < (deck ? 12 : 1) && segDist(PONCE_RAMP.mouth[0], PONCE_RAMP.mouth[1], [a[0], a[2]], [b[0], b[2]]) < (deck ? 1.5 : 2.1);
}

const same = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05;
const EAST_LANDING_TOE: P2 = [2557.8, -1940.62];
const EAST_LANDING_CORNER: P2 = [2558.1, -1936.45];
const EAST_LANDING_TURN: P2 = [2562.3, -1934.1];
const EAST_LANDING_MAPPED_CORNER: P2 = [2566.66, -1937.92];

/** The mapped branch crosses the office corner. Fit its landing around the corner to the
 * outdoor paving south and west of the wall, as seen from above. Keep the street span fixed. */
export function northAvenuePlaza<T extends TerrainCity>(city: T): T {
  const fitted: [P2, P2][] = [
    [[2561.45, -1944.2], [2557.4, -1944.2]],
    [[2564.96, -1940.62], EAST_LANDING_TOE],
    [EAST_LANDING_MAPPED_CORNER, EAST_LANDING_CORNER],
  ];
  const fit = <R extends Road & { kind?: string }>(roads: R[]) => roads.map(road => {
    if (road.bridge || road.kind === 'bridge' || !eastTrail(city, road)
      || !road.pts.some(p => fitted.some(([mapped]) => same(p, mapped)))) return road;
    const pts = road.pts.flatMap((p, i) => {
      const point = fitted.find(([mapped]) => same(p, mapped))?.[1] ?? p;
      const towardSpan = same(p, EAST_LANDING_MAPPED_CORNER) && road.pts[i + 1]
        && same(road.pts[i + 1], [2569.76, -1931.36]);
      return towardSpan ? [point, EAST_LANDING_TURN] : [point];
    });
    return { ...road, pts };
  });
  const data = city.terrainTransport;
  return { ...city, roads: fit(city.roads), terrainTransport: data && {
    ...data, roads: fit(data.roads),
  } };
}

/** Within 0.25 m: the S6/S7 seam at z -1930 cuts 0.18 m off the start of North Avenue's west bridge. */
export const bridgeOf = (road: { pts: P2[] }) => TRAIL_BRIDGES.find(b => Math.hypot(road.pts[0][0] - b.from[0], road.pts[0][1] - b.from[1]) < .25);

/** The point `metres` along the trail's ground ways leaving `end`, straight on from where they stop.
 *  One chord from the bridge, so a bend close to it can't fold the deck's parapet. */
function leaving(city: TerrainCity, end: P2, inward: P2, metres: number): P2 {
  const used = new Set<Road>();
  let from = inward, at = end, left = metres;
  for (;;) {
    const next = (city.roads as Road[]).find(r => !used.has(r) && !r.bridge && eastTrail(city, r) && (same(r.pts[0], at) || same(r.pts.at(-1)!, at)));
    if (!next) break;
    used.add(next);
    const pts = same(next.pts[0], at) ? next.pts : [...next.pts].reverse();
    const line = new Line(pts);
    if (line.length >= left) { const p = line.at(left); return [p.x, p.z]; }
    left -= line.length;
    from = pts.at(-2)!;
    at = pts.at(-1)!;
  }
  const L = Math.hypot(at[0] - from[0], at[1] - from[1]) || 1;
  return [at[0] + (at[0] - from[0]) / L * left, at[1] + (at[1] - from[1]) / L * left];
}

/** A bridge's whole deck: the mapped way run on at both ends, with its height at every node. */
export function trailDeck(city: TerrainCity, road: { pts: P2[] }, bridge: TrailBridge) {
  const north = NORTH_AVENUE_LANDINGS.find(landing => landing.id === bridge.id);
  const pts = north ? [...north.southLead, ...road.pts, ...north.southToe] :
    [leaving(city, road.pts[0], road.pts[1], bridge.run[0]), ...road.pts,
      leaving(city, road.pts.at(-1)!, road.pts.at(-2)!, bridge.run[1])];
  const line = new Line(pts);
  const sceneY = line.cum.map(s => bridge.y[0] + ((north?.southY ?? bridge.y[1]) - bridge.y[0]) * s / line.length);
  /** Stations where the mapped span starts and ends. */
  const first = north ? north.southLead.length : 1;
  const span: [number, number] = [line.cum[first], line.cum[first + road.pts.length - 1]];
  return { pts, line, sceneY, span };
}

/** North Avenue's two profiled spans meet the trail across the S6/S7 boundary.
 * Toes sit on the mapped approaches where the DEM bank reaches trail grade.
 * Each north lead ends at the exact seam node and uses the span's tangent there. */
const NORTH_AVENUE_LANDINGS: {
  id: string; north: P2[]; northY: number; southLead: P2[]; southToe: P2[]; southY: number;
}[] = [
  {
    id: 'north-avenue-west',
    north: [[2554.4, -1942.57], [2552.78, -1936.43], [2552.02, -1932], [2552.73, -1930]],
    northY: -39.37, southLead: [], southToe: [[2564.46, -1898.46], [2571.46, -1893.32]], southY: -39.5,
  },
  {
    id: 'north-avenue-east',
    north: [EAST_LANDING_TOE, EAST_LANDING_CORNER, EAST_LANDING_TURN, [2569.56, -1932], [2570.19, -1930]],
    northY: -39.8, southLead: [[2570.19, -1930]], southToe: [[2578.39, -1896.97]], southY: -39.2,
  },
];

function northAvenueLanding(run: TransportRun, sceneY: number[], toe: 'start' | 'end', sceneZero: number): TransportRun {
  const end = run.pts[toe === 'start' ? 0 : run.pts.length - 1];
  const line = new Line(run.pts);
  const toeStation = toe === 'start' ? 0 : line.length;
  // Keep the parapets on the raised parts of the approach and open the landing.
  const open = line.at(toe === 'start' ? 2.5 : line.length - 2.5);
  // Sample the approaches densely enough for the road kit's toe blend to meet
  // the drawn ground without a single long triangle spanning the bank.
  const pts: P2[] = [], deckNavd88M: number[] = [];
  for (let i = 1; i < line.cum.length; i++) {
    const a = line.cum[i - 1], b = line.cum[i];
    const steps = Math.min(Math.abs(toeStation - a), Math.abs(toeStation - b)) < 12 ? Math.ceil((b - a) / 2) : 1;
    for (let j = 0; j < steps; j++) {
      const f = j / steps, p = line.at(a + (b - a) * f);
      pts.push(j === 0 ? run.pts[i - 1] : [p.x, p.z]);
      deckNavd88M.push(sceneZero + sceneY[i - 1] + (sceneY[i] - sceneY[i - 1]) * f);
    }
  }
  pts.push(run.pts.at(-1)!);
  deckNavd88M.push(sceneZero + sceneY.at(-1)!);
  const direction = toe === 'start' ? 1 : -1;
  return { ...run, pts, deckNavd88M, rampToe: toe, toeDrapeM: .20, slidesAtSeam: true, ownSupports: true,
    parapetAt: (x, z) => direction * ((x - open.x) * open.dx + (z - open.z) * open.dz) > 0,
    retains: (x, z) => Math.hypot(x - end[0], z - end[1]) < 15 };
}

/** The city with its trail bridge runs carrying the deck above; any other city is returned unchanged. */
export function eastTrailDecks(city: TerrainCity, sceneZero: number): TerrainCity {
  const data = city.terrainTransport;
  if (!data || !eastTrailCity(city)) return city;
  const roads = data.roads.map((r): TransportRun => {
    if (r.kind === 'bridge' && r.cls === 'cycleway' && same(r.pts[0], PONCE_RAMP.from)) {
      const [mouth, second, on] = PONCE_RAMP.y;
      return { ...r, pts: [PONCE_RAMP.mouth, ...r.pts],
        deckNavd88M: [mouth, mouth, second, ...r.pts.slice(2).map(() => on)].map(y => sceneZero + y) };
    }
    if (r.kind === 'bridge' && r.cls === 'footway' && same(r.pts[0], PCM_LINK.from))
      return { ...r, pts: [...r.pts, PCM_LINK.bank], deckNavd88M: Array(r.pts.length + 1).fill(sceneZero + PCM_LINK.y) };
    const bridge = r.kind === 'bridge' && eastTrail(city, r) ? bridgeOf(r) : undefined;
    if (!bridge) return r;
    const deck = trailDeck(city, r, bridge);
    if (NORTH_AVENUE_LANDINGS.some(landing => landing.id === bridge.id))
      return northAvenueLanding({ ...r, pts: deck.pts }, deck.sceneY, 'end', sceneZero);
    return { ...r, pts: deck.pts, deckNavd88M: deck.sceneY.map(y => y + sceneZero) };
  });
  if (city.bounds.maxZ === -1930) for (const landing of NORTH_AVENUE_LANDINGS) {
    const toe = landing.north[0];
    if (!(city.roads as Road[]).some(r => !r.bridge && eastTrail(city, r) && r.pts.some(p => same(p, toe)))) continue;
    const bridge = TRAIL_BRIDGES.find(b => b.id === landing.id)!;
    const line = new Line(landing.north);
    const sceneY = line.cum.map(s => landing.northY + (bridge.y[0] - landing.northY) * s / line.length);
    roads.push(northAvenueLanding({ kind: 'bridge', cls: 'cycleway', name: 'Atlanta Beltline Eastside Trail',
      pts: landing.north }, sceneY, 'start', sceneZero));
  }
  return { ...city, terrainTransport: { ...data, roads } };
}

/** Ground paint under the concrete: every piece's shoulders go down first, so a bend never cuts a neighbour's paving. */
export function paintTrailShoulders(ctx: CanvasRenderingContext2D, roads: { cls: string; name?: string | null; pts: P2[] }[], city: TerrainCity) {
  for (const r of roads) {
    if (!eastTrail(city, r)) continue;
    ctx.beginPath();
    r.pts.forEach(([x, z], i) => i === 0 ? ctx.moveTo(x, z) : ctx.lineTo(x, z));
    ctx.lineWidth = TRAIL_WIDTH + 2 * TRAIL_SHOULDER;
    ctx.strokeStyle = SHOULDER;
    ctx.stroke();
  }
}

/** Sandblasted concrete's control joints, as the Westside path draws them. */
export function paintTrailJoints(ctx: CanvasRenderingContext2D, pts: P2[], texelM: number) {
  const line = new Line(pts);
  ctx.beginPath();
  for (let s = PANEL_M; s < line.length - .5; s += PANEL_M) {
    const p = line.at(s);
    ctx.moveTo(p.x - p.nx * TRAIL_WIDTH / 2, p.z - p.nz * TRAIL_WIDTH / 2);
    ctx.lineTo(p.x + p.nx * TRAIL_WIDTH / 2, p.z + p.nz * TRAIL_WIDTH / 2);
  }
  ctx.lineWidth = .16;
  ctx.strokeStyle = texelM > .6 ? '#d0ccc0' : '#c5c1b5';
  ctx.stroke();
}

/** The row's night light map holds a warm pool under each trail lamp (and any `extra` pools the row
 * already had, such as S8's skatepark lamps), and no street lamps of its own. */
export function eastTrailLights(city: TerrainCity, extra: { at: P2; r: number }[] = []) {
  if (!eastTrailCity(city)) return undefined;
  return { include: () => false, paths: [], lamps: [],
    pools: [...extra, ...eastTrailLamps(city).map(({ at, toward }) => ({ at: [at[0] + toward[0] * 1.5, at[1] + toward[1] * 1.5] as P2, r: 9 }))] };
}

const STEEL = '#33415a', CONCRETE = '#d9d2c0', WALL = '#b3aea1', POST = '#2f3236', HEAD = '#d8d4c8';
const PAINT = ['#c8553d', '#e0a33a', '#3f8f8a', '#5a6fb0', '#d9d2c0'];

/** Unit normal pointing to the right of travel. */
const side = (p: { nx: number; nz: number }, d: number, x: number, z: number): P2 => [x + p.nx * d, z + p.nz * d];

function deckParts(deck: ReturnType<typeof trailDeck>, bridge: TrailBridge, ground: Ground, mesh: Builder, row: TerrainCity['bounds']) {
  const { line, span } = deck;
  // North Avenue's bridges stand in S7 and run on past its north edge at z -1930, where the deck is cut
  // off and there is no ground. Their abutment walls stop at the row's edge with it.
  const on = ([x, z]: P2): P2 => [Math.min(row.maxX, Math.max(row.minX, x)), Math.min(row.maxZ, Math.max(row.minZ, z))];
  const off = (p: P2) => p[0] < row.minX || p[0] > row.maxX || p[1] < row.minZ || p[1] > row.maxZ;
  const yAt = (s: number) => deck.sceneY[0] + (deck.sceneY.at(-1)! - deck.sceneY[0]) * s / line.length;
  const at = (s: number, d: number): P2 => { const p = line.at(s); return side(p, d, p.x, p.z); };
  const quad = (a: P2, ay0: number, ay1: number, b: P2, by0: number, by1: number, color: string) => {
    mesh.quad([a[0], ay0, a[1]], [b[0], by0, b[1]], [b[0], by1, b[1]], [a[0], ay1, a[1]], color);
  };
  const stations = (s0: number, s1: number, step: number) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    return Array.from({ length: n + 1 }, (_, k) => s0 + (s1 - s0) * k / n);
  };
  const half = TRAIL_DECK_WIDTH / 2, depth = bridge.style === 'steel' ? 1.7 : 1.2, face = bridge.style === 'steel' ? STEEL : CONCRETE;

  // ---- the girders over the street: an outer and inner face and a soffit on each edge ----
  const over = stations(span[0], span[1], 3.2);
  for (const s of [1, -1]) for (let i = 0; i + 1 < over.length; i++) {
    const a = over[i], b = over[i + 1], ya = yAt(a), yb = yAt(b);
    const out = half + .25, inn = half - .15;
    quad(at(a, s * out), ya - depth, ya + .05, at(b, s * out), yb - depth, yb + .05, face);
    quad(at(a, s * inn), ya - depth, ya - .3, at(b, s * inn), yb - depth, yb - .3, face);
    const [p, q, r, t] = [at(a, s * inn), at(b, s * inn), at(b, s * out), at(a, s * out)];
    mesh.quad([p[0], ya - depth, p[1]], [q[0], yb - depth, q[1]], [r[0], yb - depth, r[1]], [t[0], ya - depth, t[1]], face);
    // Generic painted panels on a steel girder's outer face.
    if (bridge.style === 'steel') {
      const color = PAINT[(i + (s > 0 ? 0 : 2)) % PAINT.length], proud = s * (out + .04);
      const m = at((a + b) / 2, proud), l = at(a, proud), r2 = at(b, proud);
      mesh.tri([l[0], ya - depth + .2, l[1]], [r2[0], yb - depth + .2, r2[1]], [m[0], yAt((a + b) / 2) - .2, m[1]], color);
    }
  }

  // ---- the abutments: solid walls under the run-on ends, closed toward the street ----
  for (const [s0, s1, street] of [[0, span[0], span[0]], [span[1], line.length, span[1]]]) {
    const run = stations(s0, s1, 3);
    for (const s of [1, -1]) for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1], ra = at(a, s * (half + .1)), rb = at(b, s * (half + .1));
      if (off(ra) && off(rb)) continue;
      const pa = on(ra), pb = on(rb);
      const ga = ground(pa[0], pa[1]), gb = ground(pb[0], pb[1]);
      if (ga === null || gb === null || (ga >= yAt(a) && gb >= yAt(b))) continue;
      quad(pa, Math.min(ga, yAt(a)) - .4, yAt(a), pb, Math.min(gb, yAt(b)) - .4, yAt(b), WALL);
    }
    const left = on(at(street, -half - .25)), right = on(at(street, half + .25));
    const gl = ground(left[0], left[1]), gr = ground(right[0], right[1]);
    if (gl === null || gr === null) continue;
    const floor = Math.min(gl, gr) - .4, top = yAt(street) - .05;
    if (floor >= top) continue;
    quad(left, floor, top, right, floor, top, WALL);
    // Painted panels on the face people see from the street.
    const toward = street === span[0] ? .05 : -.05, wall = top - depth - floor;
    if (wall > 1) for (let k = 0; k < 4; k++) {
      const l = at(street + toward, -half + k * TRAIL_DECK_WIDTH / 4), r = at(street + toward, -half + (k + 1) * TRAIL_DECK_WIDTH / 4);
      quad(l, floor + .8, floor + wall - .2, r, floor + .8, floor + wall - .2, PAINT[(k * 2 + (toward > 0 ? 0 : 1)) % PAINT.length]);
    }
  }

  // ---- North Avenue's median pier ----
  if (bridge.style === 'concrete') {
    const mid = (span[0] + span[1]) / 2, p = line.at(mid), g = ground(p.x, p.z), top = yAt(mid) - depth;
    if (g !== null && top > g) {
      const corners = [[-half, -.45], [half, -.45], [half, .45], [-half, .45]]
        .map(([across, along]): P2 => [p.x + p.nx * across + p.dx * along, p.z + p.nz * across + p.dz * along]);
      corners.forEach((c, i) => quad(c, g - .4, top, corners[(i + 1) % 4], g - .4, top, CONCRETE));
    }
  }
}

/** Lamp positions on the row: west of the trail at every LAMP_STEP_Z of northing, never on a bridge. */
export function eastTrailLamps(city: TerrainCity): { at: P2; toward: P2 }[] {
  if (!eastTrailCity(city)) return [];
  const roads = city.roads as Road[], b = city.bounds;
  const bridgeZ = roads.filter(r => r.bridge && eastTrail(city, r)).flatMap(r => {
    const bridge = bridgeOf(r);
    if (!bridge) return [];
    const z = trailDeck(city, r, bridge).pts.map(p => p[1]);
    return [[Math.min(...z) - 3, Math.max(...z) + 3]];
  });
  const others = roads.filter(r => !r.bridge && !r.tunnel && !eastTrail(city, r));
  const onPaving = ([x, z]: P2) => others.some(r => r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1], p) < roadWidth(r) / 2 + .2));
  // Nor under another way's deck (Highland Avenue and Freedom Parkway cross over the trail on S8).
  const over = (city as { name?: string }).name === 'east-s8' ? roads.filter(r => r.bridge && !eastTrail(city, r)) : [];
  const underDeck = ([x, z]: P2) => over.some(r => r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1], p) < roadWidth(r) / 2 + 2));
  const found: { at: P2; toward: P2 }[] = [];
  for (const r of roads) {
    if (r.bridge || r.tunnel || !eastTrail(city, r)) continue;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], c = r.pts[i];
      const lo = Math.min(a[1], c[1]), hi = Math.max(a[1], c[1]);
      for (let z = Math.ceil(lo / LAMP_STEP_Z - .5) * LAMP_STEP_Z + LAMP_STEP_Z / 2; z < hi; z += LAMP_STEP_Z) {
        if (z < b.minZ || z >= b.maxZ || bridgeZ.some(([z0, z1]) => z > z0 && z < z1)) continue;
        const f = (z - a[1]) / (c[1] - a[1]), x = a[0] + (c[0] - a[0]) * f;
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        // The unit normal with a westward (negative x) component.
        let nx = (c[1] - a[1]) / L, nz = -(c[0] - a[0]) / L;
        if (nx > 0) { nx = -nx; nz = -nz; }
        const at: P2 = [x + nx * LAMP_OFFSET, z + nz * LAMP_OFFSET];
        if (found.some(o => Math.hypot(o.at[0] - at[0], o.at[1] - at[1]) < 14)) continue;
        if (city.buildings.some(bd => pointInRing(at[0], at[1], bd.rings[0] as P2[]))) continue;
        // Nor on another way's paving: a street, or a path joining the trail.
        if (onPaving(at) || underDeck(at)) continue;
        found.push({ at, toward: [-nx, -nz] });
      }
    }
  }
  return found;
}

export function drawEastTrail(city: TerrainCity, ground: Ground, mesh: Builder) {
  if (!eastTrailCity(city)) return;
  if ((city as { name?: string }).name === 'east-s8') drawHighlandUnderpass(ground, mesh);
  for (const road of city.roads as Road[]) {
    const bridge = road.bridge && eastTrail(city, road) ? bridgeOf(road) : undefined;
    if (bridge) deckParts(trailDeck(city, road, bridge), bridge, ground, mesh, city.bounds);
  }
  for (const { at: [x, z], toward: [tx, tz] } of eastTrailLamps(city)) {
    const g = ground(x, z);
    if (g === null) continue;
    const top = g + LAMP_HEIGHT, r = .09;
    const ring: P2[] = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
    ring.forEach(([px, pz], i) => {
      const [qx, qz] = ring[(i + 1) % 4];
      mesh.quad([px, g - .2, pz], [qx, g - .2, qz], [qx, top, qz], [px, top, pz], POST);
    });
    // The arm and the flat head over the shoulder.
    const hx = x + tx * .9, hz = z + tz * .9, wx = -tz * .22, wz = tx * .22;
    mesh.quad([x + wx * .3, top, z + wz * .3], [x - wx * .3, top, z - wz * .3], [hx - wx * .3, top, hz - wz * .3], [hx + wx * .3, top, hz + wz * .3], POST);
    const ex = hx + tx * .45, ez = hz + tz * .45;
    mesh.quad([hx + wx, top + .12, hz + wz], [hx - wx, top + .12, hz - wz], [ex - wx, top + .12, ez - wz], [ex + wx, top + .12, ez + wz], POST);
    mesh.quad([hx + wx, top - .02, hz + wz], [hx - wx, top - .02, hz - wz], [ex - wx, top - .02, ez - wz], [ex + wx, top - .02, ez + wz], HEAD);
  }
}
