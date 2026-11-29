import type { P2 } from '../vignette/geom';
import { area, clip, plane } from './cutting';
import type { GroundYield } from './surface';

type V = readonly number[];

/**
 * Bank breaklines (road kit; Sam's F2). A cut whose top edge runs diagonally across the 5 m terrain
 * grid falls in a one-cell staircase, which reads as a saw-tooth from the City orbit. A breakline
 * replaces it with one graded bank: a band along the cut, from `top` metres on its high side to
 * `toe` metres on its low side, whose floor is a plane in each triangle from the plateau's height at
 * the top edge to the trench floor's at the toe. The band's edges are straight in plan, and the
 * terrain beyond them is the plateau or the trench, so the cut reads as one clean edge.
 *
 * Bounded by hand to surveyed cuts (the axis follows the cliff's centre within a cell): the general
 * pass would need the cliff found from the grid itself.
 */
export interface Bank {
  name: string;
  /** The cliff's centreline, high side on the left (looking along the axis). */
  axis: P2[];
  /** Band edges from the axis: the high side's top (negative, metres) and the low side's toe. */
  top: number;
  toe: number;
  /** Axis stations (metres) where the band is left out, such as under a deck's abutment. */
  gaps?: [number, number][];
}

export const BANKS: Bank[] = [
  // F2: the Connector's cut beside Andrew Young International Boulevard, Freedom Parkway's ramps
  // below. Transition vertices lie within -4..+8 m of this axis; Connector lanes start 4.8 m out.
  {
    name: 'F2 Andrew Young cut',
    axis: [[1110, -770], [1120, -750], [1132, -740], [1140, -728], [1148, -715], [1158, -700], [1168, -685], [1178, -665], [1188, -645], [1198, -622]],
    top: -5, toe: 4,
    // The overpass and its ramp deck land on the cut's top here.
    gaps: [[72, 92]],
  },
];

/** Station spacing along a bank, metres. */
const STEP_M = 3;
/** Samples of the plateau and the trench floor lie this far beyond the band's edges, metres. */
const SAMPLE_BEYOND_M = 1.5;
/** Edge heights are averaged over this many stations either side. */
const SMOOTH = 2;

/** Graded yields for every bank meeting `inside` (the carvable board). */
export function bankYields(banks: readonly Bank[], ground: (x: number, z: number) => number | null,
  inside: { minX: number; maxX: number; minZ: number; maxZ: number }): GroundYield[] {
  const out: GroundYield[] = [];
  for (const bank of banks) {
    const stations = axisStations(bank.axis);
    // Each station's top and toe points and their raw heights.
    const rows = stations.map(({ s, p, n }) => {
      const at = (o: number): P2 => [p[0] + n[0] * o, p[1] + n[1] * o];
      return { s, top: at(bank.top), toe: at(bank.toe),
        hiY: ground(...at(bank.top - SAMPLE_BEYOND_M)), loY: ground(...at(bank.toe + SAMPLE_BEYOND_M)) };
    });
    const smooth = (k: 'hiY' | 'loY', i: number) => {
      const vals: number[] = [];
      for (let j = i - SMOOTH; j <= i + SMOOTH; j++) { const v = rows[j]?.[k]; if (v != null) vals.push(v); }
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    };
    const pts = rows.map((r, i) => ({ s: r.s, hi: smooth('hiY', i), lo: smooth('loY', i), top: r.top, toe: r.toe }));
    const inGap = (s: number) => (bank.gaps ?? []).some(([a, b]) => s > a && s < b);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (inGap((a.s + b.s) / 2) || a.hi === null || a.lo === null || b.hi === null || b.lo === null) continue;
      // Only a real cut: the plateau stands at least 2 m over the trench floor.
      if (a.hi - a.lo < 2 || b.hi - b.lo < 2) continue;
      const A: V = [a.top[0], a.hi, a.top[1]], B: V = [b.top[0], b.hi, b.top[1]];
      const C: V = [b.toe[0], b.lo, b.toe[1]], D: V = [a.toe[0], a.lo, a.toe[1]];
      for (const t of [[A, B, C], [A, C, D]]) {
        const floor = plane(t), c = clip(t, inside);
        if (c.length >= 3 && area(c) > 1e-4) out.push({ grade: true, ring: c.map(q => [q[0], q[2]] as const), floor });
      }
    }
  }
  return out;
}

/** Stations every STEP_M along a polyline, each with the unit normal to the axis's left: positive
 * offsets lie on the low side. Normals are central differences, so they turn smoothly at corners. */
export function axisStations(axis: readonly P2[]) {
  const cum = [0];
  for (let i = 1; i < axis.length; i++) cum.push(cum[i - 1] + Math.hypot(axis[i][0] - axis[i - 1][0], axis[i][1] - axis[i - 1][1]));
  const total = cum.at(-1)!;
  const at = (s: number): P2 => {
    s = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < axis.length - 1 && cum[i] < s) i++;
    const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = axis[i - 1], b = axis[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const out: { s: number; p: P2; n: P2 }[] = [];
  for (let k = 0; k * STEP_M <= total + 1e-9; k++) {
    const s = k * STEP_M, p = at(s), q0 = at(s - STEP_M), q1 = at(s + STEP_M);
    const dx = q1[0] - q0[0], dz = q1[1] - q0[1], len = Math.hypot(dx, dz) || 1;
    out.push({ s, p, n: [-dz / len, dx / len] });
  }
  return out;
}
