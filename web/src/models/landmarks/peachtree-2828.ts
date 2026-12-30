// @lab-models
import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, chamfered, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, taper,
  towerShell, turned, type Tower,
} from './tower-kit';

// 2828 Peachtree Condominiums (2002). Metres east and south of the centre of the OpenStreetMap
// outline (way 267773182, 33 levels). 127.9 m is the published height, taken as the spire tip; the
// podium, roof and pyramid heights are estimated from the photographs.
export const PEACHTREE_2828_HEIGHT = 128;
const ROOF = 114, PODIUM = 20, FLOOR = 3.1, TURN = 36.5;
const white = '#e4e2dc', shade = '#bbb9b2', glass = '#4f7ea6', recess = '#4a535a', crownGlass = '#5d87ab';
export const PEACHTREE_2828_PODIUM: P2[] = [[14.8, -13.3], [23.6, -6.8], [-5.9, 33.1], [-36, 10.8], [-6.5, -29.1]];
/** Set back from the podium's south-west terrace, about the centre of the upper block. */
const CENTRE: P2 = [-4, .5];
const at = (plan: P2[]): P2[] => turned(plan, TURN).map(([x, z]) => [x + CENTRE[0], z + CENTRE[1]]);
const SHAFT = at(rectangle(-15, -16, 15, 16));

function pyramid(t: Tower, x: number, z: number, half: number, lo: number, drum: number, tip: number) {
  t.prism(at(rectangle(x - half, z - half, x + half, z + half)), lo, drum, white, shade);
  taper(t, at(rectangle(x - half + .2, z - half + .2, x + half - .2, z + half - .2)),
    at(rectangle(x - .12, z - .12, x + .12, z + .12)), drum, tip, crownGlass);
}

export function createPeachtree2828(low: boolean) {
  const t = towerShell('lab:2828-peachtree', '2828 Peachtree Condominiums', PEACHTREE_2828_PODIUM, 2828);
  const { prism } = t;
  // The white parking podium with rows of small openings and a round glass stair bay.
  prism(PEACHTREE_2828_PODIUM, -.5, PODIUM, white, '#c9b99a');
  for (const face of edges(PEACHTREE_2828_PODIUM)) {
    const cols = Math.max(1, Math.round(span(face) / (low ? 9 : 4.5)));
    for (let y = 4.5; y < PODIUM - 3; y += low ? 6 : 3.1) strips(t, face, y, y + 1.3, cols, .3, recess);
    lit(t, face, 4.5, 17.1, cols, low ? 2 : 4, .3, recess, .4);
  }
  bands(t, PEACHTREE_2828_PODIUM, PODIUM - .8, PODIUM, 2, .8, white, .4);
  const stair = chamfered(8, 8, 2.4).map(([x, z]) => {
    const [px, pz] = turned([[x, z]], TURN)[0];
    return [px + 9.5, pz + 12] as P2;
  });
  prism(stair, -.5, PODIUM - 1, '#6b97b8', white);
  for (const face of edges(stair)) lit(t, face, 0, PODIUM - 2, 1, low ? 3 : 6, .7, '#6b97b8', .5);

  prism(SHAFT, PODIUM, ROOF, white, shade);
  const faces = edges(SHAFT);
  const rows = Math.floor((ROOF - PODIUM - 2) / FLOOR), top = PODIUM + rows * FLOOR;
  faces.forEach((face, i) => {
    // A broad blue curtain wall between two white piers that each carry a column of balconies.
    patch(t, face, .18, .82, PODIUM + .4, ROOF - 2, .1, glass);
    // The panes stand just in front of the curtain wall, or it would hide them.
    const middle: [P2, P2] = [[faceAt(face, .18, 0, .09)[0], faceAt(face, .18, 0, .09)[2]], [faceAt(face, .82, 0, .09)[0], faceAt(face, .82, 0, .09)[2]]];
    lit(t, middle, PODIUM, top, low ? 3 : 7, low ? Math.ceil(rows / 2) : rows, .8, glass, low ? .1 : .13);
    for (let y = PODIUM + FLOOR; y < ROOF - 2; y += FLOOR * (low ? 3 : 1)) patch(t, face, .18, .82, y, y + .18, .13, '#8fa9bb');
    if (!low) for (let k = 1; k < 7; k++) patch(t, face, .18 + .64 * k / 7 - .002, .18 + .64 * k / 7 + .002, PODIUM + .4, ROOF - 2, .13, '#8fa9bb');
    for (const [s0, s1] of [[.05, .13], [.87, .95]]) {
      patch(t, face, s0, s1, PODIUM + .4, top, .08, recess);
      balconies(t, face, s0, s1, PODIUM + .2, top, low ? FLOOR * 2 : FLOOR, .5, white, low ? 1.6 : 1.1);
    }
    // The bowed balcony in a white frame under the crown: seen on the east-south-east face, and
    // assumed on the face opposite.
    if (i % 2 === 1) {
      patch(t, face, .39, .61, 103, 111, .2, recess);
      balconies(t, face, .38, .62, 104.5, 108, 3.5, 2.2, white, .8);
      for (const s of [.385, .615]) patch(t, face, s - .025, s + .025, 100, ROOF, .45, white);
    }
  });
  bands(t, SHAFT, ROOF - 2, ROOF + 1.4, 4, 3.4, white, .3);

  // The crown: a little glass pyramid on each corner and a taller stepped one in the middle.
  for (const [x, z] of [[-12.5, -13.5], [12.5, -13.5], [12.5, 13.5], [-12.5, 13.5]]) pyramid(t, x, z, 2.4, ROOF, 117.5, 120.5);
  prism(at(rectangle(-7.5, -8, 7.5, 8)), ROOF, 118, white, shade);
  for (const face of edges(at(rectangle(-7.5, -8, 7.5, 8)))) {
    strips(t, face, 115, 117.2, low ? 3 : 6, .6, crownGlass, .1);
    lit(t, face, 114.5, 117.5, low ? 3 : 6, 1, .6, crownGlass, .5);
  }
  pyramid(t, 0, 0, 5, 118, 120, 126);
  prism(at(rectangle(-.15, -.15, .15, .15)), 125.5, PEACHTREE_2828_HEIGHT, '#8a8e90', '#8a8e90');
  return finishTower(t, '#f6d8a6', .6);
}

export const peachtree2828Far = () => farTower('2828 Peachtree Condominiums', '#8ca0ac', 33, 34, ROOF);
