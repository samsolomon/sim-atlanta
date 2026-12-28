import { DoubleSide, Float16BufferAttribute, Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { nightWash } from '../../materials/night-wash';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: +z out toward Buckhead Avenue (north-northeast), +x runs west-northwest. `origin` and
 * `axis` are in east/south metres from the centroid of the outline of OSM way 267772928
 * (33.837736, -84.379331).
 */
export const LIBRARY_FRAME = { origin: [0, 0] as P2, axis: [-.959, -.284] as P2 };
export const WALL = 7.5;
export const DRUM_TOP = 10.8;
export const SAIL_TOP = 13;

/** The compact slate block at the street, and the long reading wing behind it. */
const NORTH: P2[] = [[-14, -9], [15, -12], [17.3, 13], [17.2, 20], [1, 25], [-14, 24]];
const WING: P2[] = [[-8, -55], [11, -55], [11, -9], [-12, -9]];
const WING_TOP = 6.2;

const SLATE = '#858079', SLATE_LIGHT = '#9b958c', SLATE_DARK = '#716d69', ROOF = '#d8d9d6';
const METAL_ROOF = '#9aa1a4', SOLAR = '#27364a', DRUM = '#c9cbc6', GLASS = '#3f5661';
const STEEL = '#25272a', SAIL = '#a9b2b7', PAVING = '#b9b5ab', BRONZE = '#4a4038', PATINA = '#4f7265';

/** Night weights: lit glass, the soft underside of the canopies, and small bright lamps. */
export const WASH = { glass: 12, canopy: 1.1, sail: .22, lamp: 8 };

interface Parts { body: Builder; lit: Builder; wash: number[]; low: boolean }

function glow(parts: Parts, a: number[], b: number[], c: number[], color: string, weight: number) {
  parts.lit.tri(a, b, c, color);
  parts.wash.push(weight, weight, weight);
}
function glowQuad(parts: Parts, q: number[][], color: string, weight: number) {
  glow(parts, q[0], q[1], q[2], color, weight);
  glow(parts, q[0], q[2], q[3], color, weight);
}

/** A square steel member from `a` to `b`. */
function beam(body: Builder, a: number[], b: number[], size: number, color = STEEL) {
  const d = [0, 1, 2].map(i => b[i] - a[i]), length = Math.hypot(...d), n = d.map(v => v / length);
  const cross = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const side = cross(n, Math.abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), l = Math.hypot(...side);
  const s = side.map(v => v / l * size / 2), t = cross(n, s);
  const ring = (p: number[]) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v]) => p.map((c, i) => c + u * s[i] + v * t[i]));
  const from = ring(a), to = ring(b);
  for (let i = 0; i < 4; i++) body.quad(from[i], from[(i + 1) % 4], to[(i + 1) % 4], to[i], color);
}

function block(parts: Parts, ring: P2[], height: number, roof: string) {
  const { body } = parts;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    body.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], height, b[1]], [a[0], height, a[1]], i % 2 ? SLATE : SLATE_DARK);
  });
  for (const [i, j, k] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
    const p = (n: number) => [ring[n][0], height, ring[n][1]];
    body.tri(p(i), p(k), p(j), roof);
  }
}

/** The diagonal slate shingles, as scattered paler and darker diamonds over every wall. */
function shingles(parts: Parts, ring: P2[], height: number) {
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], out = [dir[1], -dir[0]];
    const at = (along: number, y: number) => [a[0] + dir[0] * along + out[0] * .07, y, a[1] + dir[1] * along + out[1] * .07];
    for (let row = 0; row * .8 + 1.6 <= height; row++) {
      for (let x = (row % 2) * .8 + .8; x + .8 < length; x += 1.6) {
        if ((row * 7 + Math.round(x * 3)) % 3) continue;
        const y = row * .8 + .8;
        parts.body.quad(at(x - .75, y), at(x, y - .75), at(x + .75, y), at(x, y + .75), (row + Math.round(x)) % 2 ? SLATE_LIGHT : SLATE_DARK);
      }
    }
  });
}

