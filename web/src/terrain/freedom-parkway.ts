import { Line, segDist, type P2 } from '../vignette/geom';
import type { GroundManifest } from './grid';
import type { TerrainCity, TransportRun } from './transport-data';

/**
 * Freedom Parkway's interchange over the BeltLine and the loop ramp (East S7 and S8). See
 * docs/freedom-parkway.md.
 *
 * Heights are from the USGS 3DEP lidar point cloud GA_Statewide_B2_2018 (April 2019, NAVD88). The
 * real road is one gentle grade, but the 5 m ground can't carry it: under the western bridge and
 * the concrete lid beyond it the ground reads the park below (7 m under the road), and under the
 * northern bridge it reads the bridge itself (the ramp beneath climbed over it). So the decks take
 * this measured surface, and the ground is cut under the northern bridge.
 */

/** The median between the two carriageways, west to north. */
const AXIS: P2[] = [
  [2688.5, -1041.5], [2695.2, -1045], [2702.3, -1048.7], [2709.4, -1052.4], [2716.5, -1056.1], [2724, -1060],
  [2731.3, -1063.3], [2738.6, -1066.6], [2745.8, -1070], [2753.1, -1073.3], [2760.4, -1076.6], [2767.7, -1079.9],
  [2774.9, -1083.3], [2782.2, -1086.6], [2789.5, -1089.9], [2796.7, -1093.3], [2804, -1096.6], [2811.3, -1099.9],
  [2818.6, -1103.3], [2825.8, -1106.6], [2833.1, -1109.9], [2840.4, -1113.3], [2847.7, -1116.6], [2854.9, -1119.9],
  [2862.2, -1123.3], [2869.5, -1126.6], [2876.7, -1129.9], [2884, -1133.3], [2891.3, -1136.6], [2898.6, -1139.9],
  [2905.8, -1143.3], [2912.5, -1146.7], [2919.4, -1150.7], [2925.7, -1154.7], [2932.2, -1159.4], [2938.6, -1164.2],
  [2944.5, -1168.9], [2950.5, -1174.1], [2956, -1179.2], [2961.7, -1184.9], [2967.2, -1190.7], [2972, -1196.4],
  [2977.1, -1202.6], [2981.4, -1208.1], [2985.9, -1214.7], [2990.2, -1221.4], [2994.4, -1228.3], [2998.5, -1235.1],
  [3002.7, -1242], [3006.8, -1248.8], [3011, -1255.6], [3015.1, -1262.5], [3019.2, -1269.4], [3023.4, -1276.2],
  [3027.5, -1283], [3031.2, -1289.5], [3035, -1296.6], [3038.7, -1303.7], [3042.3, -1310.8], [3045.9, -1318],
];

/**
 * [metres along AXIS, NAVD88 metres on it, crossfall: rise per metre to the right of eastbound].
 * Measured (1–9 cm RMS against the pavement returns), except from 36 to 240 m: there the road
 * runs under the lid, only its edges show, and the values are estimates.
 */
const PROFILE: [number, number, number][] = [
  [0, 302.38, -.005], [12, 302.22, -.003], [24, 302.09, 0], [36, 301.99, 0],
  [66, 302, 0], [116, 302.25, .005], [228, 303.85, .03],
  [240, 303.99, .033], [252, 304.11, .035], [264, 304.29, .034], [276, 304.34, .033], [288, 304.33, .031],
  [300, 304.30, .028], [312, 304.23, .027], [324, 304.08, .030], [336, 303.91, .031], [348, 303.68, .028],
  [360, 303.39, .028], [372, 303.09, .025], [384, 302.79, .023], [396, 302.53, .024], [408, 302.21, .023],
  [420, 301.81, .021], [432, 301.38, .020], [444, 300.97, .019], [456, 300.60, .024], [468, 300.32, .031],
];

/** The crossfall holds this far each side of the axis, then runs level. */
const CROSS_M = 22;

const axis = new Line(AXIS);

/** Metres along AXIS, and metres to the right of eastbound, of a plan position beside it. */
function place(x: number, z: number) {
  let best = Infinity, s = 0, t = 0;
  for (let i = 1; i < AXIS.length; i++) {
    const [ax, az] = AXIS[i - 1], dx = AXIS[i][0] - ax, dz = AXIS[i][1] - az, length = Math.hypot(dx, dz);
    const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    const d = Math.hypot(ax + dx * f - x, az + dz * f - z);
    if (d >= best) continue;
    best = d;
    s = axis.cum[i - 1] + f * length;
    t = ((z - az) * dx - (x - ax) * dz) / length;
  }
  return { s, t };
}

