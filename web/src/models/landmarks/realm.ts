// @lab-models
import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned,
} from './tower-kit';

// Realm, 3324 Peachtree Road (2006, The Preston Partnership). Metres east and south of the centre of
// the OpenStreetMap outline (way 268403857). 114 m and 29 floors are CTBUH's figures. The tower's
// place and size on the outline, and the podium height, are estimated from the photographs.
export const REALM_HEIGHT = 114;
const ROOF = 107, PODIUM = 30, FLOOR = 3.2, TURN = 32;
const white = '#e6e4dc', shade = '#bcbab2', glass = '#6fa9bd', slab = '#59636a', hole = '#394249';
export const REALM_PODIUM: P2[] = [
  [-38.9, -66.3], [51.2, -10.2], [49.1, -6.6], [54.3, -3.5], [45.3, 16.9], [34.1, 34.1], [32.7, 33.2], [27.3, 42],
  [26.2, 41.3], [24.4, 44.1], [14.3, 37.7], [16.2, 35], [15.3, 34.4], [25.7, 17], [-41.8, -25.2], [-53.4, -6.8],
  [-70.4, -17.5],
];
/** The slab's centre on the outline; its front (local +z) faces south-south-west. */
const CENTRE: P2 = [1, -14];
const HALF = 25, DEEP = 11;
const at = (plan: P2[]): P2[] => turned(plan, TURN).map(([x, z]) => [x + CENTRE[0], z + CENTRE[1]]);
// A flat back and ends, and a gently bowed glass front.
const SHAFT = at([
  [-HALF, -DEEP], [HALF, -DEEP], [HALF, DEEP - 1], [14, DEEP + 1.4], [5, DEEP + 2.6], [-5, DEEP + 2.6], [-14, DEEP + 1.4], [-HALF, DEEP - 1],
]);
const BOW = [2, 3, 4, 5, 6];

export function createRealm(low: boolean) {
  const t = towerShell('lab:realm', 'Realm', REALM_PODIUM, 3324);
  const { prism } = t;
  // Parking podium: white wall punched with square openings, lit dimly all night.
  prism(REALM_PODIUM, -.5, PODIUM, white, '#a9a69c');
  for (const face of edges(REALM_PODIUM)) {
    if (span(face) < 5) continue;
    const cols = Math.max(1, Math.round(span(face) / (low ? 9 : 4.2)));
    const floors = low ? 4 : 8, lo = 5, hi = PODIUM - 2;
    for (let row = 0; row < floors; row++) {
      const y = lo + (hi - lo) * row / floors;
      strips(t, face, y + .9, y + (low ? 4 : 2.4), cols, low ? .4 : .46, hole);
    }
    lit(t, face, lo, hi, cols, floors, .42, hole, .3);
    strips(t, face, .4, 4, cols, .7, '#5c7884');
  }
  bands(t, REALM_PODIUM, PODIUM - 1.2, PODIUM, 2, 1.2, white, .35);
  // The curved glass atrium in front, with its mullion fins and entry canopy.
  // It bows a few metres past the outline's long face, as the glass front does in the photographs.
  const atrium = at([[-17, DEEP + 1], [17, DEEP + 1], [17, 15], [8, 17.6], [0, 18.4], [-8, 17.6], [-17, 15]]);
  prism(atrium, -.5, 21, '#7fb4c4', '#8d989a');
  edges(atrium).forEach((face, i) => {
    if (i === 0) return;
    const cols = Math.max(2, Math.round(span(face) / (low ? 9 : 2.2)));
    strips(t, face, .3, 21, cols, .05, white, .1);
    lit(t, face, 0, 21, cols, low ? 3 : 6, .86, '#7fb4c4', .35);
  });
  bands(t, atrium, 6.5, 21, 7.2, .35, white, .14);
  prism(at(rectangle(-6, 17, 6, 22)), 6, 6.5, '#9fb4bc', '#9fb4bc');

  prism(SHAFT, PODIUM, ROOF, glass, shade);
  const faces = edges(SHAFT);
  const rows = Math.floor((ROOF - PODIUM - 1) / FLOOR), top = PODIUM + rows * FLOOR;
  const step = low ? FLOOR * 3 : FLOOR;
  faces.forEach((face, i) => {
    const cols = Math.max(1, Math.round(span(face) / (low ? 7 : 3.2)));
    lit(t, face, PODIUM, top, cols, low ? Math.ceil(rows / 2) : rows, .84, glass, low ? .1 : .12);
    strips(t, face, PODIUM, ROOF, cols, .05, '#c4d8de', .09);
    for (let y = PODIUM + FLOOR; y < top; y += step) patch(t, face, 0, 1, y, y + .2, .1, '#c4d8de');
    // Balcony stacks on the back and the outer front bays.
    if (i === 0) for (const s of [.1, .32, .56, .78]) balconies(t, face, s, s + .12, PODIUM + .2, top, step, 1.4, slab, low ? 1 : .7);
    if (BOW.includes(i) && i !== 4) balconies(t, face, .18, .82, PODIUM + .2, top, step, 1.2, slab, low ? 1 : .7);
  });
  // White end pylons with one narrow glass stripe, standing proud of the glass.
  for (const side of [-1, 1]) {
    const pylon = at(rectangle(side * HALF - 2.4, -DEEP - 1.2, side * HALF + 2.4, DEEP + .6));
    prism(pylon, -.5, REALM_HEIGHT - 4, white, shade);
    for (const face of edges(pylon)) {
      patch(t, face, .42, .56, PODIUM, REALM_HEIGHT - 8, .05, glass);
      lit(t, [[faceAt(face, .42, 0)[0], faceAt(face, .42, 0)[2]], [faceAt(face, .56, 0)[0], faceAt(face, .56, 0)[2]]],
        PODIUM, top, 1, low ? Math.ceil(rows / 2) : rows, .8, glass, .2);
    }
  }
  bands(t, SHAFT, ROOF - 1.4, ROOF, 2, 1.4, white, .3);
  prism(at(rectangle(-12, -8, 12, 6)), ROOF, REALM_HEIGHT - 2, white, shade);
  prism(at(rectangle(-12, -8, -8, 6)), REALM_HEIGHT - 2, REALM_HEIGHT, white, shade);
  if (!low) prism(at(rectangle(9, -1, 9.3, -.7)), REALM_HEIGHT - 2, REALM_HEIGHT - .2, slab, slab);
  return finishTower(t, '#f7dca8', .65);
}

export const realmFar = () => farTower('Realm', '#a9b9bd', 50, 30, ROOF);
