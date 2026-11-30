import { segDist, type P2 } from '../vignette/geom';
import { area, clip, plane } from './cutting';
import { ribbons } from './connector-corridor';
import { autoBanks } from './auto-banks';
import { roadWidth } from './transport-data';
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
  /** Axis stations (metres) left untouched, such as where a deck and the street it continues land
   * on the cut (filling there stood the ground through the street's draped pavement). The band
   * fades out into each gap as it does at its ends. */
  gaps?: [number, number][];
  /** Per-station band edges (an automatic bank, auto-banks.ts): replaces `top` and `toe` at axis
   * station s. */
  edges?: (s: number) => { top: number; toe: number };
}

export const BANKS: Bank[] = [
  // F2: the Connector's cut beside Andrew Young International Boulevard, Freedom Parkway's ramps
  // below. Sampled across, the drop runs from -3 to +9 m off this axis (the staircase moves its
  // top between -3 and +1 and its toe between +5 and +9).
  {
    name: 'F2 Andrew Young cut',
    axis: [[1110, -770], [1120, -750], [1132, -740], [1140, -728], [1148, -715], [1158, -700], [1168, -685], [1178, -665], [1188, -645], [1198, -622]],
    top: -4.5, toe: 9,
    // The overpass and its ramp deck land on the cut's top here (both deck ends): the ground under the
    // landing stays the plateau they rest on. Either side the bank runs straight, and road 63 along
    // the cut's top drapes onto it (the bank is carved before streets drape).
    gaps: [[75, 86]],
  },
];

/** Station spacing along a bank, metres. */
const STEP_M = 6;
/** Samples of the plateau and the trench floor lie this far beyond the bank's edges, metres. */
const SAMPLE_BEYOND_M = 1.5;
/** Shelves beyond the bank's edges, metres: wider than a cell's diagonal past the staircase. */
const SHELF_M = 5;
/** Within this of a street's edge a bank only cuts, metres (more than a 5 m cell's half-diagonal). */
const STREET_CUT_ONLY_M = 4;
/** The bank's toe and shelf keep this far from pavement on the low side, metres. */
const PAVEMENT_CLEAR_M = 0.3;
/** A bank fades into the ground over this length at each end, metres; and into a gap over GAP_EASE_M. */
const GAP_EASE_M = 3;
/** A bank fades into the ground over this length at each end, metres. */
const END_EASE_M = 9;
/** A shelf leaves ground within this of its design height alone at its outer edge (none at the bank). */
const SHELF_TOLERANCE_M = 1.3;
/** Edge heights are averaged over this many stations either side. */
const SMOOTH = 1;

