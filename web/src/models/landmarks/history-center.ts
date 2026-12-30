import { surfaces } from '../../materials';
import { type P2 } from '../../vignette/geom';
import { flat, GLASS, HEDGE, LAWN, TRIM, WATER, windows } from './classic-kit';
import { edges, farTower, finishTower, patch, rectangle, span, towerShell, type Tower } from './tower-kit';

/**
 * Atlanta History Center: the museum (OSM way 267926997, with the round Cyclorama building at its east end)
 * and McElreath Hall (way 267926921). Metres east (x) and south (z) of the museum outline's centre,
 * shifted `SHIFT` so the pair sits on the lab's origin. +z is south; the entrance faces north.
 */
export const SHIFT = 46;
export const WALL = 10;
export const ENTRY_TOP = 8;
export const DRUM = { x: 74 + SHIFT, z: 30, r: 23, height: 17 };
const STONE = '#d8cfbc', STONE_DARK = '#c3b9a4', ROOF = '#aeb0ab', METAL = '#8e979c', PAVE = '#b9b2a5';
const at = (ring: number[][], dx: number, dz: number): P2[] => ring.map(([x, z]) => [x + dx, z + dz]);

/** The museum wings, simplified from the OSM outline and stopping short of the drum. */
const MUSEUM = at([[-88, -30], [-69, -53], [-55, -40], [-39, -58], [-24, -64], [-9, -60], [3, -52], [15, -42], [31, -37],
  [43, -23], [57, -14], [57, 29], [42, 26], [22, 11], [12, 23], [1, 14], [-5, 21], [13, 35], [6, 43], [-21, 21], [-28, 9], [-41, 0], [-54, -3]], SHIFT, 0);
const MUSEUM_LOW = at([[-88, -30], [-69, -53], [-55, -40], [-39, -58], [-24, -64], [3, -52], [15, -42], [31, -37], [57, -14], [57, 29], [42, 26], [12, 23], [13, 35], [6, 43], [-28, 9], [-54, -3]], SHIFT, 0);
/** McElreath Hall, 148 m west and 11 m north of the museum. */
const HALL = at([[13, -21], [11, -5], [42, -6], [40, 14], [28, 13], [27, 25], [6, 23], [7, 14], [3, 13], [3, 17], [-11, 16], [-10, 4], [-20, 3], [-20, 9], [-41, 7], [-40, -7], [-32, -25], [-14, -24]], SHIFT - 148, -11);

/** The curved glass entrance on the north side: points along its arc, east to west so it faces out. */
function arc(count: number, out: number): P2[] {
  return Array.from({ length: count + 1 }, (_, i) => {
    const s = i / count, x = -8 + 52 * s;
    return [x + SHIFT, -62 + 36 * s - 6 * Math.sin(s * Math.PI) - out] as P2;
  });
}

function entrance(t: Tower, low: boolean) {
  const count = low ? 5 : 12, glass = arc(count, 0), canopy = arc(count, 4), back = arc(count, -9);
  for (let i = 0; i < count; i++) {
    const face: [P2, P2] = [glass[i], glass[i + 1]];
    patch(t, face, 0, 1, 0, ENTRY_TOP - .6, 0, GLASS, low ? i % 2 === 0 : t.random() < .75);
    patch(t, face, 0, 1, ENTRY_TOP - .6, ENTRY_TOP + .5, .02, METAL);
    const roof = [glass[i], glass[i + 1], back[i + 1], back[i]].map(([x, z]) => [x, ENTRY_TOP + .5, z]);
    t.body.quad(roof[3], roof[2], roof[1], roof[0], ROOF);
    // The thin flat canopy standing out over the doors, top and underside.
    const c = [canopy[i], canopy[i + 1], glass[i + 1], glass[i]].map(([x, z]) => [x, 4.6, z]);
    t.body.quad(c[0], c[1], c[2], c[3], METAL);
    t.body.quad(c[3], c[2], c[1], c[0], TRIM);
    if (!low) {
      for (const s of [0, .5]) patch(t, face, s - .1 / span(face) + .02, s + .1 / span(face) + .02, 0, ENTRY_TOP - .6, .08, METAL);
      patch(t, face, 0, 1, 3, 3.15, .09, METAL);
      if (i % 2 === 0) t.body.box(.3, 4.6, .3, canopy[i][0], 2.3, canopy[i][1] + .4, METAL);
    }
  }
  // Ends of the entrance roof.
  for (const [a, b] of [[back[0], glass[0]], [glass[count], back[count]]] as [P2, P2][]) patch(t, [a, b], 0, 1, 0, ENTRY_TOP + .5, 0, STONE);
}

