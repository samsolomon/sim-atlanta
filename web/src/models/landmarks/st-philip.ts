import { surfaces } from '../../materials';
import type { P2 } from '../../vignette/geom';
import { buttress, facing, farChurch, gableEnd, lancet, oculus, painter, pinnacle, pitched, SLATE_SURFACE, upQuad, cross, type Face } from './church-kit';
import { edges, finishTower, patch, rectangle, span, taper, towerShell, type Tower } from './tower-kit';

/**
 * The Cathedral of St. Philip, the church only. Local frame: +x east, +z south (the apse end, which
 * looks down Peachtree Road), origin under the middle of the crossing tower. `origin` is in
 * east/south metres from the centroid of OSM way 267773373 (33.830870, -84.387154), whose outline
 * covers the whole campus.
 */
export const PHILIP_FRAME = { origin: [-24.6, 69] as P2, axis: [1, 0] as P2 };
export const TOWER_PARAPET = 40;
export const TOWER_TOP = 44;
export const NAVE_RIDGE = 24;

const STONE = '#c9b187', STONE_DEEP = '#b69d74', TRIM = '#d8d2c2', ROOF = '#777a7d', FLAT_ROOF = '#8b8a84';
const GLASS = '#626b72', LOUVRE = '#6e685c', DOOR = '#7a5a3a';

/** Nave centre and aisles, transept arm, crossing and apse, all in metres. */
const NAVE = 6.5, AISLE = 9.6, NAVE_END = -52, HALF_TOWER = 6.5, ARM = 17.8;
const AISLE_EAVE = 9, AISLE_TOP = 12.6, EAVE = 17.5;
const APSE: P2[] = [[7, HALF_TOWER], [7, 15], [3.6, 21], [-3.6, 21], [-7, 15], [-7, HALF_TOWER]];
const AMBULATORY: P2[] = [[10.6, HALF_TOWER], [10.6, 16.5], [5.4, 24], [-5.4, 24], [-10.6, 16.5], [-10.6, HALF_TOWER]];

/** Walls of a rectangle, leaving out the sides buried in a neighbour. */
function walls(t: Tower, x0: number, x1: number, z0: number, z1: number, lo: number, hi: number, color: string, sides = 'nsew') {
  const all: Record<string, Face> = {
    n: facing((x0 + x1) / 2, z0, x1 - x0, 'n'), s: facing((x0 + x1) / 2, z1, x1 - x0, 's'),
    e: facing(x1, (z0 + z1) / 2, z1 - z0, 'e'), w: facing(x0, (z0 + z1) / 2, z1 - z0, 'w'),
  };
  for (const side of sides) patch(t, all[side], 0, 1, lo, hi, 0, color);
}

/** A traceried window: pale stone surround, dark glass and, if lit, a pane that glows at night. */
function window_(t: Tower, low: boolean, face: Face, mid: number, half: number, sill: number, spring: number, rise: number, lit: boolean) {
  if (!low) lancet(t.body, face, mid, half + .28, sill - .28, spring, rise + .4, .06, TRIM, 4);
  lancet(lit ? t.lights : t.body, face, mid, half, sill, spring, rise, .11, GLASS, low ? 1 : 4);
  if (!low && half > .8) {
    // Mullions, proud of the pane.
    const length = span(face);
    for (const s of half > 1.6 ? [-.34, .34] : [0]) patch(t, face, (mid + s * half - .08) / length, (mid + s * half + .08) / length, sill, spring, .15, TRIM);
  }
}

function rose(t: Tower, low: boolean, face: Face, mid: number, y: number, r: number, lit: boolean) {
  if (!low) oculus(t.body, face, mid, y, r + .28, .06, TRIM, 12);
  oculus(lit ? t.lights : t.body, face, mid, y, r, .11, GLASS, low ? 6 : 12);
}

/** A sloped coping up each side of a gable. */
function coping(t: Tower, face: Face, eave: number, ridge: number) {
  const [a, b] = face, length = span(face);
  const at = (s: number, y: number, out: number) => [a[0] + (b[0] - a[0]) * s / length + (b[1] - a[1]) / length * out, y, a[1] + (b[1] - a[1]) * s / length - (b[0] - a[0]) / length * out];
  for (const [from, to] of [[0, length / 2], [length, length / 2]]) {
    const q = [at(from, eave, .12), at(from, eave + .55, .12), at(to, ridge + .55, .12), at(to, ridge, .12)];
    if (from < to) t.body.quad(q[0], q[1], q[2], q[3], TRIM);
    else t.body.quad(q[3], q[2], q[1], q[0], TRIM);
  }
}

