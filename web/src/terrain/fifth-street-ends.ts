import landbridges from '../city/fixtures/midtown-connector/landbridges.json';
import { inConnectorLanes } from './connector-paint';
import type { GroundManifest } from './grid';
import type { GroundYield } from './surface-build';
import { DECK_LIFT } from './transport-data';

/**
 * Fifth Street's park deck meets the land flush at both ends (Sam, 2026-12-06): the ground is raised
 * to the deck, easing back into the surveyed grade, with no hollow, step or abutment face. Raise
 * only: a lowered node is how a hollow forms. The fill is illustrative.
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
/** The station the deck starts at, at offset t. North of the walk Williams Street runs beside the
 * east abutment, on land: the north deck starts west of its sidewalk. */
export const parkEastEnd = (t: number) => t > FIFTH_PARK.walkOuter ? 11 : 0;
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
/** Each end: how far out the fill eases back to the surveyed grade. */
const ENDS = [{ at: 0, out: -1, reach: 25 }, { at: FIFTH_LENGTH, out: 1, reach: 35 }];

/** The station of a plan point along the deck. */
export const fifthStation = (x: number, z: number) => (x - east[0]) * along[0] + (z - east[1]) * along[1];
const stations = deck.pts.map(([x, z]) => fifthStation(x, z));
/** The measured deck height (NAVD88) at a station, held past both ends. */
export function deckAt(s: number) {
  let i = 1;
  while (i < stations.length - 1 && stations[i] < s) i++;
  const u = Math.max(0, Math.min(1, (s - stations[i - 1]) / (stations[i] - stations[i - 1])));
  return deck.heights[i - 1] + u * (deck.heights[i] - deck.heights[i - 1]);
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
  for (const { at, out, reach } of ENDS) {
    const end = deckAt(at) + DECK_LIFT, grade = (deckAt(at) - deckAt(at - out * 10)) / 10;
    const far = sample(fifthPoint(at + out * reach, 0));
    const before = sample(fifthPoint(at + out * (reach - 5), 0)), after = sample(fifthPoint(at + out * (reach + 5), 0));
    if (far === null || before === null || after === null) continue;
    const farGrade = (after - before) / 10;
    /** The street's height `d` metres out: a cubic from the deck's end and grade to the ground's. */
    const eased = (d: number) => {
      const u = d / reach, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * end + (u3 - 2 * u2 + u) * reach * grade +
        (3 * u2 - 2 * u3) * far + (u3 - u2) * reach * farGrade;
    };
    for (let row = 0; row < m.rows; row++) for (let col = 0; col < m.cols; col++) {
      const x = m.bounds.minX + col * m.stepM, z = m.bounds.minZ + row * m.stepM;
      const s = (x - east[0]) * along[0] + (z - east[1]) * along[1];
      const t = -(x - east[0]) * along[1] + (z - east[1]) * along[0];
      const abutment = out < 0 ? parkEastEnd(t) : at;
      const d = out * (s - abutment), side = Math.max(FIFTH_PARK.south - t, t - FIFTH_PARK.north);
      // One cell in under the deck, so the end has no slope down to the unfilled node.
      if (d < -m.stepM || d > reach || side >= SIDE_M || inConnectorLanes(x, z, m.stepM)) continue;
      const here = node(row, col);
      if (here === null) continue;
      const target = d < 0 ? deckAt(s) + DECK_LIFT - UNDER_M : eased(d);
      if (target <= here) continue;
      const share = Math.min(1, 1 - side / SIDE_M);
      cells.setInt16(2 * (row * m.cols + col), Math.round((here + share * (target - here) - m.offsetM) / m.scaleM), true);
    }
  }
  return filled;
}

/**
 * Williams Street passes the south-east corner closer to the Connector's cut than the 5 m grid can
 * fill without humping the lanes below, so its ground is graded to the exact outline instead.
 */
export function fifthCornerGrade(sceneZero: number): GroundYield[] {
  const level = deckAt(0) + DECK_LIFT - sceneZero - 0.03;
  return [{ grade: true, ring: [[0, -10], [-6, -10], [-6, FIFTH_PARK.south], [0, FIFTH_PARK.south]].map(([s, t]) => fifthPoint(s, t)),
    floor: (_x, _z, original) => Math.max(original ?? level, level) }];
}