/** Graded yields for every bank meeting `inside` (the carvable board). */
export function bankYields(banks: readonly Bank[], ground: (x: number, z: number) => number | null,
  inside: { minX: number; maxX: number; minZ: number; maxZ: number }, pavement: readonly (readonly [P2, P2])[] = [],
  streets: readonly { a: P2; b: P2; half: number }[] = [], stops: readonly (readonly [P2, P2])[] = []): GroundYield[] {
  const out: GroundYield[] = [];
  for (const bank of banks) {
    const stations = axisStations(bank.axis);
    // Only pavement near this bank can stop its toe.
    const xs = bank.axis.map(q => q[0]), zs = bank.axis.map(q => q[1]), m = 30;
    const box = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m];
    // At-grade streets are draped on the ground before it is carved: inside one, the ground keeps
    // its height, or it would stand through the street's pavement (or leave it floating).
    const nearStreets = streets.filter(({ a, b, half }) => Math.max(a[0], b[0]) + half >= box[0] && Math.min(a[0], b[0]) - half <= box[1] && Math.max(a[1], b[1]) + half >= box[2] && Math.min(a[1], b[1]) - half <= box[3]);
    const onStreet = (x: number, z: number) => nearStreets.some(({ a, b, half }) => segDist(x, z, a, b) < half);
    // Near a street the bank only cuts: a filled vertex there lifts the street's triangles too.
    const nearStreet = (x: number, z: number) => nearStreets.some(({ a, b, half }) => segDist(x, z, a, b) < half + STREET_CUT_ONLY_M);
    const streetEdges: [P2, P2][] = [];
    for (const { a, b, half } of nearStreets) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * half, nz = (b[0] - a[0]) / l * half;
      streetEdges.push([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]], [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz]], [[a[0] + nx, a[1] + nz], [a[0] - nx, a[1] - nz]], [[b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]]);
    }
    const inBox = ([a, b]: readonly [P2, P2]) => Math.max(a[0], b[0]) >= box[0] && Math.min(a[0], b[0]) <= box[1] && Math.max(a[1], b[1]) >= box[2] && Math.min(a[1], b[1]) <= box[3];
    const near = pavement.filter(inBox);
    // The top stops short of pavement on the high side too (a ramp on the terrace above), and of
    // anything else that must keep its ground (a building's walls).
    const highStops = [...streetEdges, ...near, ...stops.filter(inBox)];
    // Each station's top and toe points and their raw heights.
    const rows = stations.map(({ s, p, n }) => {
      const at = (o: number): P2 => [p[0] + n[0] * o, p[1] + n[1] * o];
      let { top, toe } = bank.edges ? bank.edges(s) : bank;
      // The top and its shelf stop short of a street on the high side, as the toe does of a lane.
      const street = firstHit(p, [-n[0], -n[1]], highStops, -top + SHELF_M + SAMPLE_BEYOND_M);
      if (street !== null) top = Math.min(toe - 2, Math.max(top, -(street - PAVEMENT_CLEAR_M)));
      // The toe and its shelf stop short of pavement on the low side (a Connector lane's edge): the
      // bank never regrades a lane.
      const lane = firstHit(p, n, near, toe + SHELF_M + SAMPLE_BEYOND_M);
      if (lane !== null) toe = Math.max(top + 2, Math.min(toe, lane - PAVEMENT_CLEAR_M));
      // A shifted top samples the plateau behind the bank's usual top: under a deck it is fill.
      const shelf = lane === null ? SHELF_M : Math.max(0.5, Math.min(SHELF_M, lane - PAVEMENT_CLEAR_M - toe));
      const upper = street === null ? SHELF_M : Math.max(0.5, Math.min(SHELF_M, street - PAVEMENT_CLEAR_M + top));
      return { s, top: at(top), toe: at(toe), high: at(top - upper), low: at(toe + shelf),
        hiY: ground(...at(top - SAMPLE_BEYOND_M)), loY: ground(...at(toe + SAMPLE_BEYOND_M)) };
    });
    const smooth = (k: 'hiY' | 'loY', i: number) => {
      const vals: number[] = [];
      for (let j = i - SMOOTH; j <= i + SMOOTH; j++) { const v = rows[j]?.[k]; if (v != null) vals.push(v); }
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    };
    const pts = rows.map((r, i) => ({ ...r, hi: smooth('hiY', i), lo: smooth('loY', i) }));
    // The band fades into the untouched ground over END_EASE_M at each end of every run of
    // segments it draws, so no skirt stands there (a skipped segment mid-bank left an edge metres
    // high, Connector 2026-11-30).
    const drawn = (i: number) => i >= 1 && i < pts.length && !((bank.gaps ?? []).some(([g0, g1]) => (pts[i - 1].s + pts[i].s) / 2 > g0 && (pts[i - 1].s + pts[i].s) / 2 < g1)
      || pts[i - 1].hi === null || pts[i - 1].lo === null || pts[i].hi === null || pts[i].lo === null || pts[i - 1].hi! - pts[i - 1].lo! < 2 || pts[i].hi! - pts[i].lo! < 2);
    const runOf = (i: number) => { let a = i, b = i; while (drawn(a - 1)) a--; while (drawn(b + 1)) b++; return { s0: pts[a - 1].s, s1: pts[b].s }; };
    let s0 = 0, s1 = 0;
    const fade = (s: number, design: number, original?: number, x = NaN, z = NaN) => {
      if (original === undefined) return design;
      if (onStreet(x, z)) return original;
      if (nearStreet(x, z)) design = Math.min(design, original);
      let w = Math.max(0, Math.min(1, (s - s0) / END_EASE_M, (s1 - s) / END_EASE_M));
      for (const [g0, g1] of bank.gaps ?? []) w = Math.min(w, Math.max(0, s < g0 ? (g0 - s) / GAP_EASE_M : s > g1 ? (s - g1) / GAP_EASE_M : 0));
      return original + w * (design - original);
    };
    const push = (t: V[], floor: GroundYield['floor'], tag: string) => {
      const c = clip(t, inside);
      if (c.length >= 3 && area(c) > 1e-4) out.push({ grade: true, ring: c.map(q => [q[0], q[2]] as const), floor, tag, group: bank.name });
    };
    const P = (q: P2, y: number): V => [q[0], y, q[1]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if ((bank.gaps ?? []).some(([g0, g1]) => (a.s + b.s) / 2 > g0 && (a.s + b.s) / 2 < g1) || a.hi === null || a.lo === null || b.hi === null || b.lo === null) continue;
      // Only a real cut: the plateau stands at least 2 m over the trench floor.
      if (a.hi - a.lo < 2 || b.hi - b.lo < 2) continue;
      const run = runOf(i);
      // The bank: one plane per triangle, from the plateau at the top edge to the trench at the toe.
      const A = P(a.top, a.hi), B = P(b.top, b.hi), C = P(b.toe, b.lo), D = P(a.toe, a.lo);
      // The axis station across the segment (a plane through the stations), for the end fade.
      const st = (t: V[]) => plane(t.map(q => [q[0], q === A || q === D ? a.s : b.s, q[2]]));
      for (const t of [[A, B, C], [A, C, D]]) { const f = plane(t), at = st(t); push(t, (x, z, original) => { s0 = run.s0; s1 = run.s1; return fade(at(x, z), f(x, z), original, x, z); }, 'band'); }
      // The shelves either side reach past every cell the staircase touches, so the band's outer
      // edges lie on plain plateau and trench. They only take out the staircase's leftovers: a
      // plateau vertex standing in the trench is cut to the trench floor, a trench vertex dipping
      // into the plateau is filled to it, and ground already within tolerance keeps its height
      // (Connector lanes start on the trench shelf).
      for (const [e0, e1, f0, f1, y0, y1, sign] of [[a.toe, b.toe, a.low, b.low, a.lo, b.lo, 1], [a.top, b.top, a.high, b.high, a.hi, b.hi, -1]] as const) {
        const quad = [P(e0, 0), P(e1, 0), P(f1, 1), P(f0, 1)];
        for (const t of [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]]) {
          // Across the shelf from its inner edge (0) to its outer edge (1), and its design height.
          const across = plane(t), design = plane(t.map((q, k) => [q[0], [y0, y1, y1, y0][[0, 1, 2, 3].find(j => quad[j] === q)!], q[2]]));
          const at = plane(t.map(q => [q[0], q === quad[0] || q === quad[3] ? a.s : b.s, q[2]]));
          push(t, (x, z, original) => {
            // Zero at the bank's edge, so both sides of that seam agree and no skirt stands there.
            const u = Math.max(0, Math.min(1, across(x, z))), tol = SHELF_TOLERANCE_M * u, d = design(x, z);
            if (original === undefined) return d;
            // Back to the original ground at the outer edge, which no other yield meets: a step
            // left there stood as a skirt (metres high where a stair plateau reached the trench).
            const shelf = sign > 0 ? Math.min(original, d + tol) : Math.max(original, d - tol);
            s0 = run.s0; s1 = run.s1;
            return fade(at(x, z), shelf + (original - shelf) * u * u * (3 - 2 * u), original, x, z);
          }, sign > 0 ? 'toe-shelf' : 'top-shelf');
        }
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

/** Distance along the unit ray from p to the nearest crossing with any segment, within `reach`. */
function firstHit(p: P2, u: P2, segments: readonly (readonly [P2, P2])[], reach: number) {
  let best: number | null = null;
  for (const [a, b] of segments) {
    const ex = b[0] - a[0], ez = b[1] - a[1], den = u[0] * ez - u[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const wx = a[0] - p[0], wz = a[1] - p[1];
    const t = (wx * ez - wz * ex) / den, v = (wx * u[1] - wz * u[0]) / den;
    if (t >= 0 && t <= reach && v >= 0 && v <= 1 && (best === null || t < best)) best = t;
  }
  return best;
}

/** Bank yields for a board, carved with its own terrain before streets drape (terrain/model.ts
 * options.yields), so a street running along a cut's top drapes onto the bank, not the staircase.
 * The toe stops short of Connector lanes (painted after the carve, on the ribbon's own grade). */
export function boardBankYields(ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, stepM: number) {
  const pavement: [P2, P2][] = [];
  for (const r of ribbons) if (r.kind === 'ground') for (const side of ['inner', 'outer'] as const)
    for (let k = 1; k < r.rows.length; k++) pavement.push([r.rows[k - 1][side], r.rows[k][side]]);
  return bankYields(BANKS, ground, { minX: bounds.minX + stepM, maxX: bounds.maxX - stepM, minZ: bounds.minZ + stepM, maxZ: bounds.maxZ - stepM }, pavement);
}

/**
 * Every cut on a board (road kit 4, Sam's saw-tooth, City-wide): benches under at-grade ribbons
 * that would tilt on a cut's slope, then a bank along every freeway cut (the surveyed BANKS and the
 * automatic ones, auto-banks.ts), reading the benches' heights where they meet them. Carved before
 * streets drape, as boardBankYields is. Deck landings are gaps, and a bank's top stops short of
 * pavement, streets and buildings. Benches are pushed last: a vertex in a bench and a bank's shelf
 * takes the bench (surface-build's `lower` keeps the last graded yield).
 */
export function boardCutYields(ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, stepM: number,
  city: { buildings?: { rings: P2[][] }[]; terrainTransport?: { roads: { kind?: string; cls: string; sub?: string | null; name?: string | null; pts: P2[] }[] } },
  focus?: readonly { at: P2; reachM: number }[]): GroundYield[] {
  const inside = { minX: bounds.minX + stepM, maxX: bounds.maxX - stepM, minZ: bounds.minZ + stepM, maxZ: bounds.maxZ - stepM };
  // With a focus (siteCutYields keeps the yields in its discs and drops the rest), only ribbons
  // within FOCUS_MARGIN_M of a disc: the others' benches and banks would only be dropped, at boot cost.
  const close = (p: P2) => !focus || focus.some(f => Math.hypot(p[0] - f.at[0], p[1] - f.at[1]) < f.reachM + FOCUS_MARGIN_M);
  const near = focus ? ribbons.filter(r => r.rows.some(q => close(q.inner) || close(q.outer))) : ribbons;
  // Pavement, decks and walls likewise (a bank's stops look a few metres from its stations).
  const pavement: [P2, P2][] = [];
  for (const r of ribbons) if (r.kind === 'ground') for (const side of ['inner', 'outer'] as const)
    for (let k = 1; k < r.rows.length; k++) if (close(r.rows[k - 1][side]) || close(r.rows[k][side])) pavement.push([r.rows[k - 1][side], r.rows[k][side]]);
  // Deck landings: a deck end no other deck continues.
  const decks = (city.terrainTransport?.roads ?? []).filter(r => r.kind === 'bridge' && r.pts.length > 1 && r.pts.some(close));
  const landings: { p: P2; dir: P2; width: number; cls: string }[] = [];
  for (const d of decks) for (const last of [false, true]) {
    const p = last ? d.pts.at(-1)! : d.pts[0], q = last ? d.pts.at(-2)! : d.pts[1];
    if (decks.some(o => o !== d && o.pts.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) < 0.5))) continue;
    const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    landings.push({ p, dir: [(p[0] - q[0]) / l, (p[1] - q[1]) / l], width: roadWidth(d), cls: d.cls });
  }
  const walls: [P2, P2][] = [];
  for (const b of city.buildings ?? []) for (const ring of b.rings.slice(0, 1)) if (ring.some(close)) for (let i = 0; i < ring.length; i++) walls.push([ring[i], ring[(i + 1) % ring.length]]);
  // Benches and pads (levelling ground under ramps and deck landings) are left out: at-grade
  // Connector lanes are painted on the ground, so no yield may move the ground under them
  // (coordinator, 2026-11-30); a ramp riding a cut wall needs its own surface instead.
  const banks = [...BANKS, ...autoBanks(ground, inside, landings.map(l => l.p), BANKS, near)];
  const out = bankYields(banks, ground, inside, pavement, [], walls);
  return out;
}

