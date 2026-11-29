import type { P2 } from '../vignette/geom';
import { ribbons, sectionAt } from './connector-corridor';
import type { Bank } from './bank-breaklines';

/**
 * Automatic cut banks (road kit 4, Sam's saw-tooth): every at-grade Connector and I-20 ribbon side
 * that runs below a cut gets a bank breakline (bank-breaklines.ts), found from the ground itself.
 *
 * At each station the ground is walked outward from the ribbon's edge, 1 m at a time. The cut is its
 * first steep run: it starts (the foot) where the ground first climbs more than STEEP_START per
 * metre, within FOOT_REACH_M, and ends (the top) where it climbs less than STEEP_END, having risen at
 * least AUTO_RISE_M within AUTO_SPAN_M. The band runs from a little before the foot to TOP_MARGIN_M
 * past the top, so the staircase between lies on one graded bank. The bank's axis runs AXIS_OUT_M outside the pavement, high side on its left.
 *
 * Runs of at least AUTO_MIN_STATIONS stations become one bank. Stations near a deck's landing are
 * gaps (a deck and its street land on the cut's top there), and so are stations inside a surveyed
 * bank (BANKS), which keeps its own axis.
 */
export const AUTO_RISE_M = 3, AUTO_REACH_M = 32, AUTO_SPAN_M = 18, AUTO_MIN_STATIONS = 4;
const STEEP_START = 0.5, STEEP_END = 0.3, FOOT_REACH_M = 12;
const STEP_M = 6, AXIS_OUT_M = 0.6, TOP_MARGIN_M = 3, FOOT_MARGIN_M = 1, LANDING_GAP_M = 14;

export function autoBanks(ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  landings: readonly P2[] = [], surveyed: readonly Bank[] = []): Bank[] {
  const out: Bank[] = [];
  const inBounds = (p: P2) => p[0] > bounds.minX && p[0] < bounds.maxX && p[1] > bounds.minZ && p[1] < bounds.maxZ;
  // Surveyed banks keep their ground: a station within this of one's axis is left to it.
  const nearSurveyed = (p: P2) => surveyed.some(b => b.axis.some((q, i) => i > 0 && segDistance(p, b.axis[i - 1], q) < 20));
  for (const r of ribbons) {
    if (r.kind !== 'ground' || r.line.length < STEP_M * AUTO_MIN_STATIONS) continue;
    for (const side of ['inner', 'outer'] as const) {
      type St = { p: P2; o: P2; top: number; toe: number } | null;
      const sts: St[] = [];
      for (let s = 0; s <= r.line.length + 1e-6; s += STEP_M) {
        const row = sectionAt(r, Math.min(s, r.line.length));
        const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]);
        if (w < 2) { sts.push(null); continue; }
        const ux = (row.outer[0] - row.inner[0]) / w, uz = (row.outer[1] - row.inner[1]) / w;
        const o: P2 = side === 'outer' ? [ux, uz] : [-ux, -uz];
        const e = row[side];
        const at = (d: number): P2 => [e[0] + o[0] * d, e[1] + o[1] * d];
        const y0 = ground(...e);
        if (y0 === null || !inBounds(e) || landings.some(l => Math.hypot(l[0] - e[0], l[1] - e[1]) < LANDING_GAP_M) || nearSurveyed(e)) { sts.push(null); continue; }
        const hs: number[] = [];
        for (let d = 0; d <= AUTO_REACH_M; d += 1) { const h = ground(...at(d)); if (h === null) break; hs.push(h); }
        // The cut: the first steep run (over STEEP_START per metre to under STEEP_END), starting
        // within FOOT_REACH_M of the pavement and rising at least AUTO_RISE_M.
        let foot = -1;
        for (let d = 0; d + 1 < hs.length && d <= FOOT_REACH_M; d++) if (hs[d + 1] - hs[d] > STEEP_START) { foot = d; break; }
        if (foot < 0) { sts.push(null); continue; }
        let top = foot + 1;
        while (top + 1 < hs.length && hs[top + 1] - hs[top] > STEEP_END) top++;
        if (!(hs[top] - hs[foot] >= AUTO_RISE_M) || top - foot > AUTO_SPAN_M) { sts.push(null); continue; }
        // Offsets from the axis (AXIS_OUT_M outside the pavement): the high side is negative.
        sts.push({ p: at(AXIS_OUT_M), o, top: -(top + TOP_MARGIN_M - AXIS_OUT_M), toe: -Math.max(0, foot - FOOT_MARGIN_M - AXIS_OUT_M) });
      }
      // Runs of cut stations, each one bank.
      let run: { p: P2; o: P2; top: number; toe: number }[] = [];
      const flush = () => {
        if (run.length >= AUTO_MIN_STATIONS) out.push(bankOf(r.key + ':' + side + ':' + out.length, run));
        run = [];
      };
      for (const st of sts) { if (st) run.push(st); else flush(); }
      flush();
    }
  }
  return out;
}