function nave(t: Tower, low: boolean) {
  const paint = painter(t, low), stone = surfaces.graniteAshlar({ band: .45 });
  const end = facing(0, NAVE_END, NAVE * 2, 'n');
  paint(stone, () => {
    walls(t, -NAVE, NAVE, NAVE_END, -HALF_TOWER, AISLE_TOP, EAVE, STONE, 'ew');
    // The north gable end of the nave, down to the ground between the aisles.
    patch(t, end, 0, 1, 0, EAVE, 0, STONE);
    gableEnd(t, end, EAVE, NAVE_RIDGE, STONE);
    for (const side of [-1, 1]) {
      const x = side * AISLE, inner = side * NAVE;
      walls(t, Math.min(x, inner), Math.max(x, inner), NAVE_END, -6, 0, AISLE_EAVE, STONE, side > 0 ? 'ne' : 'nw');
      // Lean-to end walls above the aisle eave.
      const top = [[inner, AISLE_EAVE, NAVE_END], [inner, AISLE_TOP, NAVE_END], [x, AISLE_EAVE, NAVE_END]];
      if (side > 0) t.body.tri(top[0], top[1], top[2], STONE);
      else t.body.tri(top[2], top[1], top[0], STONE);
    }
  });
  paint(SLATE_SURFACE, () => {
    pitched(t, -NAVE, NAVE, NAVE_END, -HALF_TOWER, EAVE, NAVE_RIDGE, 'z', ROOF);
    for (const side of [-1, 1]) {
      upQuad(t.body, [side * AISLE, AISLE_EAVE, NAVE_END], [side * AISLE, AISLE_EAVE, -6], [side * NAVE, AISLE_TOP, -6], [side * NAVE, AISLE_TOP, NAVE_END], ROOF);
    }
  });
  if (!low) coping(t, end, EAVE, NAVE_RIDGE);
  rose(t, low, end, NAVE, 16.5, 2.4, true);
  cross(t, end, NAVE, NAVE_RIDGE + .4, 2.2, .1, TRIM);
  window_(t, low, end, NAVE, 2.4, 4, 9.5, 2.6, true);

  // Seven bays a side: a pointed window in the aisle, a round one in the clerestory above it.
  const bays = 7, from = NAVE_END, to = -7, pitch = (to - from) / bays;
  for (const side of [-1, 1]) {
    const out = side > 0 ? 'e' : 'w';
    const aisle = facing(side * AISLE, (from + to) / 2, to - from, out);
    const clere = facing(side * NAVE, (from + to) / 2, to - from, out);
    for (let i = 0; i < bays; i++) {
      // Metres along the face; east faces run north to south and west faces south to north.
      const mid = (i + .5) * pitch, z = side > 0 ? from + mid : to - mid;
      const porch = side > 0 && Math.abs(z - PORCH_Z) < pitch * .6;
      if (!porch) window_(t, low, aisle, mid, 1.45, 2.6, 5.4, 1.9, i % 3 !== 1);
      if (!low || i % 2 === 0) rose(t, low, clere, mid, 15, 1.3, i % 2 === 0);
    }
    if (low) continue;
    for (let i = 0; i <= bays; i++) {
      const mid = Math.min(Math.max(i * pitch, .45), to - from - .45);
      buttress(t, aisle, mid, .9, 1.3, AISLE_EAVE + .6, STONE_DEEP, TRIM);
      pinnacle(t, side * (AISLE + .35), side > 0 ? from + mid : to - mid, .35, AISLE_EAVE, AISLE_EAVE + 1, AISLE_EAVE + 2.2, TRIM, TRIM);
      patch(t, clere, (mid - .35) / (to - from), (mid + .35) / (to - from), AISLE_TOP, EAVE, .3, STONE_DEEP);
    }
    patch(t, aisle, 0, 1, AISLE_EAVE - .45, AISLE_EAVE, .1, TRIM);
    patch(t, clere, 0, 1, EAVE - .45, EAVE, .12, TRIM);
  }
}

