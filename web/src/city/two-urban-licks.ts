import { surfaces } from '../materials';
import type { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import type { P2 } from '../vignette/geom';
import { landmarkShell } from './landmark-shell';
import { wound } from './skin-kit';

export const twoUrbanLicksId = 'osm:way:211747265';
type Shell = NonNullable<ReturnType<typeof landmarkShell>>;
const iron = '#4e5050', glass = '#556268', cream = '#ddd5c5';
const bays = [5, 12, 19, 26, 33];

/** The dining room, terrace furnishings and removable sign share one tenancy switch. */
function restaurant(shell: Shell, floor: number) {
  const { body, lights } = shell;
  for (const u of bays) {
    for (const offset of [-1.4, 1.4]) {
      // Pendant shades seen through the open bays, backed against the dark interior.
      lights.box(.8, .32, .42, u + offset, floor + 3.2, -.9, '#ecd5a4');
      body.box(.88, .23, .52, u + offset, floor + 3.46, -.9, iron);
    }
    for (const v of [2.0, 5.2]) {
      body.box(1.5, .14, .95, u, floor + .78, v, '#a48469');
      body.box(.35, .75, .35, u, floor + .37, v, iron);
      for (const side of [-1, 1]) {
        body.box(.58, .48, .52, u + side, floor + .24, v, '#a89d8f');
        body.box(.1, .48, .54, u + side * 1.24, floor + .69, v, cream);
      }
    }
  }
  // Trail end of the deck: a rust fire bowl with low timber seats and standing lanterns.
  const bowl = (i: number, radius: number, height: number) => {
    const angle = i * Math.PI / 5;
    return [38 + radius * Math.cos(angle), floor + height, 4.3 + radius * Math.sin(angle)];
  };
  for (let i = 0; i < 10; i++) {
    body.quad(bowl(i, .48, .1), bowl(i, .83, .72), bowl(i + 1, .83, .72), bowl(i + 1, .48, .1), '#86634e');
    body.tri(bowl(i + 1, .83, .72), bowl(i, .83, .72), bowl(0, 0, .32), '#51433c');
  }
  for (const v of [2.5, 6.1]) {
    body.box(1.4, .36, .55, 38, floor + .28, v, '#936f55');
    body.box(1.4, .44, .13, 38, floor + .65, v + Math.sign(v - 4.3) * .27, '#ad886a');
  }
  for (const u of [4, 18, 32]) {
    body.box(.14, .65, .14, u, floor + .32, 6.9, iron);
    lights.box(.32, 1.1, .32, u, floor + 1.17, 6.9, cream);
  }
  body.box(.18, 1.7, 5.6, -.1, floor + 3.2, -9, iron);
  // Backed block letters on the entrance fascia, beside the visitor entrance (-u).
  const rows = ['111011000110111', '010011000110101', '010010101010101', '010010101010101', '010001010100111'];
  rows.forEach((row, i) => [...row].forEach((pixel, j) => {
    if (pixel === '1') lights.box(.05, .26, .25, -.22, floor + 3.72 - i * .26, -10.75 + j * .25, cream);
  }));
}

export function createTwoUrbanLicks(buildings: VBuilding[], site: VBuilding, grid: GroundGrid, tenant = true) {
  if (site.id !== twoUrbanLicksId) return null;
  const shell = landmarkShell(buildings, grid, site.id, 'Two Urban Licks', [2777.26, -1620.76], [.652, .758], [[20, -20]]);
  if (!shell) return null;
  const { body } = shell;
  const floor = Math.max(...site.rings[0].slice(4).map(([x, z]) => grid.sample(x, z)!)) + .32;
  const roof = floor + (site.h ?? 8.1);
  // Model the open roller doors as recesses. The solid lintel storey bridges them.
  const openings: P2[] = bays.flatMap(u => [
    [u - 2.95, 0], [u - 2.95, -2.4], [u + 2.95, -2.4], [u + 2.95, 0],
  ] as P2[]);
  const lower = [...shell.ring.slice(0, 5), ...openings, ...shell.ring.slice(6)];
  const masonry = { wall: surfaces.stucco() };
  shell.prism(wound(lower, 1), shell.base - 1, floor + 3.9, '#c6c4b9', '#999891', masonry);
  shell.prism(wound(shell.ring, 1), floor + 3.9, roof, '#c6c4b9', '#999891', masonry);
  body.box(41, floor - shell.base + 1, 7.5, 21.2, (shell.base - 1 + floor) / 2, 3.6, '#988879');
  for (const u of bays) {
    body.box(5.85, 3.85, .15, u, floor + 1.96, -2.35, '#534b44');
    body.box(5.9, .18, 2.6, u, floor - .09, -1.15, '#988879');
    body.box(6.2, .38, .35, u, floor + 4.08, .14, iron);
    body.box(5.8, 1.35, .15, u, floor + 5.82, .06, glass);
    for (let j = -2; j <= 2; j++) body.box(.1, 1.35, .18, u + j, floor + 5.82, .1, cream);
    body.box(5.8, .1, .2, u, floor + 5.82, .1, cream);
  }
  body.box(.3, 3.4, 1.7, -.08, floor + 1.7, -5.2, cream);
  body.box(.12, 2.6, 1.35, -.25, floor + 1.85, -5.2, glass);
  body.box(2.6, 3.2, .22, 38.4, floor + 1.6, .03, glass);
  body.box(.13, 3.2, .25, 38.4, floor + 1.6, .08, cream);
  body.box(42.1, .29, 3.3, 21.2, roof + .06, 1.5, '#787a77');
  for (const u of [1, 10, 19, 28, 40]) body.box(.18, 1.05, 3, u, roof - .55, 1.25, iron);
  for (const u of [10, 28]) {
    body.box(4.6, 1, 2.6, u, roof + .5, -26, '#aaaba3');
    for (const offset of [-1, 1]) body.box(1.4, .14, 1.4, u + offset, roof + 1.07, -26, '#686d6a');
  }
  shell.facade([0, -13], [0, -40], floor + 2, roof - .9, 1, 5, .72, .6, [glass], 0);
  if (tenant) restaurant(shell, floor);
  return shell.finish('#f0cf9a', .6);
}
