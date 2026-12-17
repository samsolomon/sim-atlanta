import { Builder, type P2 } from '../vignette/geom';
import type { Ground } from '../landscape/primitives';

/**
 * The seven MIDTOWN letters at Midtown Green, installed at the end of August 2026.
 *
 * Reported (Midtown Alliance, WSB-TV): seven painted plywood letters, each 8 ft tall and 24 in deep,
 * on the Green's northern edge, facing 14th Street.
 *   https://www.midtownatl.com/post/popular-midtown-letters-make-comeback-at-new-14th-street-public-space
 *   https://www.wsbtv.com/news/local/iconic-midtown-letters-return-atlanta-after-5-year-hiatus/MYA42YGDANCF7IEUCOZAKAGJOA/
 * Inferred from the Alliance's photos (an install view and a wide view from the lawn, both on the page
 * above): they see the 1230 tower's south-west face nearly square on, so they look north-east and the
 * row faces roughly south. The spot is on the north side of the east–west path under the 1230 Peachtree plaza (within about 10 m).
 * Estimated: letter widths, stroke widths, band heights (0.4 and 0.62 of the height), colours, the
 * spacing and the concrete pad. The photos are all daytime; the park closes at sunset and no night
 * photo was found, so the letters carry no light of their own.
 */

export const LETTER_HEIGHT = 2.44;
export const LETTER_DEPTH = .61;
const H = LETTER_HEIGHT;
const BANDS = [.4 * H, .62 * H];
const WHITE = '#e8e8e1', PAD = '#b9b6ae';
const GAP = .2;

/** West and east ends of the row's front line, just north of the path and facing due south. East of
 * x 542 the bare-earth grid (surveyed 2018-19) drops 4 m, so the row keeps to the level part. The
 * photos show a grass bank right behind the letters that the grid does not have here. */
const WEST: P2 = [528, -3720.6], EAST: P2 = [540.5, -3720.6];

interface Letter { width: number; top: string; bottom: string; rings: P2[][] }

/** An ellipse arc from angle a to b (radians, 0 = +u, counter-clockwise). */
const arc = (cu: number, cv: number, ru: number, rv: number, a: number, b: number, n: number): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = a + (b - a) * i / n;
    return [cu + ru * Math.cos(t), cv + rv * Math.sin(t)];
  });
const Q = Math.PI / 2;

const M: P2[][] = [[[0, 0], [.66, 0], [.66, .75], [1.14, .45], [1.62, .75], [1.62, 0], [2.28, 0], [2.28, H], [1.62, H], [1.14, 1.5], [.66, H], [0, H]]];
const D: P2[][] = [
  [[0, 0], ...arc(.62, .78, .78, .78, -Q, 0, 4), ...arc(.62, H - .78, .78, .78, 0, Q, 4), [0, H]],
  [[.48, .6], [.48, H - .6], ...arc(.62, H - .86, .28, .26, Q, 0, 2), ...arc(.62, .86, .28, .26, 0, -Q, 2)],
];
const O: P2[][] = [
  arc(.75, H / 2, .75, H / 2, 0, 4 * Q, 16).slice(1),
  [...arc(.75, H - .82, .25, .3, 2 * Q, 0, 4), ...arc(.75, .82, .25, .3, 0, -2 * Q, 4)],
];
const W: P2[][] = [[[.5, 0], [1.02, 0], [1.3, 1.25], [1.58, 0], [2.1, 0], [2.6, H], [2.02, H], [1.8, 1.15], [1.54, H], [1.06, H], [.8, 1.15], [.58, H], [0, H]]];

export const LETTERS: Letter[] = [
  { width: 2.28, top: '#34425c', bottom: '#c58fd4', rings: M },
  { width: .56, top: '#1fadd9', bottom: '#f4600f', rings: [[[0, 0], [.56, 0], [.56, H], [0, H]]] },
  { width: 1.4, top: '#de3a40', bottom: '#1570cc', rings: D },
  { width: 1.3, top: '#f4d012', bottom: '#4cab32', rings: [[[.42, 0], [.88, 0], [.88, 1.82], [1.3, 1.82], [1.3, H], [0, H], [0, 1.82], [.42, 1.82]]] },
  { width: 1.5, top: '#f86a14', bottom: '#2fb0e2', rings: O },
  { width: 2.6, top: '#e255b8', bottom: '#dccf17', rings: W },
  { width: 1.62, top: '#55b53f', bottom: '#1b76c6', rings: [[[0, 0], [.48, 0], [.48, 1.5], [1.12, 0], [1.62, 0], [1.62, H], [1.14, H], [1.14, .94], [.5, H], [0, H]]] },
];