function bankOf(name: string, run: { p: P2; o: P2; top: number; toe: number }[]): Bank {
  // bank-breaklines puts positive offsets (the low side) along (-dz, dx) of the axis direction: run
  // the axis whichever way makes that point back toward the ribbon (against the outward walk).
  const [a, b] = [run[0].p, run[run.length - 1].p], dx = b[0] - a[0], dz = b[1] - a[1];
  const o = run[Math.floor(run.length / 2)].o;
  const pts = -dz * -o[0] + dx * -o[1] >= 0 ? run : run.slice().reverse();
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].p[0] - pts[i - 1].p[0], pts[i].p[1] - pts[i - 1].p[1]));
  // Edges smoothed over a station either side, so the band's own edges run straight.
  const smooth = (k: 'top' | 'toe') => pts.map((_, i) => {
    const vs = pts.slice(Math.max(0, i - 1), i + 2).map(q => q[k]);
    return vs.reduce((a, b) => a + b, 0) / vs.length;
  });
  const tops = smooth('top'), toes = smooth('toe');
  const edgeAt = (s: number) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const f = Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
    return { top: tops[i - 1] + (tops[i] - tops[i - 1]) * f, toe: toes[i - 1] + (toes[i] - toes[i - 1]) * f };
  };
  const ext = Math.min(...tops), toe = Math.max(...toes);
  return { name, axis: pts.map(q => q.p), top: ext, toe, edges: edgeAt };
}

function segDistance(p: P2, a: P2, b: P2) {
  const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(a[0] + ex * t - p[0], a[1] + ez * t - p[1]);
}

/**
 * Benches (road kit 4, Sam's Sweet Auburn ramp): an at-grade ramp draped across a cut's slope tilts
 * sideways. Where the ground under one falls more than BENCH_SLOPE across it for BENCH_MIN_STATIONS
 * stations running, a graded bench levels it: across the pavement and BENCH_CORE_M beyond each edge
 * the ground takes the ribbon's own centreline height (averaged over BENCH_SMOOTH_M either way, so a
 * stepped ground does not step the road), easing back to the ground over BENCH_EASE_M. The bank
 * beside it then starts at its edge (`benchGround` gives the banks the bench's height there).
 */
export const BENCH_SLOPE = 0.06, BENCH_MIN_STATIONS = 3;
const BENCH_STEP_M = 3, BENCH_CORE_M = 1, BENCH_EASE_M = 2.5, BENCH_SMOOTH_M = 12;

export interface Bench { quads: { ring: P2[]; floor: (x: number, z: number, original?: number) => number }[]; core: { ring: P2[]; y: (x: number, z: number) => number }[] }

