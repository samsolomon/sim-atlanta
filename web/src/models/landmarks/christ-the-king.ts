import { surfaces } from '../../materials';
import type { P2 } from '../../vignette/geom';
import { buttress, cross, facing, farChurch, gableEnd, glazing, lancet, painter, pinnacle, pitched, SLATE_SURFACE, upQuad, type Face } from './church-kit';
import { edges, finishTower, patch, rectangle, span, taper, towerShell, type Tower } from './tower-kit';

/**
 * The Cathedral of Christ the King, the church only. Local frame: +x east, +z south (the entrance
 * front), origin in the middle of the nave at the foot of the front stairs' ground level. `origin`
 * is in east/south metres from the centroid of OSM way 267773212 (33.828047, -84.386909).
 */
export const CHRIST_FRAME = { origin: [-4, 2] as P2, axis: [1, 0] as P2 };
export const CROSS_TOP = 34;
export const GABLE = 26;
export const FLOOR = 4.5;

const STONE = '#d6ccb9', STONE_DEEP = '#c6bba6', TRIM = '#e8e1d0', ROOF = '#77736f', FLAT_ROOF = '#999790';
const GLASS = '#7d8c99', OPENING = '#565049', DOOR = '#8a5130', IRON = '#3c3f3d';

const HALF = 7.5, BACK = -24, FRONT = 24, EAVE = 17.5, RIDGE = 23;
const ARM = 9.5, ARM_SOUTH = -3, ARM_NORTH = -15;
const TURRET_X = 6.4;

const { window_, rose, coping } = glazing(TRIM, GLASS);
const stone = surfaces.limestone({ course: .55 });

/** Two tall lancets under a small round light: the side bay of the photographs. */
function pair(t: Tower, low: boolean, face: Face, mid: number, lit: boolean) {
  for (const d of [-.95, .95]) window_(t, low, face, mid + d, .6, FLOOR + 3.4, FLOOR + 9.2, 1.2, lit);
  rose(t, low, face, mid, FLOOR + 11.6, .7, false);
}

function nave(t: Tower, low: boolean) {
  const paint = painter(t, low);
  const north = facing(0, BACK, HALF * 2, 'n');
  paint(stone, () => {
    patch(t, north, 0, 1, 0, EAVE, 0, STONE);
    gableEnd(t, north, EAVE, RIDGE, STONE);
    patch(t, facing(-HALF, (BACK + FRONT) / 2, FRONT - BACK, 'w'), 0, 1, 0, EAVE, 0, STONE);
    patch(t, facing(HALF, (BACK + FRONT) / 2, FRONT - BACK, 'e'), 0, 1, 0, EAVE, 0, STONE);
  });
  paint(SLATE_SURFACE, () => pitched(t, -HALF, HALF, BACK, FRONT - .8, EAVE, RIDGE, 'z', ROOF));
  window_(t, low, north, HALF, 2.4, FLOOR + 4, FLOOR + 9, 3, true);
  cross(t, north, HALF, RIDGE + .3, 1.8, .1, TRIM);
  if (!low) coping(t, north, EAVE, RIDGE);

  // Four bays south of the transept on each side, one north of it.
  for (const side of [-1, 1]) {
    const out = side < 0 ? 'w' : 'e';
    for (const [z0, z1, bays] of [[ARM_SOUTH, 21, 4], [BACK, ARM_NORTH, 1]]) {
      const face = facing(side * HALF, (z0 + z1) / 2, z1 - z0, out), pitch = (z1 - z0) / bays;
      for (let i = 0; i < bays; i++) pair(t, low, face, (i + .5) * pitch, i % 2 === 0);
      if (low) continue;
      for (let i = 0; i <= bays; i++) {
        buttress(t, face, Math.min(Math.max(i * pitch, .5), z1 - z0 - .5), 1, 1.1, EAVE - 1.6, STONE_DEEP, TRIM);
      }
      patch(t, face, 0, 1, EAVE - .4, EAVE, .14, TRIM);
      patch(t, face, 0, 1, FLOOR + 1.6, FLOOR + 2, .1, TRIM);
    }
  }
}

