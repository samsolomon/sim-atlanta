// @lab-models
import type { P2 } from '../../vignette/geom';
import { surfaces } from '../../materials';
import {
  balconies, bands, edges, farTower, finishTower, lit, patch, rectangle, span, strips, taper, towerShell,
} from './tower-kit';

// Park Place on Peachtree, 2660 Peachtree Road (1986). Metres east and south of the centre of the
// OpenStreetMap outline (way 406009961), which already carries 40 levels and height 128. 128 m is
// taken as the fin tips; the roof, penthouse and fin head are scaled by eye from the photographs in
// docs/handoffs/lab-towers-resi.md.
export const PARK_PLACE_HEIGHT = 128;
const ROOF = 121.5, BASE = 6, HEAD = 108, FLOOR = 2.95;
const concrete = '#c3bcab', slab = '#d8d4c8', glass = '#5d6c6f', shade = '#9d9788';
// Four wings point diagonally from a square-ish core.
export const PARK_PLACE_PLAN: P2[] = [
  [-30, -16.5], [-16.6, -31], [-7.3, -21.7], [7.5, -22], [15.8, -30], [29.7, -17], [22.1, -8.9], [22.8, 8.8],
  [30, 15.7], [16.3, 31], [7.5, 21.6], [-7.7, 21.7], [-16.9, 30.2], [-30, 15.6], [-22.1, 8], [-21.6, -7.2],
];
/** The four wing ends, the 19 m faces that carry the blank concrete fins. */
const ENDS = [0, 4, 8, 12];
/** The four flat faces between the wings. */
const FACES = [2, 6, 10, 14];

export function createParkPlacePeachtree(low: boolean) {
  const t = towerShell('lab:park-place-peachtree', 'Park Place on Peachtree', PARK_PLACE_PLAN, 2660);
  const { prism } = t;
  prism(PARK_PLACE_PLAN, -.5, ROOF, glass, shade);
  const faces = edges(PARK_PLACE_PLAN);
  // An even count, so each Low pane spans exactly two floors and no balcony edge crosses it.
  const rows = Math.floor((ROOF - BASE) / FLOOR / 2) * 2, top = BASE + rows * FLOOR;
  const step = low ? FLOOR * 4 : FLOOR;
  // White-edged balcony floors wrap the faces and the wing sides.
  faces.forEach((face, i) => {
    if (ENDS.includes(i)) return;
    const main = FACES.includes(i);
    const cols = Math.max(1, Math.round(span(face) / (low ? 7.5 : 3.6)));
    lit(t, face, BASE, top, cols, low ? rows / 2 : rows, .8, glass, low ? .1 : .13);
    strips(t, face, BASE, top, cols, .08, slab, .12);
    if (main) {
      // The middle bay steps out, with its ends cut back.
      balconies(t, face, .22, .78, BASE, ROOF - .5, step, 1.7, slab, low ? 1.1 : .75);
      balconies(t, face, 0, .22, BASE, ROOF - .5, step, .8, slab, low ? 1.1 : .75);
      balconies(t, face, .78, 1, BASE, ROOF - .5, step, .8, slab, low ? 1.1 : .75);
    } else balconies(t, face, 0, 1, BASE, ROOF - .5, step, .9, slab, low ? 1.1 : .75);
  });
  // Wing ends: a broad windowless concrete fin, narrow balconies to each side, and a head that
  // spreads to the full width near the top.
  const wall = low ? undefined : surfaces.stucco();
  for (const i of ENDS) {
    const face = faces[i];
    const [[ax, az], [bx, bz]] = face;
    const length = span(face), nx = (bz - az) / length, nz = -(bx - ax) / length;
    const at = (s: number, out: number): P2 => [ax + (bx - ax) * s + nx * out, az + (bz - az) * s + nz * out];
    const blade = (s0: number, s1: number): P2[] => [at(s0, -.4), at(s1, -.4), at(s1, 1.6), at(s0, 1.6)];
    prism(blade(.2, .8), -.5, HEAD, concrete, concrete, { wall });
    taper(t, blade(.2, .8), blade(0, 1), HEAD, HEAD + 5, concrete);
    prism(blade(0, 1), HEAD + 5, PARK_PLACE_HEIGHT, concrete, shade, { wall });
    for (const [s0, s1] of [[0, .2], [.8, 1]]) {
      lit(t, [at(s0, 0), at(s1, 0)], BASE, BASE + FLOOR * 34, 1, low ? 17 : 34, .8, glass, .12);
      balconies(t, [at(s0, 0), at(s1, 0)], 0, 1, BASE, HEAD, step, .8, slab, low ? 1.1 : .75);
    }
  }
  bands(t, PARK_PLACE_PLAN, ROOF - 1.2, ROOF, 2, 1.2, concrete, .25);
  prism(rectangle(-9, -8, 9, 8), ROOF, 126.5, concrete, shade);
  if (!low) for (const [x, z] of [[-6, -5], [5, 3], [1, -6], [-3, 6]]) prism(rectangle(x - .2, z - .2, x + .2, z + .2), 126.5, 127.8, shade, shade);

  // The glazed lobby and the dark porte-cochère on the east face, towards Peachtree Road, where
  // OpenStreetMap maps the drive.
  const front = faces[6];
  patch(t, front, .1, .9, .3, 4.6, .15, '#8c8470', true);
  prism(rectangle(22, -8, 31, 8), 4.8, 5.6, '#3d4042', '#565a5c');
  for (const z of [-7, 7]) prism(rectangle(29.4, z - .25, 29.9, z + .25), 0, 4.8, '#3d4042', '#3d4042');
  return finishTower(t, '#f3d6a4', .6);
}

export const parkPlacePeachtreeFar = () => farTower('Park Place on Peachtree', concrete, 46, 46, ROOF);