/** The Parkway's measured surface, NAVD88 metres, at a plan position beside it. */
export function freedomSurface(x: number, z: number) {
  const { s, t } = place(x, z);
  let k = 1;
  while (k < PROFILE.length - 1 && PROFILE[k][0] < s) k++;
  const [a, b] = [PROFILE[k - 1], PROFILE[k]];
  const f = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])));
  return a[1] + (b[1] - a[1]) * f + (a[2] + (b[2] - a[2]) * f) * Math.max(-CROSS_M, Math.min(CROSS_M, t));
}

/** How far a point stands to the right of eastbound from the median between the carriageways. */
export const freedomOffset = (x: number, z: number) => place(x, z).t;

/** OSM node 69532991, where the eastbound deck and the North Highland exit part. */
export const FREEDOM_FORK: P2 = [2917.97, -1142.46];

/** Station spacing along a deck, metres. */
const STEP_M = 4;

function densify(pts: P2[]) {
  const out: P2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP_M);
    for (let k = 1; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    out.push(b);
  }
  return out;
}

/**
 * The Stone Mountain Trail beside the exit, [x, NAVD88 m] from the east abutment west: measured on
 * the bridge, then (west of x 2911, under and beyond the lid) estimated from the returns beside it,
 * down to where the lidar and the ground agree again.
 */
const TRAIL: [number, number][] = [[2992.87, 304.5], [2975, 304.95], [2950, 305], [2917, 304.65], [2875, 305.2], [2860, 305], [2787.2, 302.3], [2769.23, 302.55]];

function trailHeight(x: number) {
  let k = 1;
  while (k < TRAIL.length - 1 && TRAIL[k][0] > x) k++;
  const [a, b] = [TRAIL[k - 1], TRAIL[k]];
  return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (a[0] - x) / (a[0] - b[0])));
}

/** Beside the North Highland exit the trail rides at least as high as the pavement under it, whose
 * crossfall would otherwise rise through the trail's inner edge. */
const trailSurface = (x: number, z: number) => x > 2917 ? Math.max(trailHeight(x), freedomSurface(x, z)) : trailHeight(x);

type Ends = [P2, P2];
type Structure = {
  /** The mapped ways (by their two ends, in order of travel along the run) that make one deck. */
  ways: Ends[];
  /** Which ends meet the ground. */
  toe: TransportRun['rampToe'];
  /** Two decks side by side overlap by a metre or two: one lies just under the other. */
  lift?: number;
  /** The mapped ground way running into the deck's start. Its last stretch stands on a retaining wall. */
  from?: Ends;
};

// Each carriageway is one deck from the western landing to the northern bridge, the road between
// the two bridges included: a deck that stopped where the bridge tag does left a stepped joint.
const STRUCTURES: Structure[] = [
  { ways: [[[2725.98, -1053.98], [2907.73, -1137.45]], [[2907.73, -1137.45], FREEDOM_FORK]], toe: 'start' },
  { ways: [[FREEDOM_FORK, [2984.68, -1202.24]], [[2984.68, -1202.24], [3014.78, -1249.73]],
    [[3014.78, -1249.73], [3038.52, -1289.66]], [[3038.52, -1289.66], [3043.97, -1300]]], toe: 'end' },
  // The North Highland exit.
  { ways: [[FREEDOM_FORK, [2990.29, -1171.68]]], toe: 'end' },
  // Westbound: the z = -1300 seam splits the northern bridge's one way between two rows.
  // North of the bridge the road runs along the top of the loop ramp's cut: drawn 14 m wide, its
  // west side stands up to 5 m clear, so it stays on structure until the bank comes up under it.
  { ways: [[[3033.54, -1307.55], [3029.64, -1300]]], toe: 'start', lift: -.04, from: [[3056.51, -1488.69], [3033.54, -1307.55]] },
  { ways: [[[3029.64, -1300], [3010.52, -1267.12]], [[3010.52, -1267.12], [2983.13, -1221.48]], [[2983.13, -1221.48], [2918.27, -1157.11]],
    [[2918.27, -1157.11], [2902.65, -1148.46]], [[2902.65, -1148.46], [2720.74, -1065.34]]], toe: 'end', lift: -.04 },
];