function transepts(t: Tower, low: boolean) {
  const paint = painter(t, low), length = ARM_SOUTH - ARM_NORTH, z = (ARM_SOUTH + ARM_NORTH) / 2;
  for (const side of [-1, 1]) {
    const x0 = Math.min(side * HALF, side * ARM), x1 = Math.max(side * HALF, side * ARM);
    const face = facing(side * ARM, z, length, side < 0 ? 'w' : 'e');
    paint(stone, () => {
      patch(t, face, 0, 1, 0, EAVE, 0, STONE);
      gableEnd(t, face, EAVE, RIDGE, STONE);
      for (const out of ['n', 's'] as const) {
        patch(t, facing((x0 + x1) / 2, out === 'n' ? ARM_NORTH : ARM_SOUTH, x1 - x0, out), 0, 1, 0, EAVE, 0, STONE);
      }
    });
    paint(SLATE_SURFACE, () => pitched(t, 0, side * ARM, ARM_NORTH, ARM_SOUTH, EAVE, RIDGE, 'x', ROOF));
    for (const mid of [length * .28, length * .72]) pair(t, low, face, mid, true);
    cross(t, face, length / 2, RIDGE + .3, 1.6, .1, TRIM);
    if (low) continue;
    coping(t, face, EAVE, RIDGE);
    for (const mid of [.6, length / 2, length - .6]) buttress(t, face, mid, 1.1, 1.1, EAVE - .6, STONE_DEEP, TRIM);
  }
}

/** The low range along the east side. */
function eastAisle(t: Tower, low: boolean) {
  const paint = painter(t, low), x = 11.5, z0 = -3, z1 = 18, top = FLOOR + 4.5;
  const face = facing(x, (z0 + z1) / 2, z1 - z0, 'e');
  paint(stone, () => {
    patch(t, face, 0, 1, 0, top, 0, STONE_DEEP);
    patch(t, facing((HALF + x) / 2, z1, x - HALF, 's'), 0, 1, 0, top, 0, STONE_DEEP);
    patch(t, facing((HALF + x) / 2, z0, x - HALF, 'n'), 0, 1, 0, top, 0, STONE_DEEP);
  });
  paint(SLATE_SURFACE, () => upQuad(t.body, [x, top, z0], [x, top, z1], [HALF, top + 1.6, z1], [HALF, top + 1.6, z0], FLAT_ROOF));
  // The wedges under the sloped roof at both ends.
  t.body.tri([HALF, top, z1], [x, top, z1], [HALF, top + 1.6, z1], STONE_DEEP);
  t.body.tri([x, top, z0], [HALF, top, z0], [HALF, top + 1.6, z0], STONE_DEEP);
  if (low) return;
  for (let i = 0; i < 5; i++) window_(t, low, face, (i + .5) * (z1 - z0) / 5, .8, FLOOR + .8, FLOOR + 2.4, .8, i % 2 === 1);
}

/** An octagonal turret: a plain shaft, an open lantern, a crocketed spirelet and a cross. */
function turret(t: Tower, low: boolean, x: number) {
  const z = FRONT - 1.2, paint = painter(t, low);
  const ring = (r: number): P2[] => Array.from({ length: 8 }, (_, i) => {
    const a = (i + .5) / 8 * Math.PI * 2;
    return [x + r * Math.cos(a), z + r * Math.sin(a)];
  });
  paint(stone, () => taper(t, ring(1.85), ring(1.85), 0, 21, STONE));
  taper(t, ring(1.85), ring(1.45), 21, 24, STONE);
  taper(t, ring(1.45), ring(1.45), 24, 29, STONE, STONE);
  for (const face of edges(ring(1.45))) {
    const length = span(face);
    lancet(t.body, face, length / 2, length * .28, 24.6, 27.4, 1, .05, OPENING, low ? 1 : 3);
  }
  taper(t, ring(1.3), ring(.12), 29, 32.4, TRIM);
  cross(t, facing(x, z, 2, 's'), 1, 32.2, CROSS_TOP - 32.2, 0, IRON);
  if (low) return;
  for (const [i, p] of ring(1.45).entries()) pinnacle(t, p[0], p[1], .16, 28.4, 29.6, i % 2 ? 30.5 : 30.9, TRIM, TRIM);
  for (const [r, y] of [[2, 9], [2, 21], [1.6, 24], [1.6, 28.8]]) taper(t, ring(r), ring(r), y, y + .35, TRIM);
}

