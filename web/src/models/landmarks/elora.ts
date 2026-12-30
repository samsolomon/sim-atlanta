// @lab-models
import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned,
} from './tower-kit';

// Elora at Buckhead (2019, formerly Icon Buckhead). Metres east and south of the centre of the
// OpenStreetMap outline (way 887984158), which carries no height. 128 m to the tip and 35 floors are
// CTBUH's figures (skyscrapercenter.com/building/icon-buckhead/30370); the white blade is that tip.
// The slab's plan, the roof and the podium height are estimated from the outline and the photographs.
export const ELORA_HEIGHT = 128;
const ROOF = 116, PODIUM = 14, FLOOR = 3.15, TURN = -30;
const white = '#fcfbf7', shade = '#dcddd8', glass = '#b4cfdc', dark = '#41545f';
export const ELORA_PODIUM: P2[] = [
  [-34.7, 2.3], [-1, -17.1], [25.4, -31], [34.7, -11.5], [12.9, -.1], [16.5, 6.1], [-4.5, 31.5], [-19.1, 17.4],
];
/** The slab, long side facing south-south-east (local +z), before its turn. */
const HALF = 22, DEEP = 9.5;
/** Turns a slab plan and sets it far enough into the outline that its east end does not overhang. */
const SHIFT: P2 = [-2.5, -3.5];
const place = (plan: P2[]): P2[] => turned(plan, TURN).map(([x, z]) => [x + SHIFT[0], z + SHIFT[1]]);
const SHAFT = place(rectangle(-HALF, -DEEP, HALF, DEEP));

export function createElora(low: boolean) {
  const t = towerShell('lab:elora', 'Elora at Buckhead', ELORA_PODIUM, 2019);
  const { prism, body } = t;
  prism(ELORA_PODIUM, -.5, PODIUM, shade, '#8f918c');
  for (const face of edges(ELORA_PODIUM)) {
    const cols = Math.max(1, Math.round(span(face) / (low ? 12 : 4.5)));
    strips(t, face, .4, PODIUM - 2, cols, .46, '#6c8594');
    lit(t, face, .4, PODIUM - 2, cols, low ? 1 : 3, .46, '#6c8594', .45);
  }
  bands(t, ELORA_PODIUM, PODIUM - 1.6, PODIUM, 3, 1.6, white, .35);

  prism(SHAFT, PODIUM, ROOF, white, shade);
  const faces = edges(SHAFT); // north, east, south, west before the turn
  const rows = Math.floor((ROOF - PODIUM - 1) / FLOOR), top = PODIUM + rows * FLOOR;
  const step = low ? FLOOR * 3 : FLOOR;
  // Long faces: glass bays with stacked white balconies and glass rails.
  for (const i of [0, 2]) {
    const face = faces[i];
    const bays: [number, number][] = [[.07, .24], [.34, .51], [.61, .78]];
    for (const [s0, s1] of bays) {
      patch(t, face, s0, s1, PODIUM + .5, top, .06, glass);
      lit(t, [[faceAt(face, s0, 0)[0], faceAt(face, s0, 0)[2]], [faceAt(face, s1, 0)[0], faceAt(face, s1, 0)[2]]],
        PODIUM, top, low ? 1 : 3, low ? Math.ceil(rows / 2) : rows, .84, glass, low ? .2 : .24);
      balconies(t, face, s0 - .02, s0 + (s1 - s0) * .86, PODIUM + .2, top, step, 1.5, white, low ? 1.8 : 1.35);
    }
    strips(t, face, PODIUM + .5, top, 1, .09, glass, .08);
    patch(t, face, .87, .93, PODIUM + .5, top, .09, glass);
  }
  // The narrow ends are white wall with two slot windows and one broad glass column.
  for (const i of [1, 3]) {
    const face = faces[i];
    for (const [s0, s1, cols] of [[.17, .22, 1], [.4, .45, 1], [.72, .87, 2]] as const) {
      patch(t, face, s0, s1, PODIUM + .5, top, .08, glass);
      lit(t, [[faceAt(face, s0, 0)[0], faceAt(face, s0, 0)[2]], [faceAt(face, s1, 0)[0], faceAt(face, s1, 0)[2]]],
        PODIUM, top, low ? 1 : cols, low ? Math.ceil(rows / 2) : rows, .8, glass, .14);
    }
    if (!low) for (let y = PODIUM + FLOOR; y < top; y += FLOOR) patch(t, face, .72, .87, y, y + .25, .14, white);
  }
  // Glass parapet round the roof terrace.
  bands(t, SHAFT, ROOF, ROOF + 1.6, 3, 1.6, '#a9c4ce', .15);
  // The white blade at the east end rises past the roof with a triangular opening; a lower one
  // stands at the west end.
  const blade = (x: number, top: number) => {
    const at = (z: number, y: number, dx = 0) => {
      const [[px, pz]] = place([[x + dx, z]]);
      return [px, y, pz];
    };
    const solid = (a: number[], b: number[], c: number[], d: number[]) => {
      body.quad(a, b, c, d, white);
      body.quad(d, c, b, a, white);
    };
    const s = Math.sign(x);
    for (const dx of [0, s * .9]) {
      // Post on the south edge, rising to the point, and the sloping head back to the north.
      solid(at(DEEP, ROOF - 1, dx), at(DEEP, top, dx), at(DEEP - 3, top - .6, dx), at(DEEP - 3, ROOF - 1, dx));
      solid(at(DEEP - 3, top - 3.2, dx), at(DEEP - 3, top - .6, dx), at(-DEEP, ROOF + 3.6, dx), at(-DEEP, ROOF + 1.2, dx));
      solid(at(-DEEP + 2.2, ROOF - 1, dx), at(-DEEP + 2.2, ROOF + 2, dx), at(-DEEP, ROOF + 2, dx), at(-DEEP, ROOF - 1, dx));
    }
  };
  blade(HALF + .1, ELORA_HEIGHT);
  blade(-HALF - .1, ROOF + 7);
  prism(place(rectangle(-10, -6, 8, 5)), ROOF, ROOF + 4, white, shade);
  return finishTower(t, '#f4ddb0', .6);
}

export const eloraFar = () => farTower('Elora at Buckhead', shade, 44, 34, ROOF);