/** How far north of the bridge the westbound road's whole width has ground under it again, metres. */
const RETAINED_M = 18;
/** How far a toe's ground paint runs under its deck, metres. */
const STUB_M = 2;
/** The eastbound way's node on the seam, and how far each row's paint reaches past it: half the road
 * times the slant, and a little over. */
const SEAM_TOE: P2 = [3043.97, -1300], SEAM_STUB_M = 5;

const TRAIL_DECK: Ends[] = [[[2992.87, -1166.41], [2916.87, -1132.26]], [[2916.87, -1132.26], [2911.15, -1129.82]], [[2911.15, -1129.82], [2854.28, -1096.91]]];
/** The long ground way that carries the trail on west: its first stretch is still up on structure. */
const TRAIL_ON: Ends = [[2854.28, -1096.91], [1816.52, -682.1]];
const TRAIL_LANDS: P2 = [2769.23, -1048.94];

const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1];

/** Draws the interchange as measured decks, and takes those ways off the board's ground paint. */
export function freedomParkway<T extends TerrainCity>(city: T): T {
  const name = (city as { name?: string }).name;
  const data = city.terrainTransport;
  if ((name !== 'east-s7' && name !== 'east-s8') || !data) return city;
  const find = ([from, to]: Ends) => city.roads.find(r => same(r.pts[0], from) && same(r.pts.at(-1)!, to));
  const roads = [...city.roads];
  const decks: TransportRun[] = [];
  const replaced: P2[][] = [];
  const take = (ways: Ends[]) => {
    const found = ways.map(find);
    if (found.some(r => !r)) return null;
    for (const road of found) {
      roads[roads.indexOf(road!)] = { ...road!, bridge: true };
      replaced.push(road!.pts);
    }
    return { first: found[0]!, pts: found.flatMap((r, i) => i ? r!.pts.slice(1) : r!.pts) };
  };
  for (const { ways, toe, lift, from } of STRUCTURES) {
    const road = from && find(from);
    const way = (!from || road) && take(ways);
    if (!way) continue;
    let retains: TransportRun['retains'];
    if (road) {
      const [a, b] = road.pts.slice(-2), length = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const [ux, uz] = [(a[0] - b[0]) / length, (a[1] - b[1]) / length];
      // The way stays painted underneath: its paint also covers the corner beside the eastbound toe.
      way.pts.unshift([b[0] + ux * RETAINED_M, b[1] + uz * RETAINED_M]);
      retains = (x, z) => (x - b[0]) * ux + (z - b[1]) * uz > 0;
    }
    const pts = densify(way.pts);
    decks.push({ kind: 'bridge', cls: way.first.cls, sub: way.first.sub ?? undefined, name: way.first.name, pts,
      deckNavd88M: pts.map(p => freedomSurface(...p)), deckSurface: freedomSurface, rampToe: toe, fused: true, slidesAtSeam: true,
      // Where the terrain stands a few centimetres over the road, it gives way to the pavement.
      // Only at the western landing and beyond the fork: the spans between stand metres clear,
      // and a yield there would just split their ground into more triangles. Not on the retained
      // stretch either: a yield cuts to the low edge, which left a slot under the high one at its toe.
      yieldsGround: (x: number, z: number) => (x < 2760 || x > 2965) && !retains?.(x, z),
      // Beyond the fork the carriageways share pavement. Each rising on its own to meet the ground
      // left steps up to 15 cm between them; the ground gives way there instead.
      holdsLevel: (x: number, z: number) => x > 2965 && !retains?.(x, z),
      ...(lift && { treadLift: lift }), ...(retains && { retains }) });
  }
  const on = find(TRAIL_ON);
  const landing = on ? on.pts.findIndex(p => same(p, TRAIL_LANDS)) : -1;
  const trail = on && landing > 0 && take(TRAIL_DECK);
  if (on && trail) {
    const pts = densify([...trail.pts, ...on.pts.slice(1, landing + 1)]);
    // Where the exit's shoulder reaches under the trail, the trail lies on top.
    decks.push({ kind: 'bridge', cls: on.cls, name: on.name, pts, deckNavd88M: pts.map(p => trailHeight(p[0])), deckSurface: trailSurface, rampToe: 'both', fused: true, treadLift: .02 });
    roads.splice(roads.indexOf(on), 1, { ...on, bridge: true, pts: on.pts.slice(0, landing + 1) }, { ...on, pts: on.pts.slice(landing) });
  }
  if (!decks.length) return city;
  // Paint a little way under each toe: the bridge way itself is unpainted, and the ground map's
  // blur left a strip of grass across the join.
  const groundStubs = decks.flatMap(({ cls, sub, name, pts, rampToe }) => (['start', 'end'] as const)
    .filter(end => rampToe === end || rampToe === 'both').map(end => {
      const [e, inner] = end === 'start' ? pts : [pts.at(-1)!, pts.at(-2)!];
      const length = Math.hypot(e[0] - inner[0], e[1] - inner[1]);
      const at = (m: number): P2 => [e[0] + (e[0] - inner[0]) / length * m, e[1] + (e[1] - inner[1]) / length * m];
      return { cls, sub, name, pts: [at(-STUB_M), at(same(e, SEAM_TOE) ? SEAM_STUB_M : .5)] };
    }));
  // The eastbound deck stops at the row seam, which crosses the road at a slant. Each row's paint
  // reaches past the node into the corner the other leaves bare.
  const north = name === 'east-s7' && city.roads.find(r => same(r.pts[0], SEAM_TOE));
  if (north) {
    const [e, next] = north.pts, length = Math.hypot(next[0] - e[0], next[1] - e[1]);
    const back = (m: number): P2 => [e[0] - (next[0] - e[0]) / length * m, e[1] - (next[1] - e[1]) / length * m];
    groundStubs.push({ cls: north.cls, sub: north.sub ?? undefined, name: north.name, pts: [back(SEAM_STUB_M), back(-.5)] });
  }
  const others = data.roads.filter(r => !replaced.some(pts => same(r.pts[0], pts[0]) && same(r.pts.at(-1)!, pts.at(-1)!)));
  return { ...city, roads, groundStubs, terrainTransport: { ...data, roads: [...others, ...decks] } };
}