function front(t: Tower, low: boolean) {
  const paint = painter(t, low), width = HALF * 2;
  const face = facing(0, FRONT, width, 's'), m = HALF;
  const gableHalf = 5, eave = 22;
  paint(stone, () => {
    patch(t, face, 0, 1, 0, EAVE, 0, STONE);
    patch(t, face, (m - gableHalf) / width, (m + gableHalf) / width, EAVE, eave, 0, STONE);
    gableEnd(t, facing(0, FRONT, gableHalf * 2, 's'), eave, GABLE, STONE);
  });
  // The gable's back and sides where it rises above the nave roof.
  const rear = facing(0, FRONT - .8, gableHalf * 2, 'n');
  patch(t, rear, 0, 1, EAVE, eave, 0, STONE_DEEP);
  gableEnd(t, rear, eave, GABLE, STONE_DEEP);
  for (const side of [-1, 1]) {
    upQuad(t.body, [0, GABLE, FRONT], [side * gableHalf, eave, FRONT], [side * gableHalf, eave, FRONT - .8], [0, GABLE, FRONT - .8], TRIM);
  }
  cross(t, face, m, GABLE - 2.6, 1.6, .15, IRON);

  // The giant arch with its rose, two lancets and the statue between them.
  if (!low) {
    lancet(t.body, face, m, 4.4, FLOOR, 17, 5, .03, TRIM, 6);
    lancet(t.body, face, m, 3.8, FLOOR, 17, 4.4, .05, STONE_DEEP, 6);
  }
  if (low) rose(t, low, face, m, 18, 2.1, true);
  else {
    lancet(t.body, face, m, 2.5, 15.4, 18.2, 2.3, .07, TRIM, 4);
    rose(t, low, face, m, 18, .75, true);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      rose(t, low, face, m + 1.45 * Math.cos(a), 18 + 1.45 * Math.sin(a), .6, true);
    }
  }
  for (const d of [-1.8, 1.8]) window_(t, low, face, m + d, .75, 10.6, 14.6, 1.3, true);
  // Upper door under its pointed tympanum.
  lancet(t.body, face, m, 2, FLOOR, 7.4, 2.2, .1, TRIM, low ? 1 : 4);
  patch(t, face, (m - 1.2) / width, (m + 1.2) / width, FLOOR, 7.6, .16, DOOR);
  if (low) return;
  // Christ the King in the canopied niche.
  patch(t, face, (m - .65) / width, (m + .65) / width, 9.8, 14.4, .14, STONE_DEEP);
  t.body.box(.65, 2.5, .4, 0, 11.6, FRONT + .35, TRIM);
  t.body.box(.42, .45, .35, 0, 13.1, FRONT + .35, TRIM);
  pinnacle(t, 0, FRONT + .3, .45, 13.4, 14.2, 15.7, TRIM, TRIM);
  patch(t, face, .12, .88, 9.3, 9.7, .18, TRIM);
  for (const d of [-3, -1.5, 0, 1.5, 3]) patch(t, face, (m + d - .14) / width, (m + d + .14) / width, 22.2, 23.2, .1, OPENING);
  for (const d of [-2.9, 2.9]) patch(t, face, (m + d - .22) / width, (m + d + .22) / width, 5.2, 7.2, .12, OPENING);
  coping(t, facing(0, FRONT, gableHalf * 2, 's'), eave, GABLE);
}

