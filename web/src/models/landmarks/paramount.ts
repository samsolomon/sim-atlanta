import type { P2 } from '../../vignette/geom';
import {
  balconies, bands, edges, faceAt, farTower, finishTower, lit, patch, rectangle, span, strips, towerShell, turned, type Tower,
} from './tower-kit';

// The Paramount at Buckhead, 3445 Stratford Road (2004). Metres east and south of the centre of the
// OpenStreetMap outline (way 536708608), turned about 27 degrees west of north. 146 m is the
// published 478 ft; OpenStreetMap gives 144 m and 40 floors.
export const PARAMOUNT_HEIGHT = 146;
const TURN = -27;
const stone = '#d8c7a8', trim = '#e8ddc6', glass = '#506b7d', rail = '#8a8175', recess = '#7a7a74', roof = '#8d8578';
const ROOF = 134;
const SHAFT = turned(rectangle(-12.5, -23, 12.5, 23), TURN);
const BASE = turned(rectangle(-16, -27, 16, 27), TURN);

/** Part of a face, between two fractions of its length. */
const part = (face: [P2, P2], s0: number, s1: number): [P2, P2] =>
  [s0, s1].map(s => { const [x, , z] = faceAt(face, s, 0); return [x, z]; }) as [P2, P2];

/**
 * Window bays with a stone floor line under every row: one row a floor on High, one for two floors on
 * Low. The lines sit on the row boundaries, so none cuts a lit bay in two.
 */
function windows(t: Tower, low: boolean, face: [P2, P2], lo: number, hi: number, cols: number, fill: number, occupancy: number) {
  const floors = Math.round((hi - lo) / 3.5), rows = Math.max(1, low ? Math.round(floors / 2) : floors);
  const step = (hi - lo) / rows;
  strips(t, face, lo, hi, cols, fill, glass);
  lit(t, face, lo, hi, cols, rows, fill - .02, glass, occupancy);
  for (let row = 0; row < rows; row++) patch(t, face, 0, 1, lo + step * row, lo + step * row + (low ? 1.3 : .9), .12, stone);
}

/**
 * A full-height stack of rounded balconies. `bow` runs along the wall from one side to the other
 * (local plan metres); `hub` is the point on the building that the slab tops fan from.
 */
function stack(t: Tower, low: boolean, bow: P2[], hub: P2) {
  const line = turned(low ? bow.filter((_, i) => i % 2 === 0) : bow, TURN);
  const [centre] = turned([hub], TURN);
  const step = low ? 7 : 3.5;
  for (let y = 14.5; y < ROOF - 6; y += step) {
    for (let i = 0; i < line.length - 1; i++) {
      const face: [P2, P2] = [line[i], line[i + 1]];
      patch(t, face, 0, 1, y, y + (low ? 1.6 : 1.1), 0, trim);
      const top = y + (low ? 1.6 : 1.1);
      t.body.tri([centre[0], top, centre[1]], [line[i + 1][0], top, line[i + 1][1]], [line[i][0], top, line[i][1]], trim);
      if (!low) patch(t, face, 0, 1, y + 1.55, y + 1.75, 0, rail);
    }
  }
}

export function createParamount(low: boolean) {
  const t = towerShell('lab:paramount', 'The Paramount at Buckhead', BASE, 3445);
  const { prism } = t;
  prism(BASE, -.5, 11, trim, roof);
  for (const face of edges(BASE)) {
    const cols = Math.max(2, Math.round(span(face) / (low ? 8 : 4.5)));
    strips(t, face, 1, 9.6, cols, .5, glass);
    lit(t, face, 1, 9.6, cols, 2, .48, glass, .45);
  }
  bands(t, BASE, 10, 11, 2, 1, stone, .3);

  prism(SHAFT, 11, ROOF, stone, roof);
  const [north, east, south, west] = edges(SHAFT);
  // The long faces: window bays between stone piers that run the full height.
  const bays = low ? 5 : 9;
  for (const face of [west, east]) {
    windows(t, low, face, 11, ROOF - 1, bays, .52, .15);
    for (let i = 0; i <= bays; i++) {
      const s = Math.min(.985, Math.max(0, i / bays - .0075));
      patch(t, face, s, s + .015, 11, ROOF, .3, trim);
    }
  }
  // The end walls are blank stone but for one narrow column of windows.
  windows(t, low, part(south, .46, .58), 11, ROOF - 3, 1, .8, .3);
  windows(t, low, part(north, .42, .54), 11, ROOF - 3, 1, .8, .3);
  bands(t, SHAFT, ROOF - .9, ROOF, 2, .9, trim, .5);

  // The signature: rounded balconies wrapping the south-west corner, with dark doors behind them.
  patch(t, south, .74, 1, 14.5, ROOF - 4, .06, recess);
  patch(t, west, 0, .15, 14.5, ROOF - 4, .06, recess);
  stack(t, low, [[-6, 23], [-8, 25.4], [-11.5, 25.8], [-14.2, 24.2], [-15.4, 21], [-14.8, 18], [-12.5, 16]], [-12.5, 23]);
  // A shallower bowed stack further along the west face.
  patch(t, west, .61, .73, 14.5, ROOF - 4, .06, recess);
  stack(t, low, [[-12.5, -4.8], [-13.7, -6], [-14.1, -7.7], [-13.7, -9.4], [-12.5, -10.6]], [-12.5, -7.7]);
  if (!low) balconies(t, west, .89, .96, 14.5, ROOF - 4, 3.5, .8, trim);

  // A nearly flat top: three low steps, each with its own cornice, highest towards the north.
  const tiers: [number, number, number, number, number, number][] = [
    [-10, -13, 10, 17, ROOF, 138], [-9, -11, 9, 11, 138, 142], [-8, -10, 8, 2, 142, PARAMOUNT_HEIGHT],
  ];
  for (const [x0, z0, x1, z1, lo, hi] of tiers) {
    const plan = turned(rectangle(x0, z0, x1, z1), TURN);
    prism(plan, lo, hi, stone, roof);
    const [, , end, side] = edges(plan);
    strips(t, side, lo + .8, hi - 1.2, low ? 3 : 6, .45, glass);
    strips(t, end, lo + .8, hi - 1.2, low ? 2 : 4, .45, glass);
    bands(t, plan, hi - .6, hi, 2, .6, trim, .4);
  }

  // The canopy and lit doors belong on the podium's wall, which stands proud of the shaft.
  const front = edges(BASE)[3];
  balconies(t, front, .33, .67, 8, 9, 2, 2.6, trim);
  patch(t, front, .45, .55, .2, 7.4, .2, '#8c7a5c', true);
  return finishTower(t, '#f6dbae', .6);
}

export const paramountFar = () => farTower('The Paramount at Buckhead', stone, 25, 46, ROOF);
