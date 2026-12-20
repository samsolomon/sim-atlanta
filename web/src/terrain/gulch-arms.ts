/** Upper streets only. Resolve the reviewed intervals once during the downtown
 * bake. A change in the lower network must never select another deck nearby. */
import { Builder, pointInRing, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { gulchSections as sections, gulchPieces, gulchInterval, gulchJunctions } from './gulch-sections';
import type { TransportRun } from './transport-data';
import { fivePointsSections } from './five-points-sections';
import { drawGarage } from './gulch-garage';
import { drawUpperMlk, onMlkLanding } from './gulch-mlk';
import { drawMitchell, mitchellFootprint } from './gulch-mitchell';
import type { GroundYield } from './surface';
import fixture from '../city/fixtures/gulch-slab.json';

type Run = TransportRun;
type Point = number[]; // x, scene y, z
type Row = [Point, Point, Point, Point]; // edge, curb, curb, edge
type Cut = { x: number };

// The inner edge has 56 m after the fixed arena ramp. The 326.2 m scan
// would demand almost 9% there. Fit both edges below 8% on the model slab.
export const ARENA_PLANE_M = 325.45;

// The signal controller stays on the mapped node. Put each mast on the
// right-hand corner return, 7% of the way into the 20% sidewalk band.
const corners: Record<'nw' | 'sw' | 'ne' | 'se', P2> = {
  nw: [-661, -84.6],
  sw: [-665.6, -57],
  ne: [-624, -84.6],
  se: [-635.1, -57.5],
};
const node = gulchJunctions.mlkCentennial.at;
const controller = node.map(Math.round).join(',');
export function gulchMast(key: string, dx: number, dz: number): P2 | undefined {
  if (key === '-484,99') return dx > 0 ? [-496.8, 101.7] : [-469.7, 96.3];
  if (key === '-293,40')
    return Math.abs(dx) > Math.abs(dz)
      ? dx > 0
        ? [-311, 46.3]
        : [-277.4, 36.9]
      : dz > 0
        ? [-298.5, 23.8]
        : [-291, 59];
  if (key !== controller) return;
  const [x, z] = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? corners.sw : corners.ne) : dz > 0 ? corners.nw : corners.se;
  return [x + 0.07 * (node[0] - x), z + 0.07 * (node[1] - z)];
}

// Ground scenery does not know about the widened section. Use its actual
// edges for the canopy sample by MLK and lamps from Mitchell to the toe.
// A 7 m lamp would break through the 6.5 m clearance above Mitchell.
const southRows: [P2, P2, number][] = [
  [[-664.6, -37], [-642.9, -35], 325.8],
  [[-669.2, 9.8], [-646.5, 12], 325.6],
  [[-672, 25.2], [-649, 27.8], 325.5],
  [[-674.6, 40], [-649.6, 42], 325.4],
];
const toe: [P2, P2] = [
  [-676.4, 53],
  [-651.8, 55],
];
const footprint = (rows: [P2, P2, ...number[]][]) => [...rows.map((r) => r[0]), ...rows.map((r) => r[1]).reverse()];
const apron = footprint([...southRows, toe]);
// The west verge crosses a low bank for another hundred metres. Its outer
// edge follows the mapped walk, while its inner edge meets the road shoulder.
const westBank: [P2, P2, number][] = [
  [[-679.5, 68], [-669.3, 70], 324.88],
  [[-685.9, 101], [-675.8, 104], 324.05],
  [[-691.4, 120], [-680.7, 123], 323.55],
  [[-697, 139], [-687.6, 142], 323.04],
  [[-701.4, 152], [-692.8, 155], 322.62],
  [[-703.1, 157.9], [-700.8, 158.6], 322.3],
];
const eastBank: [P2, P2, number][] = [
  [[-659.3, 70], [-653.15, 71.4], 324.96],
  [[-662.6, 86], [-657.5, 87.5], 324.6],
  [[-663.9, 100.3], [-661.6, 101], 324.15],
];
const banks = [footprint([[toe[0], [-668, 53]], ...westBank]), footprint([[[-657.5, 55], toe[1]], ...eastBank])];
// Keep ground lamps out of the traffic lanes between the two landings.
const carriageway: P2[] = [
  [-668, 53],
  [-675.8, 104],
  [-687.6, 142],
  [-695, 159],
  [-685, 159],
  [-663.9, 100.3],
  [-657.5, 55],
];
const canopy = footprint([[corners.sw, corners.se], ...southRows.slice(0, 2)]);
export const underSouthRamp = (x: number, z: number) =>
  (z >= -37 && z <= 55 && pointInRing(x, z, apron)) ||
  (z >= 53 &&
    z <= 159 &&
    x >= -704 &&
    x <= -650 &&
    (pointInRing(x, z, carriageway) || banks.some((r) => pointInRing(x, z, r)))) ||
  mitchellFootprint(x, z) ||
  onMlkLanding(x, z);