/** A letter's outline cut into level slabs: the face triangles and the edge pieces, each in one band. */
export function slabs(rings: P2[][]) {
  const levels = [...new Set([...rings.flatMap(r => r.map(p => p[1])), ...BANDS].map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b);
  const edges = rings.flatMap(r => r.map((a, i) => [a, r[(i + 1) % r.length]] as [P2, P2]));
  const uAt = ([a, b]: [P2, P2], v: number) => a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]);
  const faces: { v: number; tri: [P2, P2, P2] }[] = [];
  const sides: { v: number; a: P2; b: P2 }[] = [];
  for (let i = 1; i < levels.length; i++) {
    const v0 = levels[i - 1], v1 = levels[i], mid = (v0 + v1) / 2;
    const crossing = edges.filter(([a, b]) => Math.min(a[1], b[1]) < mid && Math.max(a[1], b[1]) > mid)
      .sort((e, f) => uAt(e, mid) - uAt(f, mid));
    for (let k = 0; k + 1 < crossing.length; k += 2) {
      const l = crossing[k], r = crossing[k + 1];
      const a: P2 = [uAt(l, v0), v0], b: P2 = [uAt(r, v0), v0], c: P2 = [uAt(r, v1), v1], d: P2 = [uAt(l, v1), v1];
      if (b[0] - a[0] > 1e-4) faces.push({ v: mid, tri: [a, b, c] });
      if (c[0] - d[0] > 1e-4) faces.push({ v: mid, tri: [a, c, d] });
    }
    for (const e of crossing) {
      // Each edge piece keeps the outline's own direction, so its wall faces outward.
      const up = e[1][1] > e[0][1];
      const low: P2 = [uAt(e, v0), v0], high: P2 = [uAt(e, v1), v1];
      sides.push({ v: mid, a: up ? low : high, b: up ? high : low });
    }
  }
  // Level edges (tops, bottoms, crossbars) have no slab of their own.
  for (const [a, b] of edges) if (Math.abs(a[1] - b[1]) < 1e-4) sides.push({ v: a[1], a, b });
  return { faces, sides };
}

/** Appends the pad and the letters to `b` (flat vertex colour, no material or program of their own). */
export function midtownLetters(b: Builder, ground: Ground) {
  const length = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
  const east: P2 = [(EAST[0] - WEST[0]) / length, (EAST[1] - WEST[1]) / length];
  // z is −north, so turning the row's eastward direction this way points out of the front, south.
  const south: P2 = [-east[1], east[0]];
  const total = LETTERS.reduce((s, l) => s + l.width, 0) + GAP * (LETTERS.length - 1);
  const start = (length - total) / 2;
  /** u along the row, w toward the viewer from the front faces' line. */
  const plan = (u: number, w: number): P2 => [WEST[0] + east[0] * (start + u) + south[0] * w, WEST[1] + east[1] * (start + u) + south[1] * w];
  // One level for the whole row, on the highest ground under it.
  const heights: number[] = [];
  for (let i = 0; i <= 12; i++) for (const w of [.3, -LETTER_DEPTH / 2, -LETTER_DEPTH - .3]) {
    const y = ground(...plan(total * i / 12, w));
    if (y !== null) heights.push(y);
  }
  if (!heights.length) return false;
  const top = Math.max(...heights) + .1, foot = Math.min(...heights) - .2;
  const at = (u: number, w: number, y: number) => { const [x, z] = plan(u, w); return [x, y, z]; };

  const pad = (w0: number, w1: number) => [[-.3, w0], [total + .3, w0], [total + .3, w1], [-.3, w1]] as P2[];
  const slab = pad(.3, -LETTER_DEPTH - .3);
  b.quad(at(...slab[0], top), at(...slab[1], top), at(...slab[2], top), at(...slab[3], top), PAD);
  slab.forEach((p, i) => {
    const q = slab[(i + 1) % 4];
    b.quad(at(...p, foot), at(...q, foot), at(...q, top), at(...p, top), PAD);
  });

  let u = 0;
  for (const letter of LETTERS) {
    const colour = (v: number) => v < BANDS[0] ? letter.bottom : v < BANDS[1] ? WHITE : letter.top;
    const { faces, sides } = slabs(letter.rings);
    for (const { v, tri: [p, q, r] } of faces) {
      const front = (s: P2) => at(u + s[0], 0, top + s[1]), back = (s: P2) => at(u + s[0], -LETTER_DEPTH, top + s[1]);
      b.tri(front(p), front(q), front(r), colour(v));
      b.tri(back(p), back(r), back(q), colour(v));
    }
    for (const { v, a, b: c } of sides) {
      // The underside stands on the pad.
      if (a[1] < 1e-4 && c[1] < 1e-4) continue;
      b.quad(at(u + a[0], -LETTER_DEPTH, top + a[1]), at(u + c[0], -LETTER_DEPTH, top + c[1]), at(u + c[0], 0, top + c[1]), at(u + a[0], 0, top + a[1]), colour(v));
    }
    u += letter.width + GAP;
  }
  return true;
}

/** The row's centre, to decide which board builds it. */
export const LETTERS_AT: P2 = [(WEST[0] + EAST[0]) / 2, (WEST[1] + EAST[1]) / 2];
