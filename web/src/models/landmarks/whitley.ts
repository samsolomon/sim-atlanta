import { surfaces } from '../../materials/library';
import type { P2 } from '../../vignette/geom';
import { placed } from './glass-kit';
import { edges, faceAt, farTower, finishTower, patch, span, towerShell, turned, type Tower } from './tower-kit';

// The Whitley (built 1984 as the Ritz-Carlton Buckhead), 3434 Peachtree Road. A brown precast slab
// with saw-tooth bay windows, turned 26 degrees, over a low podium. Metres east and south of the
// slab's centre. 85 m and 22 floors are the Overture figures (d901cfba); the rest is estimated.
export const WHITLEY_HEIGHT = 85;
const TURN = -26, BASE = 11, NORTH_TOP = 72;
const stone = '#b4937c', dark = '#8e725f', glass = '#3d4348', roof = '#77736f', glow = '#ffd58a';
const wall = () => surfaces.precast({ width: 2.6, height: 3.3 });

// The Overture outline (19 points), shifted to the slab's centre and wound clockwise from above.
const PODIUM: P2[] = ([[-49.1, 9.5], [-40.5, 5.7], [-28.6, 33.4], [-13.5, 38.9], [-3.9, 35], [26.1, 46.7], [36.5, 42.9], [39.7, 33.7],
  [47.8, 29.3], [48.1, 27.8], [17.1, -41.1], [15.9, -41.9], [9.2, -38.7], [8, -41.5], [2.2, -39.1], [1.5, -41.1], [-30.1, -27.1],
  [-28.4, -22.9], [-57.9, -9.6]] as P2[]).map(([x, z]): P2 => [x - 25.5, z - 4]).reverse();

/** A slab from v0 to v1 along its length whose two long faces zig-zag, one tooth every `period` metres. */
function sawtooth(v0: number, v1: number, period: number): { plan: P2[]; teeth: number } {
  const teeth = Math.max(1, Math.round((v1 - v0) / period)), step = (v1 - v0) / teeth;
  const east: P2[] = [], west: P2[] = [];
  for (let i = 0; i < teeth; i++) {
    east.push([7.5, v0 + step * i], [9.6, v0 + step * (i + .5)]);
    west.push([-7.5, v1 - step * i], [-9.6, v1 - step * (i + .5)]);
  }
  return { plan: turned([...east, [7.5, v1], ...west, [-7.5, v0]], TURN), teeth };
}

function bays(t: Tower, face: [P2, P2], top: number, rows: number) {
  const floor = (top - 3 - BASE) / rows;
  for (let row = 0; row < rows; row++) {
    const y = BASE + floor * (row + .3);
    patch(t, face, .08, .92, y, y + floor * .52, .06, glass, t.random() < .15);
  }
}

export function createWhitley(low: boolean) {
  const t = towerShell('lab:whitley', 'The Whitley', turned([[-9.6, -40], [9.6, -40], [9.6, 40], [-9.6, 40]], TURN), 3434);
  const prism = (plan: P2[], lo: number, hi: number, colour = stone, top = roof) =>
    t.paint(wall(), () => t.prism(plan, lo, hi, colour, top));
  prism(PODIUM, -.5, BASE, dark);
  const rows = (top: number) => Math.round((top - 3 - BASE) / (low ? 6.6 : 3.3));
  // The lower north wing and the taller southern bay, both saw-toothed.
  for (const [v0, v1, top] of [[-40, -6, NORTH_TOP], [6, 30, WHITLEY_HEIGHT - 1]]) {
    const { plan, teeth } = sawtooth(v0, v1, low ? 7 : 4.2);
    prism(plan, BASE, top);
    const faces = edges(plan);
    faces.forEach((face, i) => { if (i < teeth * 2 || (i > teeth * 2 && i <= teeth * 4)) bays(t, face, top, rows(top)); });
  }
  // The two plain piers of the tall part, each with one column of small square windows.
  for (const [v0, v1, top] of [[-6, 6, WHITLEY_HEIGHT], [30, 40, WHITLEY_HEIGHT - 2]]) {
    const plan = turned([[-9, v0], [9, v0], [9, v1], [-9, v1]], TURN);
    prism(plan, BASE, top);
    for (const face of [edges(plan)[1], edges(plan)[3]]) {
      const n = rows(top), floor = (top - 4 - BASE) / n;
      for (let row = 0; row < n; row++) {
        const y = BASE + floor * (row + .3);
        patch(t, face, .5 - .9 / span(face), .5 + .9 / span(face), y, y + floor * .5, .08, glass, t.random() < .7);
      }
    }
  }
  prism(turned([[-5, 8], [5, 8], [5, 24], [-5, 24]], TURN), WHITLEY_HEIGHT - 1, WHITLEY_HEIGHT, dark);
  // The curved blue-glass ballroom front at the south-west corner, and the porte-cochère on the drive.
  const steps = low ? 4 : 10;
  const curve = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = (60 + 100 * i / steps) * Math.PI / 180;
    return [-24 + 30 * Math.cos(a), 14 + 30 * Math.sin(a)];
  });
  for (let i = 0; i < steps; i++) {
    const face: [P2, P2] = [curve[i], curve[i + 1]];
    for (const [s0, s1] of low ? [[0, 1]] : [[.04, .48], [.52, .96]]) patch(t, face, s0, s1, .5, 8.5, .4, '#2f4f86', true);
    patch(t, face, 0, 1, 8.5, 9.6, .5, '#cfd4d6');
  }
  t.prism(placed(20, -6, 14, 17, TURN), 5.6, 6.6, '#6b6660', roof);
  // A lit entrance under it.
  const entry = [faceAt(edges(turned([[-9.6, -12], [9.6, -12], [9.6, 8], [-9.6, 8]], TURN))[1], 0, 0, .2),
    faceAt(edges(turned([[-9.6, -12], [9.6, -12], [9.6, 8], [-9.6, 8]], TURN))[1], 1, 0, .2)];
  patch(t, [[entry[0][0], entry[0][2]], [entry[1][0], entry[1][2]]], .1, .9, .3, 5, .2, '#d8c39b', true);
  return finishTower(t, '#ffc978', .8);
}

export const whitleyFar = () => farTower('The Whitley', stone, 36, 76, 80);
