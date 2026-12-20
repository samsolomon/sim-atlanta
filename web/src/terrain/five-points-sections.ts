import { cutPoint, cutSection, excavation } from './five-points-frame';
import type { P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { gulchInterval } from './gulch-sections';
import type { GroundYield } from './surface';
import type { TransportRun as Run } from './transport-data';

type Point = number[];
type Row = [station: number, outer: number, curb: number, oppositeCurb: number, opposite: number, height?: number];
type Kit = {
  at: (p: P2, h: number) => Point;
  top: (owners: Run[], a: Point, b: Point, c: Point, color: string) => void;
  edge: (a: Point, b: Point, inside: Point, guard: boolean, land: boolean) => void;
  ground: (x: number, z: number) => number | null;
  zero: number;
  positions: number[];
  treads: Map<Run, number[]>;
  yields: GroundYield[];
};

/** Only bind complete, directed intervals. Wall has ground paint and no
 * structural centreline. Its two walks share the same cross-section.
 * D249 (parking aisle) and the two walks beyond Wall retain their profiles. */
export function fivePointsSections(roads: Run[]) {
  function interval(a: P2, b: P2, cls = 'footway') {
    const { run, i, j } = gulchInterval(roads, cls, a, b);
    if (
      i ||
      j !== run.pts.length - 1 ||
      run.kind !== 'bridge' ||
      run.deckNavd88M ||
      (cls === 'footway' && run.sub !== 'sidewalk')
    )
      throw Error('Changed Five Points span at ' + a);
    return run;
  }
  const pryor = [
    interval([169.33, 108.06], [150.89, 134.28], 'secondary'),
    interval([160.53, 135.39], [197.22, 79.52]),
  ];
  const wall = [interval([294.12, 136.5], [207.29, 62.98]), interval([197.22, 79.52], [283.66, 150.58])];
  const central = [
    interval([243.78, 213.55], [259.16, 193.58], 'secondary'),
    interval([283.66, 150.58], [236.67, 208.66]),
    interval([249.95, 217.8], [296.12, 163.86]),
    interval([299.87, 137.36], [294.12, 136.5]),
    interval([296.12, 163.86], [310.4, 145.71]),
  ];

  const drive = interval([251.52, 203.51], [266.45, 213.65], 'service');
  const westWalk = interval([319.27, 107.54], [299.87, 137.36]);
  const eastWalk = interval([310.4, 145.71], [332.74, 117.53]);

  function draw({ at, top, edge, ground, zero, yields, positions, treads }: Kit) {
    // Use the actual cap of the retained mesh. D249 starts on the street
    // centreline, but only the part beyond the sidewalk needs its own deck.
    function cap(run: Run, centre: P2) {
      const points = new Map<number, Point>();
      for (const i of treads.get(run) ?? [])
        for (let j = i; j < i + 3; j++) {
          const [x, y, z] = positions.slice(3 * j, 3 * j + 3);
          points.set(x, [x, y, z]);
        }
      const distance = (p: Point) => Math.hypot(p[0] - centre[0], p[2] - centre[1]);
      const pair = [...points.values()].sort((a, b) => distance(a) - distance(b)).slice(0, 2);
      const [a, b] = pair;
      if (!b || distance(b) > 3.5 || Math.abs(Math.hypot(a[0] - b[0], a[2] - b[2]) - (run === drive ? 4 : 2)) > 0.01)
        throw Error('Missing Five Points landing at ' + centre);
      return pair.sort(([x], [u]) => x - u);
    }
    const [start, end] = cap(drive, drive.pts[1]);
    const entrance = (p: Point) => {
      const [s, u] = cutSection([p[0], p[2]]);
      const r = station([u, right, 111.6, 122.6, s, 319.71]);
      r[3] = p;
      return r;
    };
    // Rows in the cut frame, from one outside edge through both kerbs to
    // the other edge. The end streets run across the tracks, Wall along.
    // Heights are inferred from approach grades, in NAVD88 metres.
    function station([u, l, a, b, r, h]: Row, along = false) {
      return [l, a, b, r].map((s) => {
        const p = along ? cutPoint(u, s) : cutPoint(s, u);
        return at(p, h ?? ground(...p)! + zero + 0.025);
      });
    }
    // The last four rows of each crossing (before any exit row) give
    // Wall its actual vertices. Never interpolate a second corner.
    function section(arm: Run[], points: Point[][], join = -1) {
      const tied = arm === pryor ? 3 : 0;
      for (let i = 1; i < points.length; i++) {
        const p = points[i - 1],
          q = points[i];
        const joinsWall = join >= 0 && i > join && i <= join + 3;
        const mouth = joinsWall && i === join + 2;
        const garage = p[3] === start && q[3] === end;
        const runs = joinsWall
          ? [...arm, ...wall]
          : arm === central && (garage || q[3] === start)
            ? [...arm, drive]
            : arm;
        const ring = [p[0], p[3], q[3], q[0]];
        for (let k = 0; k < 3; k++) {
          const color =
            k === 1 || (garage && k === 2) || (mouth && (k === tied || k + 1 === tied)) ? PAL.asphalt : PAL.sidewalk;
          top(runs, p[k], p[k + 1], q[k + 1], color);
          top(runs, p[k], q[k + 1], q[k], color);
        }
        for (const k of [0, 3]) {
          if ((joinsWall && k === tied) || (garage && k === 3)) continue;
          // Protect exposed shoulders by the driveway, Wall and the north landing.
          const guard =
            (arm === central &&
              ((k === 3 && (i <= 2 || (i >= join - 1 && i <= join + 1))) || (k === 0 && i === points.length - 1))) ||
            (arm === wall && k === 3 && i >= 2);
          edge(p[k], q[k], p[1], guard, k !== tied || arm === wall);
        }
        if (!mouth) {
          // A twisted approach hides a straight stripe. Follow the same
          // p[1]–q[2] diagonal as the carriageway, including at the caps.
          const mark = (a: Point, b: Point, t: number) => a.map((v, k) => v + t * (b[k] - v) + (k === 1 ? 0.025 : 0));
          const stripe = (a: Point, b: Point, c: Point, d: Point) => {
            top([], a, b, c, PAL.lineYellow);
            top([], a, c, d, PAL.lineYellow);
          };
          const left = mark(p[1], q[2], 0.489),
            right = mark(p[1], q[2], 0.511);
          stripe(mark(p[1], p[2], 0.489), mark(p[1], p[2], 0.511), right, left);
          stripe(left, right, mark(q[1], q[2], 0.511), mark(q[1], q[2], 0.489));
        }
        // Keep the terrain just below the street where the approach DEM
        // rises through it. The slot itself has no terrain to lower.
        const floor = Math.min(...ring.map((p) => p[1])) - 0.04;
        yields.push({ ring: ring.map(([x, , z]) => [x, z]), floor: () => floor });
      }
      return points.slice(join, join + 4).map((row) => row[tied]);
    }
    const { pryor: west, central: east, south, north } = excavation;
    const left = west - 0.42,
      right = east + 0.42;
    const from = section(
      pryor,
      (
        [
          [-30, -11, -8.4, 2.4, left],
          [-25.8, -12, -9, 2, left, 319.72],
          [south, -13, -10, 1, left, 319.85],
          [north, -17, -14, -2.4, left, 320.07],
          [10, -18, -15, -3, 1, 320.08],
          [28, -21, -18, -6, -2.6, 319.99],
          [44, -23, -20, -9.5, -6, 319.49],
          [50.8, -24, -21.5, -10.5, -6, 319.35],
          [59.8, -25, -22.5, -11.5, -6, 319.05],
          [66.5, -26, -23, -12, -6, 318.92],
        ] satisfies Row[]
      ).map((r) => station(r)),
      6,
    );
    const crossing = (
      [
        [-26, 110, 113, 125, 128],
        [-20, right, 112, 124, 127.5, 319.7],
        [south, right, 111.8, 123.8, 127.5, 319.7],
        [north, right, 110, 122, 126, 319.71],
        [10, 105, 110, 121, 125.8, 319.71],
        [26, 104, 109.5, 120.5, 125, 319.63],
        [53, 100, 108.6, 119.6, 123.5, 318.91],
        [59.5, 100, 108.4, 119.4, 123, 318.7],
        [68.5, 100, 108.8, 119, 122, 318.44],
        [73, 100, 108.65, 119, 121.6, 318.28],
      ] satisfies Row[]
    ).map((r) => station(r));
    crossing.splice(3, 0, entrance(start), entrance(end));
    crossing.push([...cap(westWalk, westWalk.pts.at(-1)!), ...cap(eastWalk, eastWalk.pts[0])]);
    const to = section(central, crossing, 8);
    section(wall, [
      from,
      station([0, 45, 51.2, 60.2, 67, 319.22], true),
      station([55, 49.4, 56.1, 65.1, 70, 318.81], true),
      to,
    ]);
  }
  return { owners: [...pryor, ...central, ...wall], drive, draw };
}
