import floors from '../../../pipeline/prototypes/midtown-connector/landbridge-floors.json';
import landbridges from '../city/fixtures/midtown-connector/landbridges.json';
import { inConnectorLanes } from './connector-paint';
import type { GroundManifest } from './grid';
import type { GroundYield } from './surface-build';
import { DECK_LIFT } from './transport-data';

/**
 * Fifth Street's park deck meets the land flush at both ends (Sam, 2026-12-06): past each end the
 * ground is raised to the deck, easing back into the surveyed grade, with no hollow, step or abutment
 * face. The grid fill only raises: a lowered node is how a hollow forms. The fill is illustrative.
 */
const deck = landbridges[0];
const [east, west] = [deck.pts[0], deck.pts.at(-1)!];
export const FIFTH_LENGTH = Math.hypot(west[0] - east[0], west[1] - east[1]);
const along = [(west[0] - east[0]) / FIFTH_LENGTH, (west[1] - east[1]) / FIFTH_LENGTH];
/** A deck-frame point: `s` metres from the east end toward the west, `t` across. */
export const fifthPoint = (s: number, t: number): [number, number] =>
  [east[0] + along[0] * s - along[1] * t, east[1] + along[1] * s + along[0] * t];

/** Offsets from the Fifth Street centreline, north positive (metres): the 48 ft roadway, the 24 ft
 * walks and the landscaped decks' outer edges (2018 lidar; ASPIRE Winter 2008: 223 ft 3 in wide). */
export const FIFTH_PARK = { roadHalf: 7.3, walkOuter: 14.6, north: 36.6, south: -31.4 } as const;
/** The deck's tread across, as strips: offsets as FIFTH_PARK's, and the colour where the street or
 * walk colour is not it (red brick curb bands; the board's park green). */
/** The park deck's own tread colours, beside the board's street and walk (road-lint.ts reads both). */
export const FIFTH_LAWN = '#adbe90', FIFTH_BRICK = '#9a6b5a';
export const FIFTH_STRIPS: { from: number; to: number; tread?: string }[] = [
  { from: FIFTH_PARK.walkOuter, to: FIFTH_PARK.north, tread: FIFTH_LAWN },
  { from: FIFTH_PARK.south, to: -FIFTH_PARK.walkOuter, tread: FIFTH_LAWN },
  { from: FIFTH_PARK.roadHalf + 1.6, to: FIFTH_PARK.walkOuter },
  { from: -FIFTH_PARK.walkOuter, to: -FIFTH_PARK.roadHalf - 1.6 },
  { from: FIFTH_PARK.roadHalf, to: FIFTH_PARK.roadHalf + 1.6, tread: FIFTH_BRICK },
  { from: -FIFTH_PARK.roadHalf - 1.6, to: -FIFTH_PARK.roadHalf, tread: FIFTH_BRICK },
  { from: -FIFTH_PARK.roadHalf, to: FIFTH_PARK.roadHalf },
];
/** The station the deck starts at, at offset t. North of the walk Williams Street runs beside the
 * east abutment, on land: the north deck starts west of its sidewalk. */
export const parkEastEnd = (t: number) => t > FIFTH_PARK.walkOuter ? 10 : 0;
/** The side fall-off of the fill beyond the deck's outer edges. */
const SIDE_M = 12;
/** The whole deck's plan outline (closed ring). */
export const fifthOutline = (): [number, number][] => {
  const { walkOuter, north, south } = FIFTH_PARK;
  return [[0, south], [0, walkOuter], [parkEastEnd(north), walkOuter], [parkEastEnd(north), north], [FIFTH_LENGTH, north], [FIFTH_LENGTH, south]]
    .map(([s, t]) => fifthPoint(s, t));
};
/** Under the deck the ground stays this far below the tread, so the two never flicker. */
const UNDER_M = 0.05;
/** Each end: how far out the fill eases back to the surveyed grade, and how far under the deck its
 * finish reaches (the Connector's lanes pass close by the east end; the west bank stands higher). */
