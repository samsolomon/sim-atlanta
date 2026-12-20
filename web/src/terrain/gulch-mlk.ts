/** Two upper MLK junctions, in City metres. Elevations are NAVD88.
 * The rebuilt Turner centre is inferred from adjoining rows. */
import { pointInRing, type P2 } from '../vignette/geom';
import { PAL } from '../vignette/world';
import { gulchJunctions } from './gulch-sections';
import type { TransportRun as Run } from './transport-data';
import type { GroundYield } from './surface';

type Point = number[];
type Row = [Point, Point, Point, Point];
type Arm = { all: Run[] };
type Kit = {
  east: Arm;
  russell: Arm;
  plazaRoad: Arm;
  forsyth: Arm;
  turner: Arm;
  northTurn: Arm;
  link: Run;
  corner: Run;
  spur: Run;
  mitchellMouth: Row;
  turnerMouth: Point[];
  railEnd: Row;
  at: (p: P2, h: number) => Point;
  row: (a: Point, b: Point, width?: number) => Row;
  top: (owners: Run[], a: Point, b: Point, c: Point, color: string) => void;
  edge: (a: Point, c: Point, inside: Point, guard: boolean, land?: boolean, start?: number, end?: number) => void;
  junction: (
    owners: Run[],
    centre: Point,
    perimeter: Row[],
    walk?: Row,
    crossings?: Row[],
    through?: [Row, Row],
  ) => void;
  strip: (runs: Run[], rows: Row[], landing?: boolean) => void;
  ground: (x: number, z: number) => number | null;
  yields: GroundYield[];
};
const landings: P2[][] = [
  [
    [-313, 46.8],
    [-290.7, 61.1],
    [-351.4, 149.4],
    [-363.4, 168.1],
    [-367, 166],
    [-373.5, 162.5],
    [-378, 154.7],
    [-381, 152.5],
    [-370.9, 136.5],
  ],
  [
    [-275.5, 36.5],
    [-232, 63],
    [-185.8, 95.8],
    [-173, 106.8],
    [-184, 124.3],
    [-198.1, 111.7],
    [-244.8, 83.2],
    [-290.7, 61.1],
  ],
];
export const onMlkLanding = (x: number, z: number) =>
  x >= -381 && x <= -173 && z >= 36 && z <= 169 && landings.some((r) => pointInRing(x, z, r));