/** The gabled east door near the north end of the nave. */
export const PORCH_Z = -41;
function porch(t: Tower, low: boolean) {
  const paint = painter(t, low), front = 13.6, half = 4.2, eave = 6.8, ridge = 11.6;
  const face = facing(front, PORCH_Z, half * 2, 'e');
  paint(surfaces.graniteAshlar({ band: .45 }), () => {
    walls(t, AISLE, front, PORCH_Z - half, PORCH_Z + half, 0, eave, STONE, 'nes');
    gableEnd(t, face, eave, ridge, STONE);
  });
  paint(SLATE_SURFACE, () => pitched(t, AISLE - 1, front, PORCH_Z - half, PORCH_Z + half, eave, ridge, 'x', ROOF));
  if (!low) {
    lancet(t.body, face, half, 2.6, 0, 3.9, 3.2, .06, TRIM, 4);
    coping(t, face, eave, ridge);
    for (const mid of [.5, half * 2 - .5]) buttress(t, face, mid, .9, .9, eave + .8, STONE_DEEP, TRIM);
    // The door lanterns in the photographs.
    for (const mid of [half - 3, half + 3]) patch(t, face, (mid - .18) / (half * 2), (mid + .18) / (half * 2), 3, 3.7, .2, '#e8c88a', true);
  }
  lancet(t.lights, face, half, 2, 3.4, 4, 2.4, .1, GLASS, low ? 1 : 4);
  patch(t, face, (half - 1.9) / (half * 2), (half + 1.9) / (half * 2), 0, 3.4, .12, DOOR);
  cross(t, face, half, ridge + .3, 1.3, .1, TRIM);
}

function transepts(t: Tower, low: boolean) {
  const paint = painter(t, low), stone = surfaces.graniteAshlar({ band: .45 }), half = 6, ridge = 23;
  for (const side of [-1, 1]) {
    const x0 = Math.min(side * HALF_TOWER, side * ARM), x1 = Math.max(side * HALF_TOWER, side * ARM);
    const face = facing(side * ARM, 0, half * 2, side > 0 ? 'e' : 'w');
    paint(stone, () => {
      walls(t, x0, x1, -half, half, 0, EAVE, STONE, side > 0 ? 'nse' : 'nsw');
      gableEnd(t, face, EAVE, ridge, STONE);
    });
    paint(SLATE_SURFACE, () => pitched(t, x0, x1, -half, half, EAVE, ridge, 'x', ROOF));
    // The great traceried window in each end.
    window_(t, low, face, half, 3.1, 5, 12.5, 3.8, true);
    rose(t, low, face, half, 19.4, .9, false);
    cross(t, face, half, ridge + .4, 2, .1, TRIM);
    if (low) continue;
    coping(t, face, EAVE, ridge);
    for (const mid of [.7, half * 2 - .7]) {
      buttress(t, face, mid, 1.3, 1.5, EAVE - 1, STONE_DEEP, TRIM);
      pinnacle(t, side * (ARM - .2), mid - half, .45, EAVE, EAVE + 1.8, EAVE + 3.6, STONE, TRIM);
    }
    for (const out of ['n', 's'] as const) {
      const flank = facing((x0 + x1) / 2, out === 'n' ? -half : half, x1 - x0, out);
      window_(t, low, flank, (x1 - x0) / 2 + (out === 'n' ? -1 : 1) * side * 1.5, 1.4, 10, 13.4, 1.8, true);
      patch(t, flank, 0, 1, EAVE - .45, EAVE, .12, TRIM);
    }
  }
}

function apse(t: Tower, low: boolean) {
  const paint = painter(t, low), stone = surfaces.graniteAshlar({ band: .45 });
  const ridge = 22, crown: P2 = [0, 14];
  const faces = edges(APSE).slice(0, -1), outer = edges(AMBULATORY).slice(0, -1);
  paint(stone, () => {
    for (const face of faces) patch(t, face, 0, 1, 0, EAVE, 0, STONE);
    for (const face of outer) patch(t, face, 0, 1, 0, 6.6, 0, STONE_DEEP);
  });
  // The lower ambulatory's flat roof, one strip per face out to the apse wall.
  for (let i = 0; i < outer.length; i++) {
    const [a, b] = outer[i], [c, d] = faces[i];
    upQuad(t.body, [a[0], 6.6, a[1]], [b[0], 6.6, b[1]], [d[0], 6.6, d[1]], [c[0], 6.6, c[1]], FLAT_ROOF);
  }
  paint(SLATE_SURFACE, () => {
    for (const [a, b] of faces) {
      const near = (p: P2): number[] => [0, ridge, Math.min(p[1], crown[1])];
      upQuad(t.body, [a[0], EAVE, a[1]], [b[0], EAVE, b[1]], near(b), near(a), ROOF);
    }
  });
  faces.forEach((face, i) => {
    const length = span(face);
    window_(t, low, face, length / 2, Math.min(1.5, length * .24), 8.6, 13.6, 2.2, i !== 3);
    if (low) return;
    patch(t, face, 0, 1, EAVE - .45, EAVE, .12, TRIM);
    buttress(t, face, .45, .85, 1.1, EAVE - .8, STONE_DEEP, TRIM);
    buttress(t, face, length - .45, .85, 1.1, EAVE - .8, STONE_DEEP, TRIM);
  });
  if (low) return;
  for (const face of outer) {
    const length = span(face), count = Math.max(1, Math.round(length / 4.5));
    for (let i = 0; i < count; i++) {
      const s = (i + .5) / count;
      patch(t, face, s - .9 / length, s + .9 / length, 2.2, 4.5, .06, TRIM);
      patch(t, face, s - .7 / length, s + .7 / length, 2.4, 4.3, .1, GLASS, i % 2 === 0);
    }
    patch(t, face, 0, 1, 6.6, 7.3, 0, TRIM);
    buttress(t, face, .4, .7, .8, 5.4, STONE_DEEP, TRIM);
  }
}