/** The Cyclorama building: a plain stone drum with a low roof. */
function drum(t: Tower, low: boolean) {
  const sides = low ? 14 : 36;
  const ring = (r: number): P2[] => Array.from({ length: sides }, (_, i) => {
    const a = i / sides * Math.PI * 2;
    return [DRUM.x + r * Math.cos(a), DRUM.z + r * Math.sin(a)];
  });
  const wall = ring(DRUM.r);
  const draw = () => { for (const face of edges(wall)) patch(t, face, 0, 1, 0, DRUM.height, 0, STONE); };
  if (low) draw(); else t.paint(surfaces.limestone(), draw);
  const top = ring(DRUM.r * .9);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    t.body.quad([wall[i][0], DRUM.height, wall[i][1]], [top[i][0], DRUM.height + .7, top[i][1]], [top[j][0], DRUM.height + .7, top[j][1]], [wall[j][0], DRUM.height, wall[j][1]], TRIM);
    t.body.tri([DRUM.x, DRUM.height + 2, DRUM.z], [top[j][0], DRUM.height + .7, top[j][1]], [top[i][0], DRUM.height + .7, top[i][1]], ROOF);
  }
  for (const face of edges(wall)) {
    patch(t, face, 0, 1, DRUM.height - 1.6, DRUM.height - 1.1, .12, TRIM);
    patch(t, face, 0, 1, .1, 1.1, .12, STONE_DARK);
    if (!low) {
      patch(t, face, 0, .06, 1.1, DRUM.height - 1.6, .1, STONE_DARK);
      patch(t, face, .06, 1, 3.2, 3.5, .1, STONE_DARK);
    }
  }
}

export function createHistoryCenter(low: boolean) {
  const t = towerShell('lab:history-center', 'Atlanta History Center', rectangle(-100, -60, 140, 60), 1926);
  for (const [plan, height, step, roof] of [[low ? MUSEUM_LOW : MUSEUM, WALL, 4.5, ROOF], [HALL, 7.5, 4, '#e4e4df']] as const) {
    const draw = () => t.prism(plan, 0, height, STONE, roof);
    if (low) draw(); else t.paint(surfaces.limestone(), draw);
    for (const face of edges(plan)) {
      patch(t, face, 0, 1, height - .5, height + .25, .1, TRIM);
      const bays = Math.floor(span(face) / (low ? step * 2.6 : step));
      // A ribbon of clerestory glass on the museum; tall windows on the hall.
      if (bays) windows(t, face, { count: bays, y: height === WALL ? 6 : 1.2, width: low ? 3.6 : 2.2, height: height === WALL ? 1.8 : 4, from: .06, to: .94, lit: .35, bars: !low && height !== WALL });
      if (!low) patch(t, face, 0, 1, .05, .9, .06, STONE_DARK);
    }
  }
  if (!low) {
    // Roof plant and skylights.
    for (const [x, z, w, d] of [[-60, -30, 12, 8], [-30, -36, 18, 9], [20, -12, 14, 14], [40, 8, 10, 8]]) t.body.box(w, 1.4, d, x + SHIFT, WALL + .7, z, '#989c9c');
    for (let k = 0; k < 4; k++) t.body.box(16, .5, 1.6, -12 + SHIFT, WALL + .25, -22 + k * 4, '#8fa6b4');
  }
  // The round brick forecourt north of the entrance.
  const court = (k: number) => [22 + SHIFT + 13 * Math.cos(k / 16 * Math.PI * 2), .08, -66 + 13 * Math.sin(k / 16 * Math.PI * 2)];
  for (let k = 0; k < 16; k++) t.body.tri([22 + SHIFT, .08, -66], court(k + 1), court(k), '#9a6252');
  entrance(t, low);
  drum(t, low);
  // Forecourt, drive and simple garden planes, flat.
  flat(t, -150, 150, -90, 75, .02, LAWN);
  flat(t, -12 + SHIFT, 44 + SHIFT, -84, -48, .05, PAVE);
  flat(t, -100 + SHIFT, 60 + SHIFT, -84, -76, .06, '#77787a');
  flat(t, -90, -30, 24, 54, .05, HEDGE);
  flat(t, -84, -36, 28, 50, .07, LAWN);
  if (!low) {
    flat(t, -63, -57, 34, 44, .09, WATER);
    for (let x = -30; x <= 2; x += 8) t.body.box(1.6, 1, 1.6, x + SHIFT, .5, -71, HEDGE);
  }
  return finishTower(t, '#ffdcae', .7);
}

export const createHistoryCenterFar = () => farTower('Atlanta History Center', STONE, 190, 80, WALL);