/**
 * The cut sites (road kit 4, coordinator 2026-11-29: Sam's three sites first): F2's surveyed bank and
 * its landing, the Sweet Auburn on-ramp on the cut wall (it crosses the north-corner / sweet-auburn
 * seam), and the Connector cut at Sam's cam 800,-1139 (the bank along 437103197's outer side).
 *
 * Off (release 25, 2026-11-30): at City's 150 m orbit the sites drew worse than release 24. Their
 * yields moved the ground under draped at-grade pavement, and clipping left sliver triangles. Until
 * that is fixed no area carves its cut sites, and each carves release 24's yields instead
 * (boardBankYields, the surveyed F2 bank), clipped in the browser; no patch is read or written.
 */
export const PLANNED_CUT_SITES: Record<string, { at: P2; reachM: number }[]> = {
  'north-corner': [{ at: [1155, -697], reachM: 95 }, { at: [1218, -560], reachM: 75 }],
  'sweet-auburn': [{ at: [1236, -510], reachM: 55 }],
  downtown: [{ at: [780, -1085], reachM: 85 }],
};
export const CUT_SITES: Record<string, { at: P2; reachM: number }[]> = {};

/** A ribbon this far beyond every cut site's reach (metres) is left out of its area's cut yields:
 * its banks and benches lie well past the reach (a bank's yields stay within ~40 m of its ribbon). */