function building(parts: Parts) {
  const { body, low } = parts;
  block(parts, NORTH, WALL, ROOF);
  block(parts, WING, WING_TOP, METAL_ROOF);
  if (!low) {
    shingles(parts, NORTH, WALL);
    shingles(parts, WING, WING_TOP);
    for (let z = -53; z < -11; z += 2.6) body.box(19, .1, .12, 1.5, WING_TOP + .05, z, '#7d8488');
  }
  // Solar panels along the wing roof.
  for (const x of [-2.5, 5.5]) {
    for (let k = 0; k < (low ? 1 : 8); k++) {
      const [z0, z1] = low ? [-51, -15] : [-51 + k * 4.5, -47.2 + k * 4.5];
      body.quad([x - 1.8, WING_TOP + .16, z0], [x - 1.8, WING_TOP + .16, z1], [x + 1.8, WING_TOP + .16, z1], [x + 1.8, WING_TOP + .16, z0], SOLAR);
    }
  }
  // The skylight drum on the flat roof.
  const sides = low ? 8 : 20;
  for (let i = 0; i < sides; i++) {
    const point = (k: number, y: number) => [-1.5 + 4 * Math.cos(k / sides * Math.PI * 2), y, 4 + 4 * Math.sin(k / sides * Math.PI * 2)];
    body.quad(point(i + 1, WALL), point(i, WALL), point(i, DRUM_TOP - 1), point(i + 1, DRUM_TOP - 1), DRUM);
    glowQuad(parts, [point(i + 1, DRUM_TOP - 1), point(i, DRUM_TOP - 1), point(i, DRUM_TOP - .2), point(i + 1, DRUM_TOP - .2)], GLASS, WASH.glass);
    body.tri(point(i + 1, DRUM_TOP - .2), point(i, DRUM_TOP - .2), [-1.5, DRUM_TOP, 4], ROOF);
  }
  // Roof plant.
  body.box(6, 1.1, 3, 8, WALL + .55, -5, '#aeb3b4');

  // Entrance glass in the street face, and a band beside it.
  const front = (x0: number, x1: number, y0: number, y1: number, weight: number) => {
    const z = (x: number) => x < 1 ? 24 + (x + 14) / 15 + .12 : 25 - (x - 1) * 5 / 16.2 + .12;
    glowQuad(parts, [[x0, y0, z(x0)], [x1, y0, z(x1)], [x1, y1, z(x1)], [x0, y1, z(x0)]], GLASS, weight);
  };
  front(-2, 1, 0, 3.6, WASH.glass);
  front(1, 5, 0, 3.6, WASH.glass);
  front(-12, -4, 4.6, 6.4, WASH.glass);
  front(7, 14, 1.2, 3, WASH.glass * .6);
  if (!low) for (let x = -1.2; x < 5; x += 1.2) body.box(.1, 3.6, .1, x, 1.8, 25.3 - Math.max(0, x - 1) * .31, STEEL);
}

/** The two open black steel frames standing off the street face. */
function frames(parts: Parts) {
  const { body, low } = parts;
  for (const [x0, x1, top] of [[-15, -3, 9], [6, 18, 8.4]]) {
    const z = 28.5;
    for (const x of [x0, x1]) beam(body, [x, 0, z], [x, top, z], .35);
    for (const y of [3.4, top]) beam(body, [x0, y, z], [x1, y, z], .3);
    if (!low) {
      for (let x = x0 + 2.4; x < x1; x += 2.4) beam(body, [x, 3.4, z], [x, top, z], .12);
      beam(body, [x0, 1.4, z], [x1, 3.4, z], .14, '#7a2f27');
    }
  }
}

/**
 * The curved metal sails over the walkway along the north face: each starts narrow and low at the west
 * end and widens as it climbs east, carried by leaning steel portals.
 */