const ENDS = [{ at: 0, out: -1, reach: 25, under: 3 }, { at: FIFTH_LENGTH, out: 1, reach: 35, under: 8 }];

/** The offset of a plan point from the deck's centreline, north positive. */
export const fifthOffset = (x: number, z: number) => -(x - east[0]) * along[1] + (z - east[1]) * along[0];
/** The surveyed heights, with the west tip eased 3 cm so the deck's last grade break stays under 2%. */
const heights = deck.heights.map((h, i) => i === deck.heights.length - 1 ? h - 0.03 : h);
/** The station of a plan point along the deck. */
export const fifthStation = (x: number, z: number) => (x - east[0]) * along[0] + (z - east[1]) * along[1];
const stations = deck.pts.map(([x, z]) => fifthStation(x, z));
/** The measured deck height (NAVD88) at a station, held past both ends. */
export function deckAt(s: number) {
  let i = 1;
  while (i < stations.length - 1 && stations[i] < s) i++;
  const u = Math.max(0, Math.min(1, (s - stations[i - 1]) / (stations[i] - stations[i - 1])));
  return heights[i - 1] + u * (heights[i] - heights[i - 1]);
}

/** A cubic from height `a` at grade `da` to height `b` at grade `db`, `d` of `length` along. */
function hermite(d: number, length: number, a: number, da: number, b: number, db: number) {
  const u = d / length, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * length * da + (3 * u2 - 2 * u3) * b + (u3 - u2) * length * db;
}

