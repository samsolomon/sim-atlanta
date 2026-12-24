import { Builder } from '../../src/vignette/geom';

// A standard study panel. The stem runs north (-z), and the branch
// departs on the indicated side. All dimensions are local metres.
export interface Turnout {
  track: string;
  x: number;
  z: number;
  hand: -1 | 1;
  railhead: number;
  grade: number;
}

export const gauge = 1.435;
export const run = 20; // 1 in 20, inferred
export const frog = gauge * run;
export const approach = 36;
export const exit = 112;
const scale = Math.hypot(1, 1 / run);
export type Leg = 'stem' | 'north' | '400';

export function trackPort(t: Turnout, leg: Leg) {
  const s = leg === 'stem' ? -approach : exit;
  const slope = leg === '400' ? t.hand / run : 0;
  const norm = Math.hypot(1, slope);
  return {
    id: t.track + '/' + leg, x: t.x + s * slope, z: t.z - s,
    dx: slope / norm, dz: -1 / norm, grade: t.grade / norm,
    railhead: t.railhead + s * t.grade, gauge, finish: 'ballast',
  };
}

// Sweep the union of constant-width strips. Split exactly where edges
// change order, so shared timber, blade tips and the frog have one top
// surface. Offsets are measured in a transverse cut through both tracks.
interface Strip { left: number; right: number; slope: number }
function strip(offset: number, half: number, slope = 0): Strip {
  return { left: offset - half, right: offset + half, slope };
}

export function drawTurnout(body: Builder, t: Turnout, low: boolean, mainOnly = false) {
  const start = body.pos.length;
  const point = (s: number, x: number, depth: number) =>
    [t.x + x, t.railhead + s * t.grade - depth, t.z - s];
  function sweep(a: number, b: number, bands: Strip[], depth: number, colour: string) {
    const cuts = new Set([a, b]);
    for (const u of bands) for (const v of bands) {
      if (u.slope <= v.slope) continue;
      for (const x of [u.left, u.right]) for (const y of [v.left, v.right]) {
        const s = (y - x) / (u.slope - v.slope);
        if (a < s && s < b) cuts.add(s);
      }
    }
    const rows = [...cuts].sort((x, y) => x - y);
    for (let i = 1; i < rows.length; i++) {
      const lo = rows[i - 1], hi = rows[i], mid = (lo + hi) / 2;
      const left = (q: Strip) => q.left + mid * q.slope;
      const right = (q: Strip) => q.right + mid * q.slope;
      bands.sort((u, v) => left(u) - left(v));
      for (let j = 0; j < bands.length; j++) {
        const l = bands[j];
        let r = l;
        while (j + 1 < bands.length && left(bands[j + 1]) <= right(r)) {
          if (right(bands[++j]) > right(r)) r = bands[j];
        }
        const L = (s: number) => point(s, l.left + l.slope * s, depth);
        const R = (s: number) => point(s, r.right + r.slope * s, depth);
        body.quad(L(lo), R(lo), R(hi), L(hi), colour);
      }
    }
  }

  function formation(a: number, b: number, half: number, depth: number, colour: string) {
    const bands = [strip(0, half)];
    if (a >= 0 && !mainOnly) bands.push(strip(0, half, t.hand / run));
    sweep(a, b, bands, depth, colour);
  }
  const bed = low ? '#786d5e' : '#898375';
  formation(-approach, 0, 1.6, .07, bed);
  formation(0, exit, 1.6, .07, bed);
  const ballast = (body.pos.length - start) / 9;
  if (!low) for (let s = -approach; s < exit; s++)
    formation(s + .39, s + .61, 1.28, .03, '#65594f');
  const timber = (body.pos.length - start) / 9 - ballast;

  const stock = [-1, 1].map(side => strip(side * gauge / 2, .045));
  const rails = mainOnly ? stock : [...stock, ...[-1, 1].map(side =>
    strip(side * gauge / 2, .045, t.hand / run))];
  const steel = low ? '#c0b7a9' : '#d4cebf';
  sweep(-approach, 0, stock, 0, steel);
  // From the toe the steel broadens to the full pair of railheads in
  // 1.8 m. A single casting spans the crossing of the inner rails.
  sweep(0, 1.8, rails, 0, mainOnly ? steel : '#a29a87');
  sweep(1.8, frog - 2, rails, 0, steel);
  sweep(frog - 2, frog + 2, rails, 0, mainOnly ? steel : '#a29a87');
  sweep(frog + 2, exit, rails, 0, steel);
  if (!mainOnly) {
    // Check rails inside the outer running rails opposite the frog.
    const guard = t.hand * (gauge / 2 - .19);
    sweep(frog - 2.4, frog + 2.4, [strip(-guard, .035), strip(guard, .035, t.hand / run)], .01, '#665e56');
  }
  return { ballast, timber, steel: (body.pos.length - start) / 9 - ballast - timber };
}

export const branchLength = exit * scale;
