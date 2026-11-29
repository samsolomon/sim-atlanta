/**
 * Rail viaducts as structures (Sam, 2026-11-29: "freight rails jumping on the bridge near the
 * tower"). OSM maps each track on a viaduct as its own way, and City drew each way as its own deck,
 * with heights from its own two ends: where tracks split or merge over the Connector the slabs
 * overlapped and z-fought, a wedge opened between them and the track stepped between pieces.
 *
 * The road rules apply (road kit, Sam's S3/F2): the tracks on one structure share one surface, the
 * structure has one deck outline, tapered through a split, and piers and parapets go on that outline.
 * This module holds the plan geometry and the lint; terrain/transport.ts draws them.
 */
import type { P2 } from '../vignette/geom';

type Run = { kind: string; cls: string; pts: P2[]; replaced?: boolean };

/** Track half-width (the freight strip) and the deck's margin beyond the outer track. */
export const TRACK_HALF_M = 2.1;
export const DECK_MARGIN_M = 0.6;
/** Two tracks belong to one structure when they run within this of each other, near-parallel. */
const NEIGHBOUR_M = 9;
const PARALLEL_COS = Math.cos((25 * Math.PI) / 180);

export interface RailStructure<R extends Run = Run> {
  runs: R[];
  /** Axis origin and unit direction (principal direction of the runs' vertices). */
  ox: number; oz: number; dx: number; dz: number;
  /** Extent along the axis. */
  s0: number; s1: number;
}

function segDist(x: number, z: number, a: P2, b: P2) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z);
}

function direction(r: Run): [number, number] {
  const a = r.pts[0], b = r.pts[r.pts.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

/** Whether two bridge runs are tracks on one structure: they meet, or run side by side. */
function together(a: Run, b: Run) {
  const [ax, az] = direction(a), [bx, bz] = direction(b);
  if (Math.abs(ax * bx + az * bz) < PARALLEL_COS) return false;
  const near = (p: Run, q: Run) => p.pts.some(([x, z]) => q.pts.some((_, i) => i > 0 && segDist(x, z, q.pts[i - 1], q.pts[i]) < NEIGHBOUR_M));
  return near(a, b) || near(b, a);
}

/** Standard-gauge bridge runs grouped into structures of two or more tracks. */
export function railStructures<R extends Run>(rail: readonly R[]): RailStructure<R>[] {
  const runs = rail.filter(r => r.kind === 'bridge' && r.cls === 'standard_gauge' && !r.replaced && r.pts.length > 1);
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++)
    if (together(runs[i], runs[j])) parent[find(i)] = find(j);
  const groups = new Map<number, R[]>();
  runs.forEach((r, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), r]));
  const out: RailStructure<R>[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const pts = group.flatMap(r => r.pts);
    const ox = pts.reduce((t, p) => t + p[0], 0) / pts.length, oz = pts.reduce((t, p) => t + p[1], 0) / pts.length;
    // Principal axis of the vertices.
    let sxx = 0, sxz = 0, szz = 0;
    for (const [x, z] of pts) { sxx += (x - ox) ** 2; sxz += (x - ox) * (z - oz); szz += (z - oz) ** 2; }
    const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz), dx = Math.cos(angle), dz = Math.sin(angle);
    const s = pts.map(([x, z]) => (x - ox) * dx + (z - oz) * dz);
    out.push({ runs: group, ox, oz, dx, dz, s0: Math.min(...s), s1: Math.max(...s) });
  }
  return out;
}

export function along(st: RailStructure, x: number, z: number) {
  return (x - st.ox) * st.dx + (z - st.oz) * st.dz;
}
export function across(st: RailStructure, x: number, z: number) {
  return -(x - st.ox) * st.dz + (z - st.oz) * st.dx;
}

/**
 * The structure's deck outline: at each station along its axis, the lateral span of every track
 * present there, widened by the track half-width and margin. Stations step `stepM`; a split widens
 * the outline smoothly between them (a taper), never as overlapping slabs.
 */
export function deckOutline(st: RailStructure, stepM = 2) {
  const rows: { s: number; lo: number; hi: number }[] = [];
  const pad = TRACK_HALF_M + DECK_MARGIN_M;
  const count = Math.max(1, Math.ceil((st.s1 - st.s0) / stepM));
  for (let k = 0; k <= count; k++) {
    const s = st.s0 + ((st.s1 - st.s0) * k) / count;
    let lo = Infinity, hi = -Infinity;
    for (const r of st.runs) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      const sa = along(st, ...a), sb = along(st, ...b);
      if ((s < Math.min(sa, sb) - 1e-6) || (s > Math.max(sa, sb) + 1e-6) || Math.abs(sb - sa) < 1e-9) continue;
      const t = (s - sa) / (sb - sa), x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const c = across(st, x, z);
      lo = Math.min(lo, c); hi = Math.max(hi, c);
    }
    if (Number.isFinite(lo)) rows.push({ s, lo: lo - pad, hi: hi + pad });
  }
  return rows;
}

/**
 * Lint (like lint:roads): where two tracks of one structure come within `nearM` of each other, their
 * drawn heights must agree. Returns every step over `toleranceM`, worst first.
 */
export function railDeckSteps<R extends Run>(structures: readonly RailStructure<R>[], heightOf: (run: R, x: number, z: number) => number | null,
  nearM = 1, toleranceM = 0.05) {
  const steps: { at: P2; step: number }[] = [];
  for (const st of structures) for (let i = 0; i < st.runs.length; i++) for (let j = i + 1; j < st.runs.length; j++) {
    const a = st.runs[i], b = st.runs[j];
    for (let k = 1; k < a.pts.length; k++) {
      const p = a.pts[k - 1], q = a.pts[k], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let d = 0; d <= len; d += 1) {
        const x = p[0] + ((q[0] - p[0]) * d) / (len || 1), z = p[1] + ((q[1] - p[1]) * d) / (len || 1);
        if (!b.pts.some((_, m) => m > 0 && segDist(x, z, b.pts[m - 1], b.pts[m]) < nearM)) continue;
        const ya = heightOf(a, x, z), yb = heightOf(b, x, z);
        if (ya === null || yb === null) continue;
        const step = Math.abs(ya - yb);
        if (step > toleranceM) steps.push({ at: [x, z], step });
      }
    }
  }
  return steps.sort((u, v) => v.step - u.step);
}