export function fifthStreetGround(m: GroundManifest, bytes: ArrayBuffer): ArrayBuffer {
  const raw = new DataView(bytes);
  const node = (row: number, col: number) => {
    const v = raw.getInt16(2 * (row * m.cols + col), true);
    return v === m.noData ? null : m.offsetM + v * m.scaleM;
  };
  const sample = ([x, z]: [number, number]) => {
    const fx = (x - m.bounds.minX) / m.stepM, fz = (z - m.bounds.minZ) / m.stepM;
    const col = Math.floor(fx), row = Math.floor(fz);
    if (col < 0 || row < 0 || col >= m.cols - 1 || row >= m.rows - 1) return null;
    const [a, b, c, d] = [node(row, col), node(row, col + 1), node(row + 1, col), node(row + 1, col + 1)];
    if (a === null || b === null || c === null || d === null) return null;
    const u = fx - col, v = fz - row;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  const filled = bytes.slice(0), cells = new DataView(filled);
  // The bare-earth survey bridges the deck's hole, humping the outer lanes up to its girders: under
  // the deck the ground drops to the pavement inferred from both portals (landbridge-floor.py).
  for (const [index, navd] of (floors as Record<string, number[][]>)[m.sha256] ?? []) {
    const x = m.bounds.minX + (index % m.cols) * m.stepM, z = m.bounds.minZ + Math.floor(index / m.cols) * m.stepM;
    const s = fifthStation(x, z), t = -(x - east[0]) * along[1] + (z - east[1]) * along[0];
    // Never past either end: that is land, which meets the deck. A drawn lane is never land.
    if (s > 0 && s < FIFTH_LENGTH && (s > parkEastEnd(t) || inConnectorLanes(x, z))) cells.setInt16(2 * index, Math.round((navd - m.offsetM) / m.scaleM), true);
  }
  for (const { at, out, reach } of ENDS) {
    const end = deckAt(at) + DECK_LIFT, grade = (deckAt(at) - deckAt(at - out * 10)) / 10;
    const far = sample(fifthPoint(at + out * reach, 0));
    const before = sample(fifthPoint(at + out * (reach - 5), 0)), after = sample(fifthPoint(at + out * (reach + 5), 0));
    if (far === null || before === null || after === null) continue;
    const farGrade = (after - before) / 10;
    const eased = (d: number) => hermite(d, reach, end, grade, far, farGrade);
    for (let row = 0; row < m.rows; row++) for (let col = 0; col < m.cols; col++) {
      const x = m.bounds.minX + col * m.stepM, z = m.bounds.minZ + row * m.stepM;
      const s = (x - east[0]) * along[0] + (z - east[1]) * along[1];
      const t = -(x - east[0]) * along[1] + (z - east[1]) * along[0];
      const abutment = out < 0 ? parkEastEnd(t) : at;
      const d = out * (s - abutment), side = Math.max(FIFTH_PARK.south - t, t - FIFTH_PARK.north);
      // One cell in under the deck, so the end has no slope down to the unfilled node.
      if (d < -m.stepM || d > reach || side >= SIDE_M || inConnectorLanes(x, z, m.stepM)) continue;
      const v = cells.getInt16(2 * (row * m.cols + col), true);
      if (v === m.noData) continue;
      const here = m.offsetM + v * m.scaleM;
      const target = d < 0 ? deckAt(s) + DECK_LIFT - UNDER_M : eased(d);
      if (target <= here) continue;
      const share = Math.min(1, 1 - side / SIDE_M);
      cells.setInt16(2 * (row * m.cols + col), Math.round((here + share * (target - here) - m.offsetM) / m.scaleM), true);
    }
  }
  return filled;
}

/** The finished surface runs this far out from each end, in slices of SLICE_M, and gives way to the
 * surveyed ground over its last RELEASE_M. */
const GRADE_M = 75, SLICE_M = 2.5, RELEASE_M = 15, LAP_M = 0.12;
/** Off the street, the grade holds this far out, then eases back over the same again. */
const LAWN_M = 15, VERGE_M = 4;
/** The ledge under each end of the deck, just inside the distance the floor holds it up. */
const LIP_M = 0.55;
/** How far north of the park Williams Street takes to return to the surveyed ground. */
const NORTH_EASE_M = 20;
/** The street and walks' graded half-width, a ground cell wider than the walks so the Low tier's
 * triangles take no slope from beside them. */
const STREET_HALF_M = FIFTH_PARK.walkOuter + 8;

/**
 * The ground's finish at both ends, cut to exact outlines: the 5 m grid and its 0.1 m height steps
 * cannot hold a grade to 2%, or reach the south-east corner without humping the lanes below.
 * `ground` is the filled grid's height, in scene metres.
 */
export function fifthGrades(sceneZero: number, ground: (x: number, z: number) => number | null): GroundYield[] {
  const quad = (s0: number, s1: number, t0: number, t1: number) =>
    [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => fifthPoint(s, t));
  const out: GroundYield[] = [];
  for (const { at, out: way, under } of ENDS) {
    const tread = deckAt(at) + DECK_LIFT - sceneZero - 0.01;
    // The street's height `d` metres out: a cubic from the tread, at the deck's own grade, to the
    // surveyed ground and its grade at the far end.
    const sample = (d: number) => ground(...fifthPoint(at + way * d, 0)) ?? tread;
    const far = sample(GRADE_M - RELEASE_M), farGrade = (sample(GRADE_M - RELEASE_M + 5) - sample(GRADE_M - RELEASE_M - 5)) / 10;
    const near = (deckAt(at) - deckAt(at - way * 2)) / 2, reach = GRADE_M - RELEASE_M;
    const height = (d: number) => d < reach ? hermite(d, reach, tread, near, far, farGrade) : far + farGrade * (d - reach);
    const floor = (x: number, z: number, original?: number) => {
      const s = fifthStation(x, z), t = -(x - east[0]) * along[1] + (z - east[1]) * along[0];
      if (way * (s - at) < -0.01) {
        // Under the deck: close the seam at the abutment, and cut whatever stands through the tread.
        const below = deckAt(s) + DECK_LIFT - sceneZero - UNDER_M;
        return way * (s - at) > -0.6 ? below : Math.min(original ?? below, below);
      }
      const d = Math.max(0, Math.min(GRADE_M, way * (s - at)));
      const street = Math.abs(t) - STREET_HALF_M;
      const beside = Math.max(FIFTH_PARK.south - t, t - FIFTH_PARK.north);
      // Beside the street the grade eases out over the verge; beside the deck's lawns it also holds
      // for LAWN_M and then gives way.
      const clamp = (v: number) => Math.max(0, Math.min(1, v));
      const hold = clamp(2 - d / LAWN_M);
      const held = hold * hold * (3 - 2 * hold);
      // North of the park's east end Williams Street gives way at the same rate as its land west of
      // the abutment line (below), so the two meet without a step.
      const williams = way < 0 && t > FIFTH_PARK.north ? held * clamp(1 - (t - FIFTH_PARK.north) / NORTH_EASE_M) : 0;
      const side = Math.max(clamp(1 - street / VERGE_M), Math.min(held, clamp(1 - beside / VERGE_M)), williams);
      const share = side * Math.min(1, (GRADE_M - d) / RELEASE_M);
      return original === undefined ? height(d) : original + share * (height(d) - original);
    };
    // The part under the deck is a ring of its own, so the ground has a vertex on the abutment line.
    // It starts with a LIP_M ledge just below the tread: without a vertex line there the ground fell
    // straight from the seam, which inked as a dash in every grid cell.
    for (const [near, far] of [[0, LIP_M], [LIP_M, under]])
      out.push({ grade: true, crisp: true, floor, ring: quad(at - way * far, at - way * near, FIFTH_PARK.south, at ? FIFTH_PARK.north : FIFTH_PARK.walkOuter - 2) });
    for (let from = 0; from < GRADE_M; from += SLICE_M) {
      const wide = from < 2 * LAWN_M;
      // Slices lap each other: rings that only touch leave pinholes, which ink as dots.
      const slice = (t0: number, t1: number) => out.push({ grade: true, crisp: true, floor, ring: quad(at + way * from, at + way * (from + SLICE_M + LAP_M), t0, t1) });
      if (!wide) { slice(-STREET_HALF_M - VERGE_M, STREET_HALF_M + VERGE_M); continue; }
      // Each verge is a strip of its own, so the ground has vertices on the deck's own edges and
      // gives way from there, not from the last grid node inside them.
      slice(FIFTH_PARK.south, FIFTH_PARK.north);
      slice(FIFTH_PARK.south - VERGE_M, FIFTH_PARK.south + LAP_M);
      slice(FIFTH_PARK.north - LAP_M, FIFTH_PARK.north + (way < 0 ? NORTH_EASE_M : VERGE_M));
    }
  }
  // Williams Street's land north-east of the north deck, up to the deck's own start. Past the park
  // it eases back to the surveyed ground, in slices so the ease has vertices to follow.
  const north = deckAt(0) + DECK_LIFT - sceneZero - 0.01;
  const edge = parkEastEnd(FIFTH_PARK.north) + 0.3;
  const eased = (x: number, z: number, original?: number) => {
    const t = -(x - east[0]) * along[1] + (z - east[1]) * along[0];
    const share = Math.max(0, Math.min(1, 1 - (t - FIFTH_PARK.north) / NORTH_EASE_M));
    if (t < FIFTH_PARK.walkOuter - 0.01) return north - 0.04;
    return original === undefined ? north : original + share * (north - original);
  };
  // Its south-west corner is cut back under the walk, where the lanes come nearest.
  out.push({ grade: true, crisp: true, ring: [[0, FIFTH_PARK.walkOuter - 2], [8.5, FIFTH_PARK.walkOuter - 2], [edge, FIFTH_PARK.walkOuter + 2], [edge, FIFTH_PARK.north], [0, FIFTH_PARK.north]]
    .map(([s, t]) => fifthPoint(s, t)), floor: eased });
  for (let t = FIFTH_PARK.north; t < FIFTH_PARK.north + NORTH_EASE_M; t += SLICE_M)
    // The same west line as the ring above: a second line a little further out split one ground
    // triangle and not its neighbour, a crack that inked as dots.
    out.push({ grade: true, crisp: true, ring: quad(0, edge, t - LAP_M, t + SLICE_M), floor: eased });
  return out;
}