function sails(parts: Parts) {
  const { body, low } = parts;
  const spans = low ? 3 : 8, across = low ? 4 : 6;
  /** The sails' underside triangles, as drawn at this tier, for standing the supports against. */
  const undersides: number[][][] = [];
  for (const [drop, shift, reach] of [[0, 0, -24], [1.6, -3.2, -19]]) {
    const point = (i: number, j: number) => {
      const t = i / spans, u = j / across - .5, width = 1.2 + 11.8 * t;
      const x = 9 + (reach - 9) * t;
      // Cupped like a hull: the rolled edges ride 3 m above the keel at the high end.
      return [x, 4.2 - drop * .5 + (SAIL_TOP - 4.2 - drop) * t - (1 - (2 * u) ** 2) * 3 * t, 31 + shift * t + u * width];
    };
    for (let i = 0; i < spans; i++) {
      for (let j = 0; j < across; j++) {
        const q = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
        body.quad(q[0], q[3], q[2], q[1], SAIL);
        const under = q.map(([x, y, z]) => [x, y - .06, z]);
        glowQuad(parts, under, i % 2 ? SAIL : '#98a1a7', WASH.sail);
        undersides.push([under[0], under[1], under[2]], [under[0], under[2], under[3]]);
      }
      // Dark rolled edges.
      if (!low) for (const j of [0, across]) beam(body, point(i, j), point(i + 1, j), .28);
    }
  }
  // Leaning portals: a raking leg and a beam back to a post by the wall, headed by an upright pin
  // that runs through the lower sail and ends on the underside of the upper one.
  for (const x of [-18, -9, 0]) {
    const [lowest, highest = lowest] = heightsAt(undersides, x + .6, 32.5);
    const head = lowest - .25;
    beam(body, [x - 1.4, 0, 33.5], [x + .6, head, 32.5], .45);
    beam(body, [x + .6, head, 32.5], [x - 2, head - 2.6, 27], .35);
    beam(body, [x - 2, 0, 27], [x - 2, head - 2.6, 27], .25);
    beam(body, [x + .6, head - .2, 32.5], [x + .6, highest, 32.5], .25);
  }
}

/** The heights at which the vertical through (x, z) meets `triangles`, lowest first. */
function heightsAt(triangles: number[][][], x: number, z: number) {
  const heights: number[] = [];
  for (const [a, b, c] of triangles) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    const v = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
    const w = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
    if (v >= 0 && w >= 0 && v + w <= 1) heights.push(a[1] + v * (b[1] - a[1]) + w * (c[1] - a[1]));
  }
  return heights.sort((p, q) => p - q);
}

/** The flat slatted canopy reaching out to the pavement, the paving and the path lights. */
function walk(parts: Parts) {
  const { body, low } = parts;
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  flat(-24, 19, 24, 42, .04, PAVING);
  flat(-2, 7, 31, 41, 3.5, SAIL);
  glowQuad(parts, [[-2, 3.42, 31], [7, 3.42, 31], [7, 3.42, 41], [-2, 3.42, 41]], ROOF, WASH.canopy);
  for (const x of [-1.7, 6.7]) for (const z of [31.5, 40.5]) beam(body, [x, 0, z], [x, 3.5, z], .22);
  if (!low) for (let z = 31; z <= 41; z += 1.25) beam(body, [-2.1, 3.56, z], [7.1, 3.56, z], .12);
  for (const x of low ? [-15, -5] : [-19, -15, -10, -5, -1]) {
    glowQuad(parts, [[x - .25, .07, 31.8], [x - .25, .07, 32.3], [x + .25, .07, 32.3], [x + .25, .07, 31.8]], ROOF, WASH.lamp);
  }
}

/**
 * The Storyteller: a stag-headed figure on a log with a two-lamp staff, and three dogs listening. It sits
 * against the east slate wall. The exact spot is estimated.
 */