function tower(t: Tower, low: boolean) {
  const paint = painter(t, low), h = HALF_TOWER;
  const plan = rectangle(-h, -h, h, h), faces = edges(plan);
  paint(surfaces.graniteAshlar({ band: .45 }), () => taper(t, plan, plan, 0, TOWER_PARAPET, STONE));
  upQuad(t.body, [-h, TOWER_PARAPET - .8, -h], [h, TOWER_PARAPET - .8, -h], [h, TOWER_PARAPET - .8, h], [-h, TOWER_PARAPET - .8, h], FLAT_ROOF);
  for (const face of faces) {
    const length = span(face);
    for (const mid of [h - 2.45, h + 2.45]) {
      // Paired belfry openings with stone louvres.
      lancet(t.body, face, mid, 1.95, 25.6, 34.4, 3.3, .06, TRIM, low ? 1 : 4);
      lancet(t.body, face, mid, 1.5, 26, 34.4, 2.7, .11, LOUVRE, low ? 1 : 4);
      if (low) continue;
      for (let y = 27; y < 34.5; y += 1.25) patch(t, face, (mid - 1.5) / length, (mid + 1.5) / length, y, y + .28, .14, TRIM);
      patch(t, face, (mid - .09) / length, (mid + .09) / length, 26, 35.8, .17, TRIM);
      window_(t, low, face, mid, .45, 20.6, 22.4, .8, false);
    }
    if (low) continue;
    patch(t, face, 0, 1, 24.2, 24.8, .14, TRIM);
    patch(t, face, 0, 1, TOWER_PARAPET - 1.6, TOWER_PARAPET - 1, .2, TRIM);
    // Crenellations: merlons with pale caps.
    for (let i = 0; i < 5; i++) {
      const s0 = (1.6 + i * 2.1) / length, s1 = s0 + 1.2 / length;
      patch(t, face, s0, s1, TOWER_PARAPET, TOWER_PARAPET + .9, 0, STONE);
      patch(t, face, s0, s1, TOWER_PARAPET + .9, TOWER_PARAPET + 1.3, .08, TRIM);
    }
    buttress(t, face, .7, 1.3, .9, TOWER_PARAPET - 3.2, STONE_DEEP, TRIM);
    buttress(t, face, length - .7, 1.3, .9, TOWER_PARAPET - 3.2, STONE_DEEP, TRIM);
  }
  for (const x of [-h + .55, h - .55]) {
    for (const z of [-h + .55, h - .55]) pinnacle(t, x, z, .6, TOWER_PARAPET - .8, TOWER_PARAPET + 2, TOWER_TOP, STONE, TRIM);
  }
}

export function createStPhilip(low: boolean) {
  const t = towerShell('lab:st-philip', 'Cathedral of St. Philip', rectangle(-ARM, NAVE_END, ARM, 24), 2744);
  tower(t, low);
  nave(t, low);
  porch(t, low);
  transepts(t, low);
  apse(t, low);
  // No night photograph was found: a dim warm window glow is an estimate.
  return finishTower(t, '#ffb561', .5);
}

export function createStPhilipFar() {
  return farChurch('Cathedral of St. Philip', [
    { x0: -AISLE, x1: AISLE, z0: NAVE_END, z1: -HALF_TOWER, eave: 13, ridge: NAVE_RIDGE, along: 'z' },
    { x0: -ARM, x1: ARM, z0: -6, z1: 6, eave: EAVE, ridge: 23, along: 'x' },
    { x0: -7, x1: 7, z0: 6, z1: 21, eave: EAVE, ridge: 22, along: 'z' },
    { x0: -HALF_TOWER, x1: HALF_TOWER, z0: -HALF_TOWER, z1: HALF_TOWER, eave: TOWER_PARAPET, ridge: TOWER_PARAPET, along: 'z' },
  ], STONE, ROOF);
}
