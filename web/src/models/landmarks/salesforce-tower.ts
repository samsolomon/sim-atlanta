// @lab-models
import { ShapeUtils, Vector2 } from 'three';
import { surfaces } from '../../materials/library';
import type { P2 } from '../../vignette/geom';
import { farBlock } from './glass-kit';
import { edges, faceAt, finishTower, patch, span, towerShell, underSlope, type Tower } from './tower-kit';

// Salesforce Tower Atlanta (built 1986 as Atlanta Plaza), 950 East Paces Ferry Road. A dark banded
// glass wedge whose side walls slope straight down to the south point, with the glass south end
// stepping down behind them. Metres east and south of the centre of the Overture footprint
// (37815827), so it needs no turn. The 126 m roof and 4 m steps are from the 2018 USGS 3DEP survey
// (read on lab-towers-office); 130 m, the top of the plant, is OpenStreetMap's height. The terraces
// show in the leasing site's drone photos. No company sign is drawn.
export const SALESFORCE_TOWER_HEIGHT = 130;
const ROOF = 126, TIP = 105, CAP = 1.2;
/** Where the roof starts to fall, in metres along the long side (south-south-east is positive). */
const SPRING = 8, END = 35;
/** The five steps below the main roof: where each ends along the long side, and its eave height. */
const STEPS = [[13.4, 122], [18.8, 118], [24.2, 114], [29.6, 110], [END, 106]];
const stone = '#5c595a', band = '#6d8199', silver = '#93acc4', frame = '#dfe5e8', roof = '#b9bdbe', slope = '#3f566e';

// The Overture outline, wound clockwise seen from above.
const PLAN: P2[] = ([[-9, -42.8], [-42.4, -22.5], [-1.4, 41.7], [9.2, 35.7], [18, 1.5], [15, -3.2], [10.5, -10.4]] as P2[]).reverse();
/** Distance along the long side, which bears 147 degrees. */
const along = ([x, z]: P2) => x * .539 + z * .842;
/** The straight top of the dark walls: flat to the spring line, then one slope to the south point. */
const topAt = (p: P2) => along(p) <= SPRING ? ROOF : ROOF - Math.min(1, (along(p) - SPRING) / (END - SPRING)) * (ROOF - TIP);
/** The step a point of the south end stands in: its two ends along the long side and its eave. */
function stepAt(u: number) {
  const i = Math.max(0, STEPS.findIndex(([to]) => u <= to + .01));
  return { from: i ? STEPS[i - 1][0] : SPRING, to: STEPS[i][0], eave: STEPS[i][1] };
}

/** The point of edge a-b at `u` along the long side. */
function cut(a: P2, b: P2, u: number): P2 {
  const s = (u - along(a)) / (along(b) - along(a));
  return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
}
/** Edge a-b split wherever it crosses one of `lines`, so each piece has a straight top. */
function split(a: P2, b: P2, lines: number[]): [P2, P2][] {
  const ua = along(a), ub = along(b);
  const points = lines.filter(u => (ua - u) * (ub - u) < -.01).sort((p, q) => ub > ua ? p - q : q - p).map(u => cut(a, b, u));
  return [a, ...points].map((p, i, all) => [p, all[i + 1] ?? b]);
}
/** The part of a plan with `along` between lo and hi. */
function slice(lo: number, hi: number): P2[] {
  const keep = (plan: P2[], u: number, sign: number) => plan.flatMap((a, i) => {
    const b = plan[(i + 1) % plan.length], inA = sign * (along(a) - u) >= 0, inB = sign * (along(b) - u) >= 0;
    return [...inA ? [a] : [], ...inA !== inB ? [cut(a, b, u)] : []];
  });
  return keep(keep(PLAN, lo, 1), hi, -1);
}
function cap(t: Tower, plan: P2[], height: (p: P2) => number, color: string) {
  const at = (i: number) => [plan[i][0], height(plan[i]), plan[i][1]];
  for (const [a, b, c] of ShapeUtils.triangulateShape(plan.map(([x, z]) => new Vector2(x, z)), [])) t.body.tri(at(a), at(c), at(b), color);
}

