import { ShapeUtils, Vector2 } from 'three';
import { surfaces } from '../../materials/library';
import type { P2 } from '../../vignette/geom';
import { edges, faceAt, farTower, finishTower, patch, span, towerShell, underSlope, type Tower } from './tower-kit';

// Salesforce Tower Atlanta (built 1986 as Atlanta Plaza), 950 East Paces Ferry Road. A dark banded
// glass wedge whose flat roof slopes down to its south point. Metres east and south of the centre of
// the Overture footprint (37815827), so it needs no turn. 130 m is OpenStreetMap's height. No company
// sign is drawn.
export const SALESFORCE_TOWER_HEIGHT = 130;
const TIP = 107, SPRING = 0;
const stone = '#5c595a', band = '#6d8199', silver = '#93acc4', frame = '#dfe5e8', roof = '#b9bdbe', glow = '#cfd9e2';

// The Overture outline, wound clockwise seen from above.
const PLAN: P2[] = ([[-9, -42.8], [-42.4, -22.5], [-1.4, 41.7], [9.2, 35.7], [18, 1.5], [15, -3.2], [10.5, -10.4]] as P2[]).reverse();
/** Flat north of `SPRING`, then one plane down to the south point. */
const topAt = (z: number) => z <= SPRING ? SALESFORCE_TOWER_HEIGHT : SALESFORCE_TOWER_HEIGHT - (z - SPRING) / (41.7 - SPRING) * (SALESFORCE_TOWER_HEIGHT - TIP);

/** The plan's edges, cut where the roof starts to fall, so each piece has a straight top. */
function walls(): [P2, P2][] {
  return edges(PLAN).flatMap(([a, b]): [P2, P2][] => {
    if ((a[1] - SPRING) * (b[1] - SPRING) >= 0) return [[a, b]];
    const s = (SPRING - a[1]) / (b[1] - a[1]), m: P2 = [a[0] + (b[0] - a[0]) * s, SPRING];
    return [[a, m], [m, b]];
  });
}
/** The part of the outline on one side of the spring line. */
function half(south: boolean): P2[] {
  return walls().map(([a]) => a).filter(([, z]) => south ? z >= SPRING : z <= SPRING);
}
function cap(t: Tower, plan: P2[], color: string) {
  const at = (i: number) => [plan[i][0], topAt(plan[i][1]), plan[i][1]];
  for (const [a, b, c] of ShapeUtils.triangulateShape(plan.map(([x, z]) => new Vector2(x, z)), [])) t.body.tri(at(a), at(c), at(b), color);
}

export function createSalesforceTower(low: boolean) {
  const t = towerShell('lab:salesforce-tower', 'Salesforce Tower', PLAN, 950);
  const faces = walls();
  const floor = 3.7, step = low ? floor * 2 : floor;
  for (const face of faces) {
    const [a, b] = face, top0 = topAt(a[1]), top1 = topAt(b[1]);
    // The end that faces south-east is the brighter curtain wall; the rest is banded dark glass.
    const bright = b[0] + a[0] > -8 && a[1] + b[1] > -6;
    const colour = bright ? silver : stone;
    t.paint(surfaces.curtainGlass({ mullion: bright ? 1.6 : 2.4, floor }), () =>
      t.body.quad(faceAt(face, 0, -.5), faceAt(face, 0, top0), faceAt(face, 1, top1), faceAt(face, 1, -.5), colour));
    if (!bright) underSlope(t, face, 0, top0, top1,
      { ys: Array.from({ length: Math.floor((SALESFORCE_TOWER_HEIGHT - 22) / step) }, (_, i) => 20 + i * step), thick: low ? 2.6 : 1.55, color: band, out: .08 },
      { spans: [], color: band, out: 0 });
    // The pale frame along the roof line, the sharp edge of the sloped crown.
    t.body.quad(faceAt(face, 0, top0 - .8, .15), faceAt(face, 0, top0 + .2, .15), faceAt(face, 1, top1 + .2, .15), faceAt(face, 1, top1 - .8, .15), frame);
    // Lit office floors: short runs of panes, and a row of lamps under the crown.
    const cols = Math.max(1, Math.round(span(face) / (low ? 7 : 3.5)));
    for (let y = 22; y < Math.min(top0, top1) - 6; y += step) {
      if (t.random() > (low ? .25 : .33)) continue;
      const start = Math.floor(t.random() * cols), run = 1 + Math.floor(t.random() * 3);
      for (let i = start; i < Math.min(cols, start + run); i++) patch(t, face, (i + .15) / cols, (i + .85) / cols, y + .3, y + 1.4, .12, glow, true);
    }
    if (bright) for (let i = 0; i < cols; i += 1) patch(t, face, (i + .4) / cols, (i + .6) / cols, Math.min(top0, top1) - 4, Math.min(top0, top1) - 3.3, .14, '#f4e3bb', true);
  }
  cap(t, half(false), roof);
  cap(t, half(true), '#7f97ad');
  // Strips of skylight stepping down the sloped roof, and the plant on the flat one.
  if (!low) for (let z = 5; z < 30; z += 6) {
    // Each strip stops 2.5 m inside the west and east edges of the sloped roof.
    const west = -42.4 + 41 * (z + 22.5) / 64.2 + 4, east = 18 - 8.8 * (z - 1.5) / 34.2 - 2.5;
    const at = (x: number, pz: number) => [x, topAt(pz) + .25, pz];
    t.body.quad(at(west, z), at(west + 1.6, z + 2.6), at(east, z + 2.6), at(east, z), '#b9d4ea');
  }
  t.prism([[-18, -28], [2, -30], [6, -12], [-12, -10]], SALESFORCE_TOWER_HEIGHT - .1, SALESFORCE_TOWER_HEIGHT + 3, '#cfd2d2', roof);
  // The white entrance wall at the foot of the south end.
  const entry = faces.find(([a, b]) => a[1] + b[1] > 60) ?? faces[0];
  patch(t, entry, 0, 1, -.3, 9, .5, '#e8e6e0');
  patch(t, entry, .15, .85, .2, 6, .6, '#e9d9b4', true);
  return finishTower(t, '#e9e6d8', .72);
}

export const salesforceTowerFar = () => farTower('Salesforce Tower', '#545861', 40, 66, 124);