const FOCUS_MARGIN_M = 120;

/** boardCutYields kept to an area's CUT_SITES (and its surveyed BANKS); none elsewhere. */
export function siteCutYields(area: string, ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, stepM: number,
  city: Parameters<typeof boardCutYields>[3]): GroundYield[] {
  // Dev: ?nocut draws the ground without any cut site (the saw-tooth lint's before count);
  // ?cutsites turns the planned sites on, and ?cutclass=band,toe-shelf,top-shelf,bench,pad keeps
  // only those yields (bisecting the 150 m regression).
  const dev = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  if (dev?.has('nocut')) return [];
  const sites = dev?.has('cutsites') ? PLANNED_CUT_SITES[area] : CUT_SITES[area];
  const classes = dev?.get('cutclass')?.split(',');
  // The cut sites are off (CUT_SITES): release 24's yields.
  if (!sites) return boardBankYields(ground, bounds, stepM);
  return cutSiteYields(sites, ground, bounds, stepM, city, classes);
}

/** A board's cut yields at these sites: whole banks that reach one, off at-grade pavement. */
export function cutSiteYields(sites: readonly { at: P2; reachM: number }[], ground: (x: number, z: number) => number | null,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, stepM: number,
  city: Parameters<typeof boardCutYields>[3], classes?: readonly string[]): GroundYield[] {
  const all = boardCutYields(ground, bounds, stepM, city, sites).filter(y => !classes || classes.includes(y.tag ?? ''));
  // Whole banks: one whose yields reach a site is kept to its faded ends, never cut off mid-band
  // at the site's edge (that left a wall metres high, Connector 2026-11-30).
  const centre = (y: GroundYield) => [y.ring.reduce((a, p) => a + p[0], 0) / y.ring.length, y.ring.reduce((a, p) => a + p[1], 0) / y.ring.length];
  const kept = new Set(all.filter(y => { const [cx, cz] = centre(y); return sites.some(s => Math.hypot(cx - s.at[0], cz - s.at[1]) < s.reachM); }).map(y => y.group));
  return blendOverlaps(offPavement(all.filter(y => kept.has(y.group))));
}

