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
import type { GroundYield } from './surface-build';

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

/** Whether two bridge runs are tracks on one structure: they run side by side, or split from one
 * another, overlapping along their shared direction. Two bridges end to end (an at-grade stretch
 * between them) are separate structures (Codex). */
function together(a: Run, b: Run) {
  const [ax, az] = direction(a), [bx, bz] = direction(b);
  if (Math.abs(ax * bx + az * bz) < PARALLEL_COS) return false;
  const near = (p: Run, q: Run) => p.pts.some(([x, z]) => q.pts.some((_, i) => i > 0 && segDist(x, z, q.pts[i - 1], q.pts[i]) < NEIGHBOUR_M));
  if (!near(a, b) && !near(b, a)) return false;
  const proj = (r: Run) => { const v = r.pts.map(([x, z]) => x * ax + z * az); return [Math.min(...v), Math.max(...v)]; };
  const [a0, a1] = proj(a), [b0, b1] = proj(b);
  return Math.min(a1, b1) - Math.max(a0, b0) > OVERLAP_M;
}

/** Two tracks share a structure only where they overlap along it by more than this. */
const OVERLAP_M = 3;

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
export function deckOutline(st: RailStructure, stepM = 2, also: readonly (readonly P2[])[] = []) {
  const rows: { s: number; lo: number; hi: number }[] = [];
  const pad = TRACK_HALF_M + DECK_MARGIN_M;
  const count = Math.max(1, Math.ceil((st.s1 - st.s0) / stepM));
  for (let k = 0; k <= count; k++) {
    const s = st.s0 + ((st.s1 - st.s0) * k) / count;
    let lo = Infinity, hi = -Infinity;
    for (const pts of [...st.runs.map(r => r.pts), ...also]) for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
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
 * Lint (like lint:roads): where two tracks of one structure run within `nearM` of each other (side
 * by side on adjacent deck, or converging at a switch), their drawn heights must agree, compared
 * across the gap. Returns every step over `toleranceM`, worst first.
 */
export function railDeckSteps<R extends Run>(structures: readonly RailStructure<R>[], heightOf: (run: R, x: number, z: number) => number | null,
  nearM = 2 * (TRACK_HALF_M + DECK_MARGIN_M) - 0.5, toleranceM = 0.05) {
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

/** How far out along a track's approach the shelf level is read, metres from the bridge end. */
const SHELF_M: readonly [number, number] = [10, 20];
/** An approach fill runs out to where the ground is within this of the deck, at most FILL_MAX_M. */
const FILL_TOLERANCE_M = 0.3, FILL_MAX_M = 30;
/** The steepest grade a deck takes between its two shelf levels (main lines: 1-2%). */
const MAX_GRADE = 0.03;

type Ground = (x: number, z: number) => number | null;

/** Points every `step` metres along a polyline from its `from` end, out to `length`. */
function walkFrom(pts: readonly P2[], fromStart: boolean, length: number, step: number) {
  const line = fromStart ? pts : [...pts].reverse();
  const out: { d: number; p: P2 }[] = [];
  let d = 0;
  for (let i = 1; i < line.length && d <= length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = out.length ? Math.ceil(d / step) * step - d : 0; t <= l && d + t <= length; t += step)
      out.push({ d: d + t, p: [a[0] + (b[0] - a[0]) * t / (l || 1), a[1] + (b[1] - a[1]) * t / (l || 1)] });
    d += l;
  }
  return out;
}

export interface RailDeck {
  /** Scene y of the deck's top (the track's bed) at (x, z). */
  surface: (x: number, z: number) => number;
  /** The level at each end, scene y. */
  levels: [number, number];
  /** The deck's outline: every track on the structure and its approaches, so the deck ends square. */
  rows: { s: number; lo: number; hi: number }[];
  /** Graded fills under the approaches, where the bridge ends short of the shelf: one per end. */
  fills: Fill[];
}

/** An approach fill: a rectangle in the structure's frame, from `s0` to `s1` along, `lo` to `hi` across. */
export interface Fill { ring: P2[]; level: number; s0: number; s1: number; lo: number; hi: number }

const point = (st: RailStructure, s: number, c: number): P2 => [st.ox + st.dx * s - st.dz * c, st.oz + st.dz * s + st.dx * c];

/**
 * The structure's one deck (Sam, 2026-11-29). A viaduct deck is level across: the old per-track
 * grades took each track's end height from the bare-earth DEM, and where OSM's bridge ends land on
 * the skewed slope of the cut those heights differed by up to 5 m side by side.
 *
 * Each end's level is read where the tracks really are, on their approaches 10-20 m beyond the
 * bridge ends (the median over every track ending there). The deck runs straight between the two
 * levels. Where a track's bridge end stands over lower ground, its approach is filled to the level.
 */
export function railDeck(st: RailStructure, rail: readonly Run[], ground: Ground): RailDeck | null {
  const mid = (st.s0 + st.s1) / 2;
  const samples: number[][] = [[], []], own: number[][] = [[], []];
  const ends: { p: P2; side: 0 | 1; approach: readonly P2[]; fromStart: boolean }[] = [];
  const joined: (readonly P2[])[] = [];
  for (const run of st.runs) for (const first of [true, false]) {
    const p = first ? run.pts[0] : run.pts[run.pts.length - 1];
    const side = along(st, ...p) < mid ? 0 : 1;
    // The approach: a ground track joining this end, else the axis carried outward.
    const next = rail.find(r => r.kind !== 'bridge' && r.pts.length > 1 && [r.pts[0], r.pts[r.pts.length - 1]].some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5));
    let approach: readonly P2[], fromStart = true;
    if (next) { approach = next.pts; fromStart = Math.hypot(next.pts[0][0] - p[0], next.pts[0][1] - p[1]) < 0.5; }
    else { const k = side ? 1 : -1; approach = [p, [p[0] + st.dx * k * 40, p[1] + st.dz * k * 40]]; }
    ends.push({ p, side, approach, fromStart });
    if (next) joined.push(next.pts);
    const at = ground(...p);
    if (at !== null && Number.isFinite(at)) own[side].push(at);
    for (const { d, p: q } of walkFrom(approach, fromStart, SHELF_M[1], 2)) if (d >= SHELF_M[0]) {
      const y = ground(...q);
      if (y !== null && Number.isFinite(y)) samples[side].push(y);
    }
  }
  const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const pair = (v: number[][]): [number, number] | null => {
    const a = median(v[0]), b = median(v[1]);
    return a === null && b === null ? null : [a ?? b!, b ?? a!];
  };
  // A shelf that would set the deck on a grade no railway takes is a slope in the DEM, not the
  // approach: then the deck runs between its own ends' heights (still level across), unfilled.
  const shelf = pair(samples), bare = pair(own);
  const plausible = shelf && Math.abs(shelf[1] - shelf[0]) <= MAX_GRADE * Math.max(st.s1 - st.s0, 1);
  const levels = plausible ? shelf : bare;
  if (!levels) return null;
  const surface = (x: number, z: number) => {
    const t = Math.max(0, Math.min(1, (along(st, x, z) - st.s0) / ((st.s1 - st.s0) || 1)));
    return levels[0] + (levels[1] - levels[0]) * t;
  };
  const rows = deckOutline(st, 2, joined);
  const fills: Fill[] = [];
  if (plausible && rows.length > 1) for (const side of [0, 1] as const) {
    // How far out the ground stays low, along each track's approach from this end.
    let reach = 0;
    for (const e of ends) if (e.side === side) {
      const walk = walkFrom(e.approach, e.fromStart, FILL_MAX_M, 1);
      const low = walk.filter(({ p }) => { const y = ground(...p); return y !== null && y < levels[side] - FILL_TOLERANCE_M; });
      // Past the deck's own end: what lies under the slab needs no fill.
      const beyond = low.length ? Math.abs(along(st, ...low[low.length - 1].p) - (side ? st.s1 : st.s0)) : 0;
      if (low.length && (side ? along(st, ...low[low.length - 1].p) > st.s1 : along(st, ...low[low.length - 1].p) < st.s0)) reach = Math.max(reach, beyond);
    }
    if (reach <= 0) continue;
    const row = side ? rows[rows.length - 1] : rows[0], lo = row.lo - 0.5, hi = row.hi + 0.5;
    // From half a metre under the slab's end out to a metre past the last low point.
    const [s0, s1] = side ? [st.s1 - 0.5, st.s1 + Math.min(FILL_MAX_M, reach + 1)] : [st.s0 - Math.min(FILL_MAX_M, reach + 1), st.s0 + 0.5];
    fills.push({ level: levels[side], s0, s1, lo, hi, ring: [point(st, s0, lo), point(st, s1, lo), point(st, s1, hi), point(st, s0, hi)] });
  }
  return { surface, levels, rows, fills };
}

/** The deck slab: its top just under the track (drawn 0.13 m over the surface), its depth, parapets. */
const SLAB_TOP_M = 0.08, SLAB_DEPTH_M = 0.85, PARAPET_M = 0.9, PARAPET_THICK_M = 0.3;

type Quad = (a: number[], b: number[], c: number[], d: number[], color: string) => void;

/**
 * Draws a structure's one deck: the outline's top, its two fascias and underside, and a parapet
 * along each edge, all on the shared surface (scene y). Colours: top `top`, everything else `side`.
 */
export function drawRailDeck(quad: Quad, st: RailStructure, deck: Pick<RailDeck, 'rows' | 'fills'> & { surface: (x: number, z: number) => number },
  top: string, side: string, ground?: Ground) {
  const { rows, surface } = deck;
  const at = (s: number, c: number, lift: number) => {
    const x = st.ox + st.dx * s - st.dz * c, z = st.oz + st.dz * s + st.dx * c;
    return [x, surface(x, z) + lift, z];
  };
  // Outward directions: up, down, and across the axis toward -c (lo) and +c (hi).
  const UP = [0, 1, 0], DOWN = [0, -1, 0], LO = [st.dz, 0, -st.dx], HI = [-st.dz, 0, st.dx];
  let quads = 0;
  /** A quad facing `want` (front faces wind counter-clockwise, seen from outside). */
  const face = (a: number[], b: number[], c: number[], d: number[], want: number[], color: string) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] >= 0) quad(a, b, c, d, color); else quad(a, d, c, b, color);
    quads++;
  };
  const lift = (v: number[], dy: number) => [v[0], v[1] + dy, v[2]];
  for (let i = 1; i < rows.length; i++) {
    const p = rows[i - 1], q = rows[i];
    const [al, ar, bl, br] = [at(p.s, p.lo, SLAB_TOP_M), at(p.s, p.hi, SLAB_TOP_M), at(q.s, q.lo, SLAB_TOP_M), at(q.s, q.hi, SLAB_TOP_M)];
    face(al, ar, br, bl, UP, top);
    face(al, bl, lift(bl, -SLAB_DEPTH_M), lift(al, -SLAB_DEPTH_M), LO, side);
    face(ar, br, lift(br, -SLAB_DEPTH_M), lift(ar, -SLAB_DEPTH_M), HI, side);
    face(lift(al, -SLAB_DEPTH_M), lift(ar, -SLAB_DEPTH_M), lift(br, -SLAB_DEPTH_M), lift(bl, -SLAB_DEPTH_M), DOWN, side);
    // Parapets: an outer face flush with the fascia, a top, and an inner face.
    for (const [edge, inward, out] of [['lo', PARAPET_THICK_M, LO], ['hi', -PARAPET_THICK_M, HI]] as const) {
      if (Math.abs(q[edge] - p[edge]) > 1) continue;
      const o0 = at(p.s, p[edge], SLAB_TOP_M), o1 = at(q.s, q[edge], SLAB_TOP_M);
      const i0 = at(p.s, p[edge] + inward, SLAB_TOP_M), i1 = at(q.s, q[edge] + inward, SLAB_TOP_M);
      face(o0, o1, lift(o1, PARAPET_M), lift(o0, PARAPET_M), out, side);
      face(lift(o0, PARAPET_M), lift(o1, PARAPET_M), lift(i1, PARAPET_M), lift(i0, PARAPET_M), UP, side);
      face(i0, i1, lift(i1, PARAPET_M), lift(i0, PARAPET_M), out.map(c => -c), side);
    }
  }
  // End faces: the slab's two ends close (Codex: an open end showed where a deck stands over low
  // ground with no approach fill).
  for (const [row, out] of [[rows[0], -1], [rows[rows.length - 1], 1]] as const) {
    const l = at(row.s, row.lo, SLAB_TOP_M), r = at(row.s, row.hi, SLAB_TOP_M);
    face(l, r, lift(r, -SLAB_DEPTH_M), lift(l, -SLAB_DEPTH_M), [st.dx * out, 0, st.dz * out], side);
  }
  // Wing walls: concrete faces on a fill's two long sides, from its level down past the ground
  // beside it, just outside the fill's own edge (the ground skirt stands on the edge itself).
  if (ground) for (const f of deck.fills) for (const [c, out] of [[f.lo - 0.05, LO], [f.hi + 0.05, HI]] as const) {
    for (let s = f.s0; s < f.s1 - 1e-6; s += 2) {
      const t = Math.min(s + 2, f.s1), [ax, az] = point(st, s, c), [bx, bz] = point(st, t, c);
      const ga = ground(ax, az), gb = ground(bx, bz);
      if (ga === null || gb === null || Math.max(ga, gb) > f.level - FILL_TOLERANCE_M) continue;
      const topA = surface(ax, az) + SLAB_TOP_M, topB = surface(bx, bz) + SLAB_TOP_M;
      face([ax, topA, az], [bx, topB, bz], [bx, gb - 0.3, bz], [ax, ga - 0.3, az], out, side);
    }
  }
  return quads;
}

/** Every rail viaduct's approach fills, as graded ground yields (applied before the ground is drawn). */
export function railApproachYields(rail: readonly Run[], ground: Ground): GroundYield[] {
  return railStructures(rail).flatMap(st => railDeck(st, rail, ground)?.fills ?? [])
    .map(f => ({ grade: true, ring: f.ring, floor: () => f.level }));
}