export function benches(ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): Bench {
  const out: Bench = { quads: [], core: [] };
  const inside = (p: P2) => p[0] > bounds.minX + 6 && p[0] < bounds.maxX - 6 && p[1] > bounds.minZ + 6 && p[1] < bounds.maxZ - 6;
  for (const r of ribbons) {
    // Ramps only: a carriageway's own trench floor is graded with the cut (gradeSouthboundSteps).
    if (r.kind !== 'ground' || !r.link || r.line.length < BENCH_STEP_M * BENCH_MIN_STATIONS) continue;
    const rows: { s: number; inner: P2; outer: P2; u: P2; mid: P2; y: number | null; tilt: boolean }[] = [];
    for (let s = 0; s <= r.line.length + 1e-6; s += BENCH_STEP_M) {
      const row = sectionAt(r, Math.min(s, r.line.length));
      const w = Math.hypot(row.outer[0] - row.inner[0], row.outer[1] - row.inner[1]) || 1;
      const u: P2 = [(row.outer[0] - row.inner[0]) / w, (row.outer[1] - row.inner[1]) / w];
      const mid: P2 = [(row.inner[0] + row.outer[0]) / 2, (row.inner[1] + row.outer[1]) / 2];
      const a = ground(row.inner[0] + u[0] * 0.5, row.inner[1] + u[1] * 0.5), b = ground(row.outer[0] - u[0] * 0.5, row.outer[1] - u[1] * 0.5);
      const y = ground(...mid);
      rows.push({ s, inner: row.inner, outer: row.outer, u, mid, y, tilt: a !== null && b !== null && Math.abs(a - b) / Math.max(1, w - 1) > BENCH_SLOPE && inside(row.inner) && inside(row.outer) });
    }
    // The ribbon's own smoothed centreline height.
    const k = Math.round(BENCH_SMOOTH_M / BENCH_STEP_M);
    const level = rows.map((_, i) => { const v = rows.slice(Math.max(0, i - k), i + k + 1).map(q => q.y).filter((q): q is number => q !== null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; });
    // Runs of tilted stations, widened by one station each way so the bench starts and ends level.
    const on = rows.map((q, i) => rows.slice(Math.max(0, i - 1), i + 2).filter(z => z.tilt).length > 0 && level[i] !== null);
    const runs: number[][] = [];
    let cur: number[] = [];
    on.forEach((v, i) => { if (v) cur.push(i); else { if (cur.length) runs.push(cur); cur = []; } });
    if (cur.length) runs.push(cur);
    for (const run of runs) {
      if (run.filter(i => rows[i].tilt).length < BENCH_MIN_STATIONS) continue;
      for (let j = 1; j < run.length; j++) {
        const A = rows[run[j - 1]], B = rows[run[j]], ya = level[run[j - 1]]!, yb = level[run[j]]!;
        const along = (x: number, z: number) => {
          const dx = B.mid[0] - A.mid[0], dz = B.mid[1] - A.mid[1], l2 = dx * dx + dz * dz || 1;
          return Math.max(0, Math.min(1, ((x - A.mid[0]) * dx + (z - A.mid[1]) * dz) / l2));
        };
        const design = (x: number, z: number) => ya + (yb - ya) * along(x, z);
        const off = (row: typeof A, d: number, edge: 'inner' | 'outer'): P2 => {
          const sign = edge === 'outer' ? 1 : -1;
          return [row[edge][0] + row.u[0] * d * sign, row[edge][1] + row.u[1] * d * sign];
        };
        const core = [off(A, BENCH_CORE_M, 'inner'), off(B, BENCH_CORE_M, 'inner'), off(B, BENCH_CORE_M, 'outer'), off(A, BENCH_CORE_M, 'outer')];
        out.core.push({ ring: core, y: design });
        out.quads.push({ ring: core, floor: (x, z) => design(x, z) });
        // Ease strips either side: from the core's edge (the design) to the ground BENCH_EASE_M out.
        for (const edge of ['inner', 'outer'] as const) {
          const a0 = off(A, BENCH_CORE_M, edge), b0 = off(B, BENCH_CORE_M, edge), a1 = off(A, BENCH_CORE_M + BENCH_EASE_M, edge), b1 = off(B, BENCH_CORE_M + BENCH_EASE_M, edge);
          out.quads.push({ ring: [a0, b0, b1, a1], floor: (x, z, original) => {
            if (original === undefined) return design(x, z);
            // Distance out from the core edge, 0..1.
            const ex = b0[0] - a0[0], ez = b0[1] - a0[1], l = Math.hypot(ex, ez) || 1, nx = -ez / l, nz = ex / l;
            const d = Math.abs((x - a0[0]) * nx + (z - a0[1]) * nz) / BENCH_EASE_M, t = Math.max(0, Math.min(1, d));
            const w = 1 - t * t * (3 - 2 * t);
            return original + w * (design(x, z) - original);
          } });
        }
      }
    }
  }
  return out;
}

/** The ground as the banks should read it: a bench's design height inside its core. */
export function benchGround(ground: (x: number, z: number) => number | null, bench: Bench) {
  // Cores bucketed by 10 m cell, so a sample tests only the few that reach it.
  const B = 10, buckets = new Map<number, Bench['core']>();
  const key = (i: number, j: number) => (i + 5000) * 10000 + (j + 5000);
  for (const c of bench.core) {
    const xs = c.ring.map(q => q[0]), zs = c.ring.map(q => q[1]);
    for (let i = Math.floor(Math.min(...xs) / B); i <= Math.floor(Math.max(...xs) / B); i++)
      for (let j = Math.floor(Math.min(...zs) / B); j <= Math.floor(Math.max(...zs) / B); j++) {
        const k = key(i, j); const list = buckets.get(k); if (list) list.push(c); else buckets.set(k, [c]);
      }
  }
  return (x: number, z: number) => {
    for (const c of buckets.get(key(Math.floor(x / B), Math.floor(z / B))) ?? []) if (pointIn(x, z, c.ring)) return c.y(x, z);
    return ground(x, z);
  };
}

function pointIn(x: number, z: number, ring: readonly P2[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
