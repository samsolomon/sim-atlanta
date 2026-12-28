import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, chamfered, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned, type Tower,
} from './tower-kit';

// The Paramount at Buckhead, 3445 Stratford Road (2004). Metres east and south of the centre of the
// OpenStreetMap outline (way 536708608), turned about 27 degrees west of north. 146 m is the
// published 478 ft; OpenStreetMap gives 144 m and 40 floors.
export const PARAMOUNT_HEIGHT = 146;
const TURN = -27;
const stone = '#d8c7a8', trim = '#e8ddc6', glass = '#506b7d', roof = '#8d8578';
const SHAFT = turned(rectangle(-12.5, -23, 12.5, 23), TURN);
const BAY = turned(rectangle(-15, -9, 15, 9), TURN);
const BASE = turned(rectangle(-16, -27, 16, 27), TURN);

/** Punched windows: window columns cut into floors by stone bands. */
function punched(t: Tower, low: boolean, plan: P2[], lo: number, hi: number, occupancy: number) {
  const floors = Math.round((hi - lo) / 3.5);
  for (const face of edges(plan)) {
    const cols = Math.max(1, Math.round(span(face) / (low ? 6 : 3.6)));
    strips(t, face, lo + .7, hi - .7, cols, .5, glass);
    lit(t, face, lo, hi, cols, low ? Math.round(floors / 2) : floors, .48, glass, occupancy);
  }
  bands(t, plan, lo + 3.5, hi - 1.5, (hi - lo) / floors * (low ? 3 : 1), low ? 1.3 : 1, stone);
  bands(t, plan, hi - 1, hi, 2, 1, trim, .28);
}

export function createParamount(low: boolean) {
  const t = towerShell('lab:paramount', 'The Paramount at Buckhead', BASE, 3445);
  const { prism, body } = t;
  prism(BASE, -.5, 11, trim, roof);
  for (const face of edges(BASE)) {
    const cols = Math.max(2, Math.round(span(face) / (low ? 8 : 4.5)));
    strips(t, face, 1, 9.6, cols, .5, glass);
    lit(t, face, 1, 9.6, cols, 2, .48, glass, .45);
  }
  bands(t, BASE, 10, 11, 2, 1, stone, .3);

  prism(SHAFT, 11, 124, stone, roof);
  punched(t, low, SHAFT, 11, 124, .16);
  // Centre bays stand proud of both long faces and climb past the shoulders.
  prism(BAY, 11, 131, trim, roof);
  punched(t, low, BAY, 11, 131, .2);

  // The top steps in twice to a small gabled penthouse.
  const upper = turned(rectangle(-11, -17, 11, 17), TURN);
  prism(upper, 124, 131, stone, roof);
  punched(t, low, upper, 124, 131, .3);
  const crown = turned(chamfered(20, 22, 3), TURN);
  prism(crown, 131, 139, stone, roof);
  punched(t, low, crown, 131, 139, .3);
  const lantern = turned(rectangle(-6, -8, 6, 8), TURN);
  prism(lantern, 139, 143, trim, roof);
  const [a, b, c, d] = lantern;
  const ridge = (p: P2, q: P2) => [(p[0] + q[0]) / 2, PARAMOUNT_HEIGHT, (p[1] + q[1]) / 2];
  const n = ridge(a, b), s = ridge(c, d);
  body.quad([a[0], 143, a[1]], [d[0], 143, d[1]], s, n, roof);
  body.quad([c[0], 143, c[1]], [b[0], 143, b[1]], n, s, roof);
  body.tri([b[0], 143, b[1]], [a[0], 143, a[1]], n, trim);
  body.tri([d[0], 143, d[1]], [c[0], 143, c[1]], s, trim);

  // Curved balconies stack up the middle of the entrance face: the tower's signature.
  const face: [P2, P2] = [BAY[3], BAY[0]];
  const bow = [0, .8, 1.3, 1.5, 1.3, .8, 0];
  const pieces = low ? [1, 3, 5, 6] : [1, 2, 3, 4, 5, 6];
  for (let y = 14.5; y < 120; y += low ? 10.5 : 3.5) {
    let previous = 0;
    for (const i of pieces) {
      const u = (k: number) => .2 + .6 * k / 6;
      const p = faceAt(face, u(previous), y, bow[previous] + .15), q = faceAt(face, u(i), y, bow[i] + .15);
      body.quad(p, [p[0], y + .6, p[2]], [q[0], y + .6, q[2]], q, trim);
      body.quad(faceAt(face, u(previous), y + .6, 0), faceAt(face, u(i), y + .6, 0), [q[0], y + .6, q[2]], [p[0], y + .6, p[2]], '#b9ad96');
      previous = i;
    }
  }
  // Plain balcony slabs on the two end faces.
  for (const end of [edges(SHAFT)[0], edges(SHAFT)[2]]) balconies(t, end, .34, .66, 14.5, 120, low ? 14 : 3.5, 1, trim);
  // The canopy and lit doors belong on the podium's wall, which stands proud of the bay.
  const front = edges(BASE)[3];
  balconies(t, front, .33, .67, 8, 9, 2, 2.6, trim);
  patch(t, front, .45, .55, .2, 7.4, .2, '#8c7a5c', true);
  return finishTower(t, '#f6dbae', .6);
}

export const paramountFar = () => farTower('The Paramount at Buckhead', stone, 27, 44, 131);