/** Overlapping yields blend over this far inside each one's edge, metres. */
const BLEND_M = 2;

/**
 * One continuous floor for all the yields: where several hold a point (banks of neighbouring
 * ribbons in one cut), their floors blend, each weighted by how far inside its own ring the point
 * lies (none at its edge). The surface keeps the last graded yield's floor, so before this a vertex
 * on an overlap's edge took one bank's floor or the other's by rounding: cracks metres high on the
 * Connector's bank (846.6,-1030.6, 2026-11-30).
 */
export function blendOverlaps(yields: readonly GroundYield[]): GroundYield[] {
  const C = 8, cells = new Map<string, number[]>();
  const box = yields.map(y => { const xs = y.ring.map(p => p[0]), zs = y.ring.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; });
  box.forEach((b, k) => { for (let i = Math.floor(b[0] / C); i <= Math.floor(b[1] / C); i++) for (let j = Math.floor(b[2] / C); j <= Math.floor(b[3] / C); j++) { const key = i + ',' + j; let l = cells.get(key); if (!l) cells.set(key, l = []); l.push(k); } });
  const sign = yields.map(y => Math.sign(signedArea(y.ring as P2[])) || 1);
  /** How far inside the convex ring (x, z) lies, or -1 outside. */
  const depth = (k: number, x: number, z: number) => {
    const r = yields[k].ring; let d = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
      if (!l) continue;
      const side = sign[k] * (ex * (z - a[1]) - ez * (x - a[0])) / l;
      if (side < -1e-6) return -1;
      d = Math.min(d, side);
    }
    return d;
  };
  const floors = yields.map(y => y.floor);
  const floor = (self: number) => (x: number, z: number, original?: number) => {
    let sum = 0, weights = 0, any = 0, count = 0;
    for (const k of cells.get(Math.floor(x / C) + ',' + Math.floor(z / C)) ?? []) {
      if (x < box[k][0] - 1e-6 || x > box[k][1] + 1e-6 || z < box[k][2] - 1e-6 || z > box[k][3] + 1e-6) continue;
      const d = depth(k, x, z);
      if (d < 0) continue;
      const f = floors[k](x, z, original), w = Math.min(1, d / BLEND_M);
      sum += w * f; weights += w; any += f; count++;
    }
    // On shared edges only (all weights nil) the floors agree: their mean. Nothing held it: its own.
    return weights > 0 ? sum / weights : count ? any / count : floors[self](x, z, original);
  };
  return yields.map((y, k) => ({ ...y, floor: floor(k) }));
}