/** The terrace block with the lower door, and the two flights that climb either side of it. */
function stairs(t: Tower, low: boolean) {
  const paint = painter(t, low), half = 3.8, out = FRONT + 4.2;
  const door = facing(0, out, half * 2, 's');
  paint(stone, () => {
    patch(t, door, 0, 1, 0, FLOOR + 1, 0, STONE);
    patch(t, facing(-half, (FRONT + out) / 2, out - FRONT, 'w'), 0, 1, 0, FLOOR + 1, 0, STONE);
    patch(t, facing(half, (FRONT + out) / 2, out - FRONT, 'e'), 0, 1, 0, FLOOR + 1, 0, STONE);
  });
  upQuad(t.body, [-half, FLOOR, FRONT], [half, FLOOR, FRONT], [half, FLOOR, out], [-half, FLOOR, out], FLAT_ROOF);
  lancet(t.body, door, half, 1.55, 0, 2.6, 1.1, .06, TRIM, low ? 1 : 4);
  lancet(t.body, door, half, 1.15, 0, 2.5, .8, .1, DOOR, low ? 1 : 4);
  // Each flight runs sideways, down and away from the landing.
  for (const side of [-1, 1]) {
    const near = side * half, far = side * 9.6, z0 = FRONT + 1.6, z1 = out - .6;
    upQuad(t.body, [near, FLOOR, z0], [far, .1, z0], [far, .1, z1], [near, FLOOR, z1], STONE_DEEP);
    // Its solid stair wall, on the street side.
    const wall = [[near, 0, z1], [near, FLOOR + 1, z1], [far, 1.1, z1], [far, 0, z1]];
    if (side > 0) t.body.quad(wall[0], wall[1], wall[2], wall[3], STONE);
    else t.body.quad(wall[3], wall[2], wall[1], wall[0], STONE);
    if (low) continue;
    upQuad(t.body, [near, FLOOR + 1, z1], [far, 1.1, z1], [far, 1.1, z1 + .4], [near, FLOOR + 1, z1 + .4], TRIM);
    // Lamp posts at the foot, and the lanterns beside the lower door, as photographed by day.
    const post = side * 8.4;
    t.body.box(.18, 6, .18, post, 3, out + 1.6, IRON);
    patch(t, facing(post, out + 1.7, .6, 's'), 0, 1, 6, 6.9, 0, '#e8d6a8', true);
    patch(t, door, (half + side * 2.1 - .18) / (half * 2), (half + side * 2.1 + .18) / (half * 2), 1.9, 2.6, .2, '#e8d6a8', true);
  }
}

export function createChristTheKing(low: boolean) {
  const t = towerShell('lab:christ-the-king', 'Cathedral of Christ the King', rectangle(-11.5, BACK, 11.5, FRONT), 1937);
  nave(t, low);
  transepts(t, low);
  eastAisle(t, low);
  front(t, low);
  turret(t, low, -TURRET_X);
  turret(t, low, TURRET_X);
  stairs(t, low);
  // No night photograph was found: a dim warm window glow is an estimate.
  return finishTower(t, '#ffb561', .5);
}

export function createChristTheKingFar() {
  return farChurch('Cathedral of Christ the King', [
    { x0: -HALF, x1: HALF, z0: BACK, z1: FRONT, eave: EAVE, ridge: RIDGE, along: 'z' },
    { x0: -ARM, x1: ARM, z0: ARM_NORTH, z1: ARM_SOUTH, eave: EAVE, ridge: RIDGE, along: 'x' },
    ...[-TURRET_X, TURRET_X].map(x => ({ x0: x - 1.6, x1: x + 1.6, z0: FRONT - 2.8, z1: FRONT + .4, eave: 30, ridge: 30, along: 'z' as const })),
  ], STONE, ROOF);
}