export const STORYTELLER_AT: P2 = [-16.4, 11];
function storyteller(parts: Parts) {
  const { body, low } = parts;
  const [x, z] = STORYTELLER_AT;
  const bar = (a: number[], b: number[], size: number, color = BRONZE) =>
    beam(body, [x + a[0], a[1], z + a[2]], [x + b[0], b[1], z + b[2]], size, color);
  bar([.1, .35, -.9], [.1, .35, .9], .7);
  for (const s of [-.25, .25]) {
    bar([0, .75, s], [-.75, .8, s], .22);
    bar([-.75, .8, s], [-.8, 0, s], .18);
  }
  bar([.05, .7, 0], [-.05, 1.75, 0], .55);
  bar([-.1, 1.75, 0], [-.25, 2.3, 0], .34);
  for (const s of [-1, 1]) {
    bar([-.15, 2.3, s * .1], [0, 2.95, s * .55], .07);
    if (!low) {
      bar([-.05, 2.65, s * .35], [-.35, 2.95, s * .45], .05);
      bar([0, 2.95, s * .55], [-.15, 3.25, s * .4], .05);
    }
  }
  // The staff forks into two lanterns.
  bar([-.75, 0, .1], [-.55, 2.6, .1], .09, PATINA);
  for (const s of [-1, 1]) {
    bar([-.55, 2.6, .1], [-.55, 3.5, .1 + s * .32], .07, PATINA);
    const lx = x - .55, lz = z + .1 + s * .32;
    for (const [dx, dz] of [[.16, 0], [0, .16], [-.16, 0], [0, -.16]]) {
      glow(parts, [lx + dx, 3.6, lz + dz], [lx - dz, 3.6, lz + dx], [lx, 4.05, lz], '#e6d7ae', WASH.lamp);
    }
  }
  for (const [dx, dz] of [[-2.6, -1.4], [-3, .5], [-1.9, 2]]) {
    bar([dx - .1, .25, dz], [dx + .45, .3, dz], .34);
    bar([dx - .1, .25, dz], [dx - .2, .8, dz], .26);
    if (!low) bar([dx - .2, .8, dz], [dx - .45, .85, dz], .16);
  }
}

export function createBuckheadLibrary(low: boolean) {
  const site: VBuilding = { id: 'lab:buckhead-library', h: null, floors: null, rings: [[...NORTH]] };
  const shell = localLandmarkShell([site], site, 'Buckhead Library', [0, 0], [1, 0], [], 0, 0)!;
  const parts: Parts = { body: shell.body, lit: shell.lights, wash: [], low };
  building(parts);
  frames(parts);
  sails(parts);
  walk(parts);
  storyteller(parts);
  const model = shell.finish('#000000', 0);
  const meshes = model.group.children as Mesh[];
  meshes.forEach(m => compactAttributes(m.geometry));
  const lit = meshes[1], night = { value: 0 };
  const weights = new Float16BufferAttribute(new Uint16Array(parts.wash.length), 1);
  parts.wash.forEach((weight, i) => weights.setX(i, weight));
  lit.geometry.setAttribute('aWash', weights);
  for (const material of [lit.material].flat()) material.dispose();
  lit.material = nightWash(new StaticLandmarkMaterial(), night);
  lit.material.side = DoubleSide;
  lit.castShadow = lit.receiveShadow = true;
  return { ...model, setNight(value: number) { night.value = value; } };
}

/** The distant stand-in: the two dark blocks, the drum and the rising sail. */
export function createBuckheadLibraryFar() {
  const b = new Builder();
  b.box(31, WALL, 34, 1.5, WALL / 2, 7.5, SLATE);
  b.box(19, WING_TOP, 46, 1.5, WING_TOP / 2, -32, METAL_ROOF);
  b.box(7, DRUM_TOP - WALL, 7, -1.5, (DRUM_TOP + WALL) / 2, 4, DRUM);
  b.quad([9, 4.2, 30.4], [9, 4.2, 31.6], [-24, SAIL_TOP, 37.5], [-24, SAIL_TOP, 24.5], SAIL);
  b.quad([9, 4.2, 31.6], [9, 4.2, 30.4], [-24, SAIL_TOP, 24.5], [-24, SAIL_TOP, 37.5], SAIL);
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'Buckhead Library (far)';
  group.add(mesh);
  return group;
}