export function drawUpperMlk({
  east,
  russell,
  plazaRoad,
  forsyth,
  turner,
  northTurn,
  link,
  corner,
  spur,
  mitchellMouth,
  turnerMouth,
  railEnd,
  at,
  row,
  top,
  edge,
  junction,
  strip,
  ground,
  yields,
}: Kit) {
  const section = (a: P2, b: P2, h: number, w = 2.6) => row(at(a, h), at(b, h), w);
  const mix = (a: Point, b: Point, t: number) => a.map((v, i) => v + t * (b[i] - v));
  function quad(runs: Run[], a: Point, b: Point, c: Point, d: Point, color: string) {
    top(runs, a, b, c, color);
    top(runs, a, c, d, color);
  }
  // Russell is a T. The service road sharing this node stays below.
  const r = gulchJunctions.mlkRussell,
    h = r.height.navd88M;
  const west = section([-423.6, -58.3], [-436.6, -34.6], h, 3.5);
  const eastRow = section([-402.5, -45.8], [-416.4, -22.5], h, 3.5);
  const south = row(west[3], eastRow[3], 3);
  junction(
    [...new Set([...east.all, ...russell.all, ...plazaRoad.all, link])],
    at(r.at, h),
    [west, eastRow, south],
    undefined,
    [south],
    [west, eastRow],
  );
  edge(west[0], eastRow[0], at(r.at, h), true);
  strip(east.all, [
    railEnd,
    section([-520, -80.5], [-522, -58.5], 325.5),
    section([-487, -76], [-492, -55], 325.94),
    section([-459, -68.8], [-460, -45.8], 326.14),
    west,
  ]);
  // The one-way guardhouse mouth interrupts only the east walk and guard.
  const a = section([-476.9, 45.5], [-458.2, 52], 324.1);
  const b = section([-479.2, 52.5], [-460.6, 59.1], 324.1);
  strip(russell.all, [
    south,
    section([-454.7, -5.6], [-436, 4.1], 325.5),
    section([-466.4, 16.5], [-447.3, 24.8], 324.98),
    section([-473.3, 34], [-454, 41.3], 324.47),
    a,
  ]);
  strip(russell.all, [b, mitchellMouth]);
  for (let k = 0; k < 3; k++)
    quad([...russell.all, spur], a[k], a[k + 1], b[k + 1], b[k], k === 0 ? PAL.sidewalk : PAL.asphalt);
  edge(a[0], b[0], a[1], true);
  const access = [
    [a[3], b[3]],
    [at([-453.4, 54.6], 323.7), at([-454.8, 60.9], 323.7)],
    [at([-451.6, 54.7], 323.5), at([-450.5, 61.1], 323.5)],
    [at([-450.4, 53.7], 323.36), at([-446, 58.2], 323.36)],
    [at([-446.95, 49.2], 323.05), at([-441.7, 52.8], 323.05)],
    [at([-437.1, 34.3], 321.5), at([-431.85, 37.9], 321.5)],
    [at([-432.56, 27.45], 321.5), at([-427.2, 30.97], 321.5)],
  ];
  for (let i = 1; i < access.length; i++) {
    const [p, q] = access[i - 1],
      [u, v] = access[i],
      pad = i === access.length - 1;
    edge(p, u, q, true, pad);
    if (!pad) {
      quad([spur], p, q, v, u, PAL.asphalt);
      edge(q, v, p, true);
    } else {
      // Keep the 4 m service lane clear. Return the right guard around
      // a concrete bay on the flat pad, with no change to the approach.
      const rear = mix(p, q, 1.39), end = mix(u, v, 1.39);
      const inner = mix(p, q, 0.86), outer = mix(u, v, 0.86);
      quad([spur], p, inner, outer, u, PAL.asphalt);
      quad([spur], inner, rear, end, outer, PAL.sidewalk);
      edge(q, rear, end, true, true);
      edge(rear, end, p, true, true);
      edge(u, end, p, true, true);
      const line = (p: Point, q: Point, t: number) => {
        const s = mix(p, q, t);
        s[1] += 0.03;
        return s;
      };
      quad([], line(p, u, 0.32), line(inner, outer, 0.32), line(inner, outer, 0.36), line(p, u, 0.36), PAL.lineWhite);
    }
  }
  // Retain the previous lane corners at the D161 crossing.
  const t = gulchJunctions.mlkTurner,
    y = t.height.navd88M;
  const l = at([-290.628, 27.594], 322.387),
    right = at([-283.152, 32.606], 322.387);
  const n: Row = [at([-299, 22], y), l, right, at([-275.5, 36.5], y)];
  const s = section([-313, 46.8], [-290.7, 61.1], y, 3.4);
  const w = row(n[0], s[0], 3.7),
    e = row(n[3], s[3], 3.5);
  junction(
    [...new Set([...plazaRoad.all, ...forsyth.all, ...turner.all, ...northTurn.all, corner])],
    at(t.at, y),
    [w, n, e, s],
    undefined,
    [n, e, s],
  );
  // Feather the high bank at the northeast corner below the crossing.
  yields.push({
    ring: [
      [-287, 30],
      [-275, 35],
      [-267, 44],
      [-275, 55],
      [-290, 48],
    ],
    floor: () => n[0][1] - 0.05,
  });
  strip(plazaRoad.all, [
    eastRow,
    section([-385.5, -32.7], [-398, -9.5], 325.53, 3.5),
    section([-341.2, -3.6], [-355.4, 17.9], 324.05, 3.4),
    w,
  ]);
  const land = (p: P2, q: P2, w: number) => {
    const end = section(p, q, 0, w);
    for (const v of end) v[1] = ground(v[0], v[2])! + 0.02;
    return end;
  };
  function approach(owners: Run[], rows: Row[]) {
    strip(owners, rows, true);
    const end = rows.at(-1)!,
      before = rows.at(-2)!;
    const floor = Math.min(before[1][1], end[1][1], end[2][1]) - 0.025;
    yields.push({ ring: [before[0], before[3], end[3], end[0]].map(([x, , z]) => [x, z]), floor: () => floor });
  }
  approach(forsyth.all, [
    e,
    section([-232, 63], [-244.8, 83.2], 320.95, 3),
    section([-185.8, 95.8], [-198.1, 111.7], 317.8, 2.5),
    land([-173, 106.8], [-184, 124.3], 2),
  ]);
  // At Mitchell the bank drops away under the west curb. Carry the
  // centre grade across the wheel tracks to the existing bridge return.
  const [cornerWest, apex] = turnerMouth;
  const toe: Row = [at([-381, 152.5], 321.3), cornerWest, at([-367, 166], 321.3), at([-363.4, 168.1], 321.3)];
  for (const v of toe.slice(2)) v[1] = ground(v[0], v[2])! + 0.02;
  top(turner.all, cornerWest, apex, toe[2], PAL.asphalt);
  const fill = [cornerWest, apex, toe[2]];
  const floor = Math.min(...fill.map((p) => p[1])) - 0.025;
  yields.push({ ring: fill.map(([x, , z]) => [x, z]), floor: () => floor });
  approach(turner.all, [
    s,
    section([-346.1, 98.5], [-326.3, 111.5], 321.97, 3),
    section([-370.9, 136.5], [-351.4, 149.4], 321.51, 3),
    toe,
  ]);
  return n;
}