/**
 * The ground along the z = -1300 row seam where the ramp passes it, every 5 m, NAVD88. A row in its
 * far form samples the ground every 40 m, which stands 3-4 m over the ramp beside a built row, so
 * east-far.ts gives its two cells there this rim.
 */
export const FREEDOM_RIM = { z: -1300, start: 3000, end: 3080, step: 5 };
const RIM = [294.9, 295, 295, 294.4, 294.35, 294.4, 300.8, 300.8, 300.8, 300.8, 300.9, 300.1, 298.3, 296.6, 295.7, 295.8, 296.1];

/** How far the rim at x stands off the straight line between its values at x0 and x0 + span, metres:
 * zero at both, so the far cell's other edges stay where its neighbours have them. */
export function freedomRimDelta(x: number, x0: number, span: number) {
  const at = (v: number) => RIM[Math.round((v - FREEDOM_RIM.start) / FREEDOM_RIM.step)];
  const u = (x - x0) / span;
  return at(x) - (at(x0) * (1 - u) + at(x0 + span) * u);
}

/** The loop ramp where it passes under the northern bridge (OSM way 9234734). */
const RAMP: P2[] = [[3018.83, -1336.2], [3018.13, -1328.41], [3017.93, -1320.45], [3017.89, -1312.64], [3018.83, -1303.05],
  [3019.35, -1300], [3020.22, -1294.83], [3024.85, -1278.2], [3030.79, -1262.6], [3033.31, -1257.51], [3037.92, -1249.58], [3043.05, -1242.14]];
/** Its measured grade there, NAVD88 metres (lidar either side of the bridge reads 294.3–294.5). */
const RAMP_FLOOR = 294.35;
/** Half the width the ramp is painted, then a 1:1 bank. */
const RAMP_HALF_M = 7;
/** The two abutment lines, each through both carriageways' mapped bridge ends. The first point is
 * the southern or northern end of the westbound way, the second of the eastbound way. */
const ABUTMENTS: Ends[] = [[[3033.54, -1307.55], [3038.52, -1289.66]], [[3010.52, -1267.12], [3014.78, -1249.73]]];
/** The cut stays this far inside each abutment, so the deck still lands on its own ground. */
const ABUTMENT_CLEAR_M = 6;

/** Half the paved width about the median, and how far under the road the seam's ground lies. */
const PAVED_M = 14, SEAM_CLEAR_M = .02;
const TRAIL_NORTH_Z = -1166.41, LANDING_FILL_M = 6;
/** The North Highland exit's bridge end, and the way it leaves the fork. */
export const EXIT_END: P2 = [2990.29, -1171.68], EXIT_FROM: P2 = [2974, -1164.27];