/** At-grade Connector pavement keeps its ground within this much of its edge, metres (the lanes
 * are painted on the ground), and a yield eases back to its own floor over PAVEMENT_EASE_M beyond. */
const PAVEMENT_KEEP_M = 0.5, PAVEMENT_EASE_M = 4;

/**
 * The yields with their floors eased back to the original ground near at-grade Connector pavement:
 * the lanes are painted on the ground (connector-paint.ts), so a yield under them lifted or creased
 * the road itself (Ellis, F2, coordinator 2026-11-30). The floors stay continuous, so no edge (and
 * no skirt) is added where a yield meets the pavement.
 */
export function offPavement(yields: readonly GroundYield[]): GroundYield[] {
  const near = pavementDistance(PAVEMENT_KEEP_M + PAVEMENT_EASE_M);
  return yields.map(y => {
    const xs = y.ring.map(p => p[0]), zs = y.ring.map(p => p[1]);
    if (!near.any(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs))) return y;
    const floor = y.floor;
    return { ...y, floor: (x: number, z: number, original?: number) => {
      const f = floor(x, z, original);
      if (original === undefined) return f;
      const u = Math.max(0, Math.min(1, (near.at(x, z) - PAVEMENT_KEEP_M) / PAVEMENT_EASE_M));
      return original + (f - original) * u * u * (3 - 2 * u);
    } };
  });
}

/** Distance from a point to the nearest at-grade Connector lane quad (0 inside one), up to `reach`. */
function pavementDistance(reach: number) {
  const C = 16, cells = new Map<string, { a: P2; b: P2; c: P2; d: P2 }[]>();
  for (const r of ribbons) if (r.kind === 'ground') for (let k = 1; k < r.rows.length; k++) {
    const q = { a: r.rows[k - 1].inner, b: r.rows[k].inner, c: r.rows[k].outer, d: r.rows[k - 1].outer };
    const xs = [q.a[0], q.b[0], q.c[0], q.d[0]], zs = [q.a[1], q.b[1], q.c[1], q.d[1]];
    for (let i = Math.floor((Math.min(...xs) - reach) / C); i <= Math.floor((Math.max(...xs) + reach) / C); i++)
      for (let j = Math.floor((Math.min(...zs) - reach) / C); j <= Math.floor((Math.max(...zs) + reach) / C); j++) {
        const key = i + ',' + j; let list = cells.get(key); if (!list) cells.set(key, list = []); list.push(q);
      }
  }
  const inQuad = (x: number, z: number, q: { a: P2; b: P2; c: P2; d: P2 }) => {
    const ring = [q.a, q.b, q.c, q.d]; let s = 0;
    for (let i = 0; i < 4; i++) { const p = ring[i], n = ring[(i + 1) % 4], cr = (n[0] - p[0]) * (z - p[1]) - (n[1] - p[1]) * (x - p[0]); if (cr) { if (s && Math.sign(cr) !== s) return false; s = Math.sign(cr); } }
    return true;
  };
  return {
    any: (x0: number, x1: number, z0: number, z1: number) => {
      for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) if (cells.has(i + ',' + j)) return true;
      return false;
    },
    at: (x: number, z: number) => {
      let best = reach;
      for (const q of cells.get(Math.floor(x / C) + ',' + Math.floor(z / C)) ?? []) {
        if (inQuad(x, z, q)) return 0;
        for (const [p, n] of [[q.a, q.b], [q.b, q.c], [q.c, q.d], [q.d, q.a]] as const) best = Math.min(best, segDist(x, z, p, n));
      }
      return best;
    },
  };
}

const signedArea = (r: readonly (readonly [number, number])[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