export const underSouthWalk = (x: number, z: number) => z >= -57.5 && z <= 12 && pointInRing(x, z, canopy);

const aprons: [P2, P2][] = [
  [
    [-287.17, -130.3],
    [-208.63, -107.1],
  ],
  [
    [-205.28, -118.46],
    [-245.38, -140.47],
  ],
];

// Replay has the same directed ways as the bake. The service aprons
// sit on the garage and the road, so neither needs its own columns.
export function onGarageRoof(run: Run) {
  if (run.cls !== 'service') return false;
  const a = run.pts[0],
    b = run.pts.at(-1)!;
  return aprons.some(([p, q]) => p[0] === a[0] && p[1] === a[1] && q[0] === b[0] && q[1] === b[1]);
}

export function gulchArms(roads: Run[], eastCut = false) {
  const { arena, mlkCentennial } = gulchJunctions;
  if (!roads.some((r) => r.cls === 'tertiary' && r.pts.some(([x, z]) => x === arena.at[0] && z === arena.at[1])))
    return;
  const arm = (section: Parameters<typeof gulchPieces>[1]) => {
    const runs = gulchPieces(roads, section).map((p) => p.run);
    const walks = section.walks.map(([a, b]) => gulchInterval(roads, 'footway', a, b).run);
    const crossing = section.crossing;
    if (crossing) {
      const candidates = roads.filter(
        (r) => r.sub === 'crosswalk' && r.pts.some(([x, z]) => x === crossing[0] && z === crossing[1]),
      );
      if (candidates.length !== 1) throw Error('Missing or ambiguous Gulch crossing at ' + crossing);
      walks.push(candidates[0]);
    }
    return { runs, walks, all: [...runs, ...walks] };
  };
  const north = arm(sections.centennialNorth),
    south = arm(sections.centennialSouth);
  const west = arm(sections.mlkWest),
    east = arm(sections.mlkRail);
  const young = arm(sections.andrewYoung),
    arenaRoad = arm(sections.arenaWest);
  const rail = arm(sections.mitchellRail),
    continuation = arm(sections.mitchellEast);
  const russell = arm(sections.russell);
  for (const [a, c] of [
    [
      [-490.78, 84.57],
      [-488.05, 83.7],
    ],
    [
      [-473.63, 94.38],
      [-475.01, 93.6],
    ],
  ] as [P2, P2][]) {
    const corner = gulchInterval(roads, 'footway', a, c).run;
    russell.walks.push(corner);
    russell.all.push(corner);
  }
  const plazaRoad = arm(sections.mlkPlaza),
    forsyth = arm(sections.mlkEast),
    turner = arm(sections.turnerSouth);
  const northTurn = arm(sections.turnerNorth);
  const cross = gulchInterval(roads, 'footway', [-209.62, -137.07], [-194.57, -132.27]).run;
  const drives = aprons.map(([a, b]) => gulchInterval(roads, 'service', a, b).run);
  const spur = gulchInterval(roads, 'service', [-429.88, 29.21], [-468.45, 52.36]).run;
  const link = gulchInterval(roads, 'footway', [-421.5, -26.36], [-420.48, -25.71]).run;
  const turnCorner = gulchInterval(roads, 'footway', [-298.42, 26.59], [-294.74, 24.65]).run;
  const arms = [
    north,
    south,
    west,
    east,
    young,
    arenaRoad,
    rail,
    continuation,
    russell,
    plazaRoad,
    forsyth,
    turner,
    northTurn,
  ];
  const owners = new Set([...arms.flatMap((a) => a.all), spur, link, turnCorner, cross, ...drives]);
  const walks = new Set([...arms.flatMap((a) => a.walks), link, turnCorner, cross]);

  const cutStreets = eastCut ? fivePointsSections(roads) : undefined;
  for (const r of cutStreets?.owners ?? []) {
    owners.add(r);
    if (r.cls === 'footway') walks.add(r);
  }

  // Keep the original profile calculation on the full source line, including
  // all six garage ties. Only stop its emission at a mapped station.
  const cuts = new Map<Run, Cut>();
  function cut(run: Run, x: number) {
    if (run.pts.filter((p) => p[0] === x).length !== 1) throw Error('Missing or ambiguous Gulch boundary ' + x);
    const boundary: Cut = { x };
    cuts.set(run, boundary);
    return boundary;
  }
  // The mapped driveway vertex is the middle of the sidewalk. Resume
  // at the next structural row so the whole walk sits on one tread.
  if (cutStreets) cut(cutStreets.drive, 258.21).x += 0.1;
  cut(arenaRoad.runs[0], -512.53);
  cut(arenaRoad.walks[1], -489.29);

  function draw(
    b: Builder,
    zero: number,
    ground: (x: number, z: number) => number | null,
    treads: Map<Run, number[]>,
    yields: GroundYield[],
    farDrop: Set<number>,
    buried?: Set<number>,
  ) {
    const at = ([x, z]: P2, h: number) => [x, h - zero, z];
    const mix = (a: Point, c: Point, t: number) => a.map((v, i) => v + (c[i] - v) * t);
    const lift = ([x, y, z]: Point, h: number) => [x, y + h, z];
    const span = (a: Point, c: Point) => Math.hypot(c[0] - a[0], c[2] - a[2]);
    const row = (a: Point, c: Point, width = 2.6): Row => {
      const t = width / span(a, c);
      return [a, mix(a, c, t), mix(c, a, t), c];
    };
    // Winding is independent of the source way direction. Share indices, not
    // copies of the pavement. Walks, traffic and crossings read the same mesh.
    function top(runs: Run[], a: Point, c: Point, d: Point, color: string) {
      const i = b.pos.length / 3;
      for (const r of runs) {
        let list = treads.get(r);
        if (!list) treads.set(r, (list = []));
        list.push(i);
      }
      if ((c[2] - a[2]) * (d[0] - a[0]) < (c[0] - a[0]) * (d[2] - a[2])) [c, d] = [d, c];
      b.tri(a, c, d, color);
      if (runs.length) {
        farDrop.add(i / 3 + 1);
        buried?.add(i + 3);
        b.tri(lift(a, -0.8), lift(d, -0.8), lift(c, -0.8), PAL.concreteDark);
      }
    }
    function edge(a: Point, c: Point, inside: Point, guard: boolean, land = false, start = 0.85, end = 0.85) {
      if ((c[2] - a[2]) * (inside[0] - a[0]) < (c[0] - a[0]) * (inside[2] - a[2])) {
        [a, c] = [c, a];
        [start, end] = [end, start];
      }
      const bottom = (p: Point) => (land ? [p[0], (ground(p[0], p[2]) ?? p[1]) - 0.12, p[2]] : lift(p, -0.8));
      b.quad(a, bottom(a), bottom(c), c, PAL.concrete);
      if (!guard) return;
      const h = lift(a, start),
        k = lift(c, end);
      const inset = (p: Point) => [
        p[0] + ((c[2] - a[2]) * 0.22) / span(a, c),
        p[1],
        p[2] - ((c[0] - a[0]) * 0.22) / span(a, c),
      ];
      b.quad(a, c, k, h, PAL.concrete);
      for (let i = 0; i < 4; i++) farDrop.add(b.pos.length / 9 + i);
      // The cap belongs to the concrete parapet. Sidewalk colour marks a walkable tread.
      b.quad(h, k, inset(k), inset(h), PAL.concrete);
      b.quad(inset(h), inset(k), inset(c), inset(a), PAL.concrete);
    }
    // A 2.4 m clear path plus the parapet footprint. The shoulder fills
    // the changing setback to the road without widening the path itself.
    function retainedWalk(runs: Run[], a: Point, b: Point, c: Point, d: Point) {
      const limit = (p: Point, q: Point) => (span(p, q) <= 2.65 ? q : mix(p, q, 2.65 / span(p, q)));
      const u = limit(a, b),
        v = limit(c, d);
      top(runs, a, u, v, '#e6e2d6');
      top(runs, a, v, c, '#e6e2d6');
      if (u !== b) top(runs, u, b, d, PAL.sidewalk);
      if (v !== d) top(runs, u, d, v, PAL.sidewalk);
    }
    function strip(runs: Run[], rows: Row[], landing = false) {
      for (let j = 1; j < rows.length; j++) {
        const a = rows[j - 1],
          c = rows[j],
          toe = landing && j === rows.length - 1;
        for (let k = 0; k < 3; k++) {
          if (runs === south.all && k !== 1) {
            const outer = k === 0 ? 0 : 3,
              inner = k === 0 ? 1 : 2;
            const u = lift(a[inner], j === 1 ? 0 : 0.11),
              v = lift(c[inner], toe ? 0 : 0.11);
            retainedWalk(runs, lift(a[outer], j === 1 ? 0 : 0.11), u, lift(c[outer], toe ? 0 : 0.11), v);
            top([], a[inner], u, v, PAL.concrete);
            top([], a[inner], v, c[inner], PAL.concrete);
            continue;
          }
          const color = k === 1 ? PAL.asphalt : PAL.sidewalk;
          top(runs, a[k], a[k + 1], c[k + 1], color);
          top(runs, a[k], c[k + 1], c[k], color);
        }
        for (const k of [0, 3]) {
          const start = runs === south.all && j > 1 ? lift(a[k], 0.11) : a[k];
          const end = runs === south.all && !toe ? lift(c[k], 0.11) : c[k];
          if (toe && runs === turner.all && k === 0) {
            edge(start, end, a[1], true, true);
            edge(end, c[1], a[1], true, true, 0.85, 0);
          } else edge(start, end, a[1], !toe || runs === south.all, landing && j >= rows.length - 2);
        }
        // Paint as a narrow band on the same profile. Stop at the fork.
        if (!toe || runs !== west.all) {
          const line = (r: Row, s: number) => lift(mix(r[1], r[2], 0.5 + s / span(r[1], r[2])), 0.025);
          const p = line(a, -0.09),
            q = line(a, 0.09),
            u = line(c, -0.09),
            v = line(c, 0.09);
          top([], p, q, v, PAL.lineYellow);
          top([], p, v, u, PAL.lineYellow);
        }
        if (landing && j >= rows.length - 3 && !toe) {
          const ring = [a[0], a[3], c[3], c[0]];
          if (ring.some(([x, y, z]) => (ground(x, z) ?? -Infinity) > y - 0.05)) {
            const floor = Math.min(...ring.map((p) => p[1])) - 0.04;
            yields.push({ ring: ring.map(([x, , z]) => [x, z]), floor: () => floor });
          }
        }
      }
    }
    function landing(a: P2, c: P2) {
      const toe = row(at(a, 0), at(c, 0), 2);
      for (const p of toe) p[1] = ground(p[0], p[2])! + 0.015;
      return toe;
    }
    function junction(
      runs: Run[],
      centre: Point,
      perimeter: Row[],
      walk?: Row,
      crossings = perimeter,
      through?: [Row, Row],
    ) {
      // At Russell the north walk runs straight across the T. Join its
      // two curb vertices directly instead of fanning both corners inward.
      if (through) {
        const [left, right] = through;
        top(runs, left[0], right[0], right[1], PAL.sidewalk);
        top(runs, left[0], right[1], left[1], PAL.sidewalk);
        top(runs, left[1], right[1], centre, PAL.asphalt);
      }
      for (const r of perimeter)
        for (let i = through?.includes(r) ? 1 : 0; i < 3; i++) {
          const a = r[i],
            c = r[i + 1];
          if (i === 1) {
            if (r === walk) {
              const p = mix(a, centre, 0.26),
                q = mix(c, centre, 0.26);
              top(runs, a, c, q, PAL.sidewalk);
              top(runs, a, q, p, PAL.sidewalk);
              top(runs, p, q, centre, PAL.asphalt);
              continue;
            }
            top(runs, a, c, centre, PAL.asphalt);
            // Two boundary lines inset into the shared junction. The arena's
            // closed fourth edge is a walk with a guard, never a crossing.
            if (!crossings.includes(r)) continue;
            for (const m of [0.4, 2.4]) {
              const paint = (p: Point, s: number) => lift(mix(p, centre, s / span(p, centre)), 0.03);
              const u = paint(a, m),
                v = paint(c, m),
                w = paint(c, m + 0.18),
                x = paint(a, m + 0.18);
              top([], u, v, w, PAL.lineWhite);
              top([], u, w, x, PAL.lineWhite);
            }
          } else {
            const p = mix(a, centre, 0.2),
              q = mix(c, centre, 0.2);
            top(runs, a, c, q, PAL.sidewalk);
            top(runs, a, q, p, PAL.sidewalk);
            top(runs, p, q, centre, PAL.asphalt);
          }
        }
    }

    cutStreets?.draw({ at, top, edge, ground, zero, yields, positions: b.pos, treads });
    const mlk = mlkCentennial.height.navd88M,
      plaza = ARENA_PLANE_M;
    const nw = at(corners.nw, mlk),
      sw = at(corners.sw, mlk);
    const ne = at(corners.ne, mlk),
      se = at(corners.se, mlk);
    const w = row(nw, sw, 4),
      s = row(sw, se, 5),
      e = row(ne, se, 4),
      n = row(nw, ne, 6);
    junction([...north.all, ...south.all, ...west.all, ...east.all], at(mlkCentennial.at, mlk), [w, s, e, n]);

    // Fitted paired rows follow both mapped curbs on the bend. Continue
    // past the bridge tags, to the Mangum fork and the bank south of Mitchell.
    const pair = (a: P2, c: P2, h: number, width = 2.6) => row(at(a, h), at(c, h), width);
    strip(
      west.all,
      [
        w,
        pair([-693, -84], [-694, -60.9], 325.7),
        pair([-724.9, -78.8], [-718.8, -58], 325.1),
        pair([-742, -72.6], [-732, -54], 324.4),
        pair([-756, -65.4], [-744, -48.2], 323.6),
        pair([-770, -56.8], [-757, -39.9], 322.7),
        pair([-784, -45], [-770, -28.6], 321.7),
        pair([-792, -36], [-781, -22.5], 320.8),
        landing([-805.6, -22.5], [-797, -10.6]),
      ],
      true,
    );
    // Keep the centre paint fixed. The outside walks follow their own
    // supported ends rather than finishing with the two asphalt vertices.
    const end: Row = [at(toe[0], 325.22), at([-668, 53], 325.18), at([-657.5, 55], 325.18), at(toe[1], 325.22)];
    const approach = southRows.map(([a, c, h]) => pair(a, c, h));
    approach[3][1] = at([-667.5, 40], 325.4);
    approach[3][2] = at([-655.5, 42], 325.4);
    strip(south.all, [s, ...approach, end], true);
    function bankWalk(rows: typeof westBank, left: boolean) {
      const run = south.walks[left ? 2 : 3];
      const k = left ? 0 : 1;
      let a = left ? [end[0], end[1]] : [end[2], end[3]];
      for (const [i, [p, q, h]] of rows.entries()) {
        const last = i === rows.length - 1;
        const c = [p, q].map((v, j) => at(v, last || j !== k ? ground(...v)! + zero + 0.025 : h));
        const strip = [run];
        retainedWalk(strip, a[k], a[1 - k], c[k], c[1 - k]);
        const ring = [a[0], a[1], c[1], c[0]];
        const floor = Math.min(...ring.map((p) => p[1])) - 0.04;
        yields.push({ ring: ring.map(([x, , z]) => [x, z]), floor: () => floor });
        edge(a[k], c[k], a[1 - k], true, true, 0.85, last ? 0 : 0.85);
        a = c;
      }
    }
    bankWalk(westBank, true);
    bankWalk(eastBank, false);
    const { mitchellMouth, turnerMouth } = drawMitchell({
      turner,
      rail,
      continuation,
      russell,
      at,
      top,
      edge,
      ground,
      zero,
      yields,
    });

    const railEnd = pair([-553, -81.5], [-554, -59.5], 325.1);
    strip(east.all, [e, pair([-607, -82.5], [-607, -60.6], 325.95), railEnd]);
    const start = drawUpperMlk({
      east,
      russell,
      plazaRoad,
      forsyth,
      turner,
      northTurn,
      link,
      corner: turnCorner,
      spur,
      mitchellMouth,
      turnerMouth,
      railEnd,
      at,
      top,
      row,
      edge,
      junction,
      strip,
      ground,
      yields,
    });

    drawGarage({
      start,
      northTurn,
      cross,
      drives,
      corners: [...forsyth.walks, turnCorner],
      at,
      top,
      edge,
      ground,
      yields,
    });

    // The Andrew Young slab itself supplies the approach and its paint.
    // Read its last row and the opposite ramp foot directly from the stamp.
    const chain = fixture.slabs.filter((l) => 'road' in l && l.rings[0][0][0] < -600);
    const [, a, d] = chain.at(-1)!.rings[0] as P2[];
    const A = at(a, plaza),
      D = at(d, plaza),
      B = at([-593.2, -162.3], plaza),
      C = at([-579.5, -179.4], plaza);
    const armNorth = row(A, B),
      armEast = row(D, C),
      walk = row(B, C, 3);
    junction(
      [...young.all, ...north.all, ...arenaRoad.all],
      at(arena.at, plaza),
      [row(A, D), armNorth, armEast, walk],
      walk,
    );
    edge(B, C, A, true);
    strip(north.all, [
      armNorth,
      pair([-626, -154], [-603, -141], 325.55),
      pair([-642, -125], [-618, -115], 325.7),
      pair([-654, -98], [-626, -94], 325.8),
      n,
    ]);

    const ramp = fixture.slabs.find((l) => 'ys' in l && !('road' in l) && l.rings[0][0][0] < -400)!;
    const [, q, r, t] = ramp.rings[0] as P2[];
    const corner = (pt: P2, i: number) => at(pt, zero + ramp.ys![i]);
    const ac = corner(q, 1),
      bc = corner(r, 2),
      bb = corner(t, 3);
    const foot: Row = [at([-550, -230.735], 322.2), ac, bc, at([-536.4, -214.9], 321.24)];
    // The apron already carries the north walk. The south band leaves a
    // gap for the existing State Farm approach on its original plane.
    const side = (from: Point, to: Point, out: Point, end: Point) => {
      top(arenaRoad.all, from, to, end, PAL.sidewalk);
      top(arenaRoad.all, from, end, out, PAL.sidewalk);
      edge(out, end, from, true);
    };
    const drive = fixture.slabs.find((l) => 'road' in l && l.rings[0][0][0] === -534.7)!;
    const shoulder = (i: number, j: number) => {
      const [x, z] = drive.rings[0][i];
      return mix([x, drive.ys![i], z], cornerOnDrive(j), i === 0 ? 0.13 : 0.09);
    };
    const cornerOnDrive = (i: number) => at(drive.rings[0][i] as P2, zero + drive.ys![i]);
    const lip = (i: number) => mix(bb, bc, (drive.rings[0][i][0] - bb[0]) / (bc[0] - bb[0]));
    side(bb, lip(3), at([-493.6, -236.5], 322.2), shoulder(3, 2));
    side(lip(0), bc, shoulder(0, 1), foot[3]);
    strip(arenaRoad.all, [
      foot,
      pair([-558, -228], [-545, -208.8], 322.02),
      pair([-572.4, -216], [-556, -200.2], 323.05),
      armEast,
    ]);
  }
  return { owners, walks, cuts, draw };
}