export function createSalesforceTower(low: boolean) {
  const t = towerShell('lab:salesforce-tower', 'Salesforce Tower', PLAN, 950);
  const floor = 3.7, step = low ? floor * 2 : floor;
  // The end that faces south-east is the brighter curtain wall; the rest is banded dark glass.
  const faces = edges(PLAN).flatMap(([a, b]) => {
    const bright = b[0] + a[0] > -8 && a[1] + b[1] > -6;
    return split(a, b, bright ? [SPRING, ...STEPS.map(([to]) => to)] : [SPRING]).map(face => ({ face, bright }));
  });
  for (const { face, bright } of faces) {
    const [a, b] = face, mid = (along(a) + along(b)) / 2;
    // Under a terrace the wall follows that step's sloped cap; elsewhere it follows the straight top.
    const { from, to, eave } = stepAt(mid);
    const top = (p: P2) => bright && mid > SPRING ? eave + CAP * (to - along(p)) / (to - from) : topAt(p);
    const top0 = top(a), top1 = top(b);
    const colour = bright ? silver : stone;
    t.paint(surfaces.curtainGlass({ mullion: bright ? 1.6 : 2.4, floor }), () =>
      t.body.quad(faceAt(face, 0, -.5), faceAt(face, 0, top0), faceAt(face, 1, top1), faceAt(face, 1, -.5), colour));
    if (!bright) underSlope(t, face, 0, top0, top1,
      { ys: Array.from({ length: Math.floor((ROOF - 22) / step) }, (_, i) => 20 + i * step), thick: low ? 2.6 : 1.55, color: band, out: .08 },
      { spans: [], color: band, out: 0 });
    // The pale frame along the roof line, the sharp edge of the sloped crown.
    t.body.quad(faceAt(face, 0, top0 - .8, .15), faceAt(face, 0, top0 + .2, .15), faceAt(face, 1, top1 + .2, .15), faceAt(face, 1, top1 - .8, .15), frame);
    // Lit office floors: short runs of panes, and a row of lamps under the crown.
    const cols = Math.max(1, Math.round(span(face) / (low ? 7 : 3.5)));
    for (let y = 22; y < Math.min(top0, top1) - 6; y += step) {
      if (t.random() > (low ? .25 : .33)) continue;
      const start = Math.floor(t.random() * cols), run = 1 + Math.floor(t.random() * 3);
      for (let i = start; i < Math.min(cols, start + run); i++) patch(t, face, (i + .15) / cols, (i + .85) / cols, y + .3, y + 1.4, .12, colour, true);
    }
    if (bright) for (let i = 0; i < cols; i += 1) patch(t, face, (i + .4) / cols, (i + .6) / cols, Math.min(top0, top1) - 4, Math.min(top0, top1) - 3.3, .14, silver, true);
  }
  cap(t, slice(-99, SPRING), () => ROOF, roof);
  // The terraces: a sloped dark glass cap on each step, and the glass riser behind it.
  let above = ROOF;
  for (const [to, eave] of STEPS) {
    const { from } = stepAt(to), plan = slice(from, to);
    cap(t, plan, p => eave + CAP * (to - along(p)) / (to - from), slope);
    const [a, b] = plan.filter(p => Math.abs(along(p) - from) < .01).sort((p, q) => p[0] - q[0]);
    t.body.quad([a[0], eave + CAP, a[1]], [a[0], above, a[1]], [b[0], above, b[1]], [b[0], eave + CAP, b[1]], silver);
    above = eave;
  }
  t.prism([[-18, -28], [2, -30], [6, -12], [-12, -10]], ROOF - .1, SALESFORCE_TOWER_HEIGHT, '#cfd2d2', roof);
  // The white entrance wall at the foot of the south end.
  const entry = edges(PLAN).find(([a, b]) => a[1] + b[1] > 60)!;
  patch(t, entry, 0, 1, -.3, 9, .5, '#e8e6e0');
  patch(t, entry, .15, .85, .2, 6, .6, '#8b98a3', true);
  return finishTower(t, '#e9e6d8', .72);
}

export const salesforceTowerFar = () => farBlock('Salesforce Tower', '#545861', 34, 72, 120, -33, -10, -3);
