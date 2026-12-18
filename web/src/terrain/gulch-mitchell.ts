/** Mitchell's approach and bridge. The first and last rows tie to the
 * surrounding streets. The middle rows carry both sidewalks over the rail. */
import { pointInRing, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import type { TransportRun as Run } from './transport-data';
import type { GroundYield } from './surface';

type Point = number[];
type Row = [Point, Point, Point, Point];
type Arm = { runs: Run[]; walks: Run[]; all: Run[] };
type Section = [P2, P2, number, number];
type Kit = {
  rail: Arm;
  continuation: Arm;
  russell: Arm;
  mouth: Point[];
  turn: Point[];
  at: (p: P2, h: number) => Point;
  top: (owners: Run[], a: Point, b: Point, c: Point, color: string) => void;
  edge: (a: Point, c: Point, inside: Point, guard: boolean, land?: boolean, start?: number, end?: number) => void;
  ground: (x: number, z: number) => number | null;
  zero: number;
  yields: GroundYield[];
};

// North to south along each row. Heights are in NAVD88 metres. The
// Mitchell inventory (12153500) gives 23 m with 3.6 m walks on the span.
const approach: Section[] = [
  [[-627.4, 5.2], [-631.8, 21.8], 319.6, 2.4],
  [[-617.3, 8.2], [-622.7, 24.9], 319.65, 2.7],
  [[-606, 12.6], [-614, 29.1], 320.45, 3],
  [[-597, 16.6], [-607.2, 35.4], 321.03, 3.2],
  [[-589.1, 20.5], [-600.4, 39.2], 321.55, 3.4],
  [[-581.2, 25], [-593.6, 44.8], 321.68, 3.6],
  [[-575, 28.7], [-587.2, 48.9], 322.18, 3.6],
  [[-565.3, 32.9], [-577.7, 52.25], 323.1, 3.6],
  [[-538.6, 50], [-551, 69.35], 324.35, 3.6],
  [[-521.8, 60.8], [-534.2, 80.15], 324.28, 3.6],
  [[-502, 73.5], [-514.4, 92.85], 323.7, 3.6],
];
// The crosswalk is a marked, flush strip in the west approach. Keep the
// existing through road open to Russell between the two corner returns.
const west: Section = [[-488.6, 82.05], [-501.1, 101.45], 323.3, 3.6];
const east: Section = [[-471.1, 93.3], [-483.6, 112.7], 323.3, 3.6];
const exit: Section[] = [
  [[-451.5, 106.2], [-463.6, 125.2], 322.85, 3.3],
  [[-414, 130.3], [-425.9, 148.9], 321.95, 3.1],
  [[-386.1, 148.8], [-398, 167.2], 321.3, 3.1],
  [[-378, 154.7], [-389.2, 171], 321.3, 2.6],
  [[-373.5, 162.5], [-380.6, 173.2], 321.3, 1.5],
];
const rows = [...approach, west, east, ...exit];
const outline = [...rows.map((r) => r[0]), ...rows.map((r) => r[1]).reverse()];
export const mitchellFootprint = (x: number, z: number) =>
  x >= -632 && x <= -373 && z >= 5 && z <= 174 && pointInRing(x, z, outline);

export function drawMitchell({ rail, continuation, russell, mouth, turn, at, top, edge, ground, zero, yields }: Kit) {
  const mix = (a: Point, b: Point, t: number) => a.map((v, i) => v + (b[i] - v) * t);
  const lift = ([x, y, z]: Point, h: number) => [x, y + h, z];
  const span = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const deck = rows.map(([p, q, h, w], i): Row => {
    const a = at(p, h),
      b = at(q, h),
      t = w / span(a, b);
    const r: Row = [a, mix(a, b, t), mix(b, a, t), b];
    if (i === 0 || i === rows.length - 1) for (const v of r) v[1] = ground(v[0], v[2])! + 0.02;
    // The first row straddles the low bank by the tower. Carry the
    // street grade across both wheel tracks instead of twisting the lane.
    if (i === 0) r[1][1] = r[2][1] = ground(-629.79, 14.82)! + 0.02;
    return r;
  });
  const fork = approach.length;
  const [left, right] = [deck[fork], deck[fork + 1]];
  function quad(owners: Run[], a: Point, b: Point, c: Point, d: Point, color: string) {
    top(owners, a, b, c, color);
    top(owners, a, c, d, color);
  }
  function stripe(a: Point, b: Point, c: Point, d: Point, t: number, width: number, color: string) {
    const point = (u: Point, v: Point, s: number) => lift(mix(u, v, t + s / span(u, v)), 0.032);
    quad([], point(a, b, -width), point(a, b, width), point(c, d, width), point(c, d, -width), color);
  }
  // A kerb upstand between the walkway and asphalt goes flush through
  // mapped crossings. Keep it outside the surface used by vehicle queries.
  function walk(owners: Run[], a: Point, b: Point, c: Point, d: Point, ha: number, hb: number) {
    const u = lift(b, ha),
      v = lift(d, hb);
    quad(owners, lift(a, ha), u, v, lift(c, hb), PAL.sidewalk);
    if (ha || hb) quad([], b, d, v, u, PAL.concrete);
  }
  function bank(r: Row, s: Row) {
    const ring = [r[0], r[3], s[3], s[0]];
    const floor = Math.min(r[1][1], r[2][1], s[1][1], s[2][1]) - 0.025;
    if (ring.some(([x, y, z]) => ground(x, z)! > y - 0.05))
      yields.push({ ring: ring.map(([x, , z]) => [x, z]), floor: () => floor });
  }
  const kerb = (i: number) =>
    i <= 1 || i === 4 || i === 5 || i === fork || i === fork + 1 || i >= deck.length - 2 ? 0 : 0.11;
  for (let j = 1; j < deck.length; j++) {
    const a = deck[j - 1],
      c = deck[j];
    const joint = j === fork + 1,
      elliott = j === 5;
    const owners =
      j === fork
        ? [...rail.all, ...continuation.walks, russell.walks[1]]
        : j < fork
          ? rail.all
          : joint
            ? [...rail.all, ...continuation.all, ...russell.all]
            : continuation.all;
    const ha = kerb(j - 1),
      hb = kerb(j);
    quad(owners, a[1], a[2], c[2], c[1], PAL.asphalt);
    if (joint) quad(owners, a[0], a[1], c[1], c[0], PAL.asphalt);
    else walk(owners, a[0], a[1], c[0], c[1], ha, hb);
    if (elliott) {
      quad(owners, a[2], a[3], c[3], c[2], PAL.asphalt);
      // Elliott runs south from the junction. Land across the whole mouth,
      // on the ground street below the tagged Mitchell approach.
      const toe = (x: number) => [x, ground(x, 54)! + 0.02, 54];
      const p = toe(-600.2),
        q = toe(-592.2);
      quad(rail.runs, a[3], p, q, c[3], PAL.asphalt);
      for (const t of [0.15, 0.75]) stripe(a[2], a[3], c[2], c[3], t, 0.08, PAL.lineWhite);
      edge(a[3], p, q, false, true);
      edge(c[3], q, p, false, true);
    } else walk(owners, a[3], a[2], c[3], c[2], ha, hb);
    const land = j <= 6 || j >= deck.length - 2;
    if (land) bank(a, c);
    for (const k of [0, 3]) {
      if ((joint && k === 0) || (elliott && k === 3)) continue;
      const cap = (i: number) => (i === 0 || i === deck.length - 1 || (k === 3 && i <= 6) ? 0 : 0.85);
      const start = cap(j - 1),
        end = cap(j);
      edge(lift(a[k], ha), lift(c[k], hb), a[1], !!(start || end), land, start, end);
    }
    if (!joint && !elliott && j < deck.length - 1) stripe(a[1], a[2], c[1], c[2], 0.5, 0.09, PAL.lineYellow);
    if (j === fork || j === deck.length - 1) {
      // Crosswalk belongs to the same surface, including the D69 return.
      const atEnd = j === fork;
      for (const dist of [0.25, 2.4]) {
        const along = (p: Point, q: Point) => lift(mix(p, q, atEnd ? 1 - dist / span(p, q) : dist / span(p, q)), 0.035);
        const p = along(a[1], c[1]),
          q = along(a[2], c[2]);

        const step = (v: Point, w: Point) => mix(v, w, 0.15 / span(v, w));
        quad([], p, q, step(q, a[2]), step(p, a[1]), PAL.lineWhite);
      }
    }
  }
  // Split only Russell's south mouth. The existing north road and west
  // footway keep their sampled cut vertices, including the driveway tie.

  const [outer, inner] = turn.sort((a, b) => a[0] - b[0]);
  const [u, v] = mouth.sort((a, b) => a[0] - b[0]);
  const start: Row = [outer, u, v, v];
  const stop: Row = [left[0], mix(left[0], right[0], 0.2), mix(left[0], right[0], 0.8), right[0]];
  const mid: Row = [at([-489, 80], 323.3), at([-485, 81], 323.3), at([-474, 85], 323.3), at([-471, 86], 323.3)];
  quad(russell.all, outer, inner, mid[1], mid[0], PAL.sidewalk);
  top(russell.all, inner, u, mid[1], PAL.sidewalk);
  // The two retained rows are nearly a metre apart in height. Protect
  // the inside of the raised sidewalk until the road catches up.
  edge(inner, mix(inner, mid[1], 0.7), outer, true, false, 0.85, 0);
  for (const [a, c] of [
    [start, mid],
    [mid, stop],
  ]) {
    quad(russell.all, a[1], a[2], c[2], c[1], PAL.asphalt);
    if (a === mid) quad(russell.all, a[0], a[1], c[1], c[0], PAL.sidewalk);
    if (a === start) top(russell.all, v, c[3], c[2], PAL.sidewalk);
    else quad(russell.all, a[2], a[3], c[3], c[2], PAL.sidewalk);
    edge(a[0], c[0], a[1], true);
    edge(a[3], c[3], a[1], true);
  }
  for (const t of [0.25, 0.75]) stripe(mid[1], stop[1], mid[2], stop[2], t, 0.08, PAL.lineWhite);
}