/**
 * Cuts the ground under the northern bridge down to the loop ramp. The lidar classed that bridge's
 * deck as ground, so the 5 m grid dams the ramp 7 m high. Both rows apply it from world
 * positions, so their shared z = -1300 nodes stay equal.
 */
export function freedomParkwayGround(manifest: GroundManifest, bytes: ArrayBuffer) {
  const { bounds, stepM, rows, cols, scaleM, offsetM, noData } = manifest;
  const out = bytes.slice(0), cells = new DataView(out);
  const [north, south] = ABUTMENTS;
  const middle: P2 = [(north[0][0] + south[1][0]) / 2, (north[0][1] + south[1][1]) / 2];
  /** Metres from an abutment line, positive toward the middle of the span. */
  const inside = ([a, b]: Ends, x: number, z: number) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
    const side = (px: number, pz: number) => ((px - a[0]) * dz - (pz - a[1]) * dx) / length;
    return side(x, z) * Math.sign(side(...middle));
  };
  // The trail's north landing: the ground comes up to the exit's tilted shoulder, so the trail
  // that rides on it meets earth instead of ending in the air.
  for (let row = 0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    for (let col = 0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      if (Math.hypot(x - TRAIL[0][0], z - TRAIL_NORTH_Z) > LANDING_FILL_M) continue;
      const at = 2 * (row * cols + col), raw = cells.getInt16(at, true);
      const level = Math.floor((freedomSurface(x, z) - SEAM_CLEAR_M - offsetM) / scaleM);
      if (raw !== noData && raw < level) cells.setInt16(at, level, true);
    }
  }
  // The exit's north side: drawn 14 m wide, it reaches past the real road's edge, where the ground
  // falls away. A bank comes up under it where the bridge hands over to the painted road (estimated).
  const length = Math.hypot(EXIT_END[0] - EXIT_FROM[0], EXIT_END[1] - EXIT_FROM[1]);
  const [dx, dz] = [(EXIT_END[0] - EXIT_FROM[0]) / length, (EXIT_END[1] - EXIT_FROM[1]) / length];
  for (let row = 0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    for (let col = 0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      const along = (x - EXIT_END[0]) * dx + (z - EXIT_END[1]) * dz;
      const north = (x - EXIT_END[0]) * dz - (z - EXIT_END[1]) * dx;
      if (along < -8 || along > 24 || north <= 0 || north > 20) continue;
      const fall = Math.max(0, north - 12) * .6 + Math.max(0, along - 12) * .1;
      const at = 2 * (row * cols + col), raw = cells.getInt16(at, true);
      const level = Math.floor((freedomSurface(x, z) - SEAM_CLEAR_M - fall - offsetM) / scaleM);
      if (raw !== noData && raw < level) cells.setInt16(at, level, true);
    }
  }
  for (let row = 0; row < rows; row++) {
    const z = bounds.minZ + row * stepM;
    if (z < -1345 || z > -1235) continue;
    for (let col = 0; col < cols; col++) {
      const x = bounds.minX + col * stepM;
      // Beside the seam, where a row's carve cannot reach, and north to the retained stretch's toe:
      // nodes under the pavement that stand within half a metre of the road go just below it.
      if (z >= -1330 && z <= -1285 && x >= 3025 && x <= 3060 && Math.abs(freedomOffset(x, z)) <= PAVED_M) {
        const at = 2 * (row * cols + col), raw = cells.getInt16(at, true), road = freedomSurface(x, z);
        const h = raw * scaleM + offsetM;
        if (raw !== noData && h > road - SEAM_CLEAR_M && h < road + .5)
          cells.setInt16(at, Math.floor((road - SEAM_CLEAR_M - offsetM) / scaleM), true);
      }
      if (x < 2990 || x > 3065 || ABUTMENTS.some(line => inside(line, x, z) < ABUTMENT_CLEAR_M)) continue;
      const d = Math.min(...RAMP.slice(1).map((b, i) => segDist(x, z, RAMP[i], b)));
      const limit = RAMP_FLOOR + Math.max(0, d - RAMP_HALF_M);
      const at = 2 * (row * cols + col), raw = cells.getInt16(at, true);
      if (raw !== noData && raw * scaleM + offsetM > limit) cells.setInt16(at, Math.round((limit - offsetM) / scaleM), true);
    }
  }
  return out;
}
