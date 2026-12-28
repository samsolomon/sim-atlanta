import { DoubleSide, Float16BufferAttribute, Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { labNightWash } from '../lab-night-wash';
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

/**
 * The compact slate block at the street, and the long reading wing behind it, following the outline of
 * OSM way 267772928 (the street face is within 1.5 m of it).
 */
const NORTH: P2[] = [[-15.1, -8.9], [-9.6, -9.5], [-9.5, -14.5], [15.3, -14.5], [17.3, 13.3], [14.6, 13.2], [14.6, 18.8],
  [17.2, 19.6], [1, 25], [-14, 24], [-11.8, -1.5]];
const WING: P2[] = [[-9.5, -14.5], [-9.5, -16.6], [-7.1, -16.8], [-7, -51.4], [10.7, -55.7], [10.7, -14.5]];
const WING_TOP = 6.2;

export const SLATE = '#7b828d', JOINT = '#646a75';
const ROOF = '#d8d9d6', ROOF_GLASS = '#cdd9e6';
const METAL_ROOF = '#9aa1a4', SOLAR = '#27364a', DRUM = '#c9cbc6', GLASS = '#3f5661';
const STEEL = '#25272a', SEAM = '#59636b', SAIL = '#a7b7c6', PAVING = '#b9b5ab', BRONZE = '#4a4038', PATINA = '#4f7265';

/** Night weights. Positive is amber; negative glows in the surface's own cool colour. */
export const WASH = { glass: 7, canopy: -.4, sail: -.45, path: -6, lantern: 8 };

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
    body.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], height, b[1]], [a[0], height, a[1]], SLATE);
  });
  for (const [i, j, k] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
    const p = (n: number) => [ring[n][0], height, ring[n][1]];
    body.tri(p(i), p(k), p(j), roof);
  }
}

/** The fine diagonal joints of the slate, ruled both ways across every wall. */
function joints(parts: Parts, ring: P2[], height: number) {
  const step = 1.4, width = .09;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length], out = [dir[1], -dir[0]];
    const at = (along: number, y: number) => [a[0] + dir[0] * along + out[0] * .04, y, a[1] + dir[1] * along + out[1] * .04];
    for (const slant of [1, -1]) {
      for (let c = -height; c < length + height; c += step) {
        // The line runs `along = c + slant * y`, kept to the wall's own rectangle.
        const ends = [0, height].map(y => c + slant * y);
        const from = Math.max(0, Math.min(...ends)), to = Math.min(length - width, Math.max(...ends));
        if (to - from < .3) continue;
        const y0 = (from - c) * slant, y1 = (to - c) * slant;
        parts.body.quad(at(from, y0), at(to, y1), at(to + width, y1), at(from + width, y0), JOINT);
      }
    }
  });
}

function building(parts: Parts) {
  const { body, low } = parts;
  block(parts, NORTH, WALL, ROOF);
  block(parts, WING, WING_TOP, METAL_ROOF);
  if (!low) {
    joints(parts, NORTH, WALL);
    joints(parts, WING, WING_TOP);
    for (let z = -50.6; z < -16; z += 2.6) body.box(17.7, .1, .12, 1.85, WING_TOP + .05, z, '#7d8488');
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
  for (const [x0, x1, top] of [[-13, -1, 9], [8, 18, 8.4]]) {
    const z = 26.4;
    for (const x of [x0, x1]) beam(body, [x, 0, z], [x, top, z], .35);
    for (const y of [3.4, top]) beam(body, [x0, y, z], [x1, y, z], .3);
    if (!low) {
      for (let x = x0 + 2.4; x < x1; x += 2.4) beam(body, [x, 3.4, z], [x, top, z], .12);
      beam(body, [x0, 1.4, z], [x1, 3.4, z], .14, '#7a2f27');
    }
  }
}

/**
 * The low point both sails fan out from, at the far end of the east frame, and their line on east
 * over the walk. Read from aerial imagery, where the frame roof runs straight from the entrance and
 * the outline only then flares; the north side is in shadow there, so allow a few metres.
 */
const APEX = [-13, 4.2, 27] as const;
const HEADING = 0;
/** Each sail: reach from the apex, its far edge's mean height, its spread and its swing to the wall. */
const SAILS = [
  { radius: 13.5, high: 11.4, spread: .82, swing: 0 },
  { radius: 11.5, high: 9, spread: .74, swing: -.16 },
];
/** The far edge rises this far in its middle, and the street side sits this far below the wall side. */
const ARCH = 1.2, ROLL = .8;
/** A plan point `r` metres along the sails' line. */
const along = (r: number): P2 => [APEX[0] - r * Math.cos(HEADING), APEX[2] + r * Math.sin(HEADING)];

/** A point on a sail: `t` from the low end (0) to the far edge (1), `u` across from wall to street. */
export function sailPoint(sail: number, t: number, u: number) {
  const { radius, high, spread, swing } = SAILS[sail];
  const r = 1.5 + (radius - 1.5) * t, angle = HEADING + swing + u * spread;
  return [
    APEX[0] - r * Math.cos(angle),
    APEX[1] + (high - APEX[1]) * t ** 1.5 + t * (ARCH * (1 - (2 * u) ** 2) - ROLL * u),
    APEX[2] + r * Math.sin(angle),
  ];
}

/** Where each portal's pin meets the sails, as plan positions. */
export const PINS: P2[] = [along(9.5), along(6.5), along(3.5)];

/**
 * The metal sails over the walkway along the north face: stiff panelled fans, narrow at the low west
 * end and widest where they climb to the east, carried by leaning steel portals.
 */
function sails(parts: Parts) {
  const { body, low } = parts;
  const spans = low ? 3 : 8, across = low ? 4 : 6;
  /** The sails' underside triangles, as drawn at this tier, for standing the supports against. */
  const undersides: number[][][] = [];
  const below = (p: number[], by: number) => [p[0], p[1] - by, p[2]];
  for (const sail of [0, 1]) {
    const point = (i: number, j: number) => sailPoint(sail, i / spans, j / across - .5);
    for (let i = 0; i < spans; i++) {
      for (let j = 0; j < across; j++) {
        const q = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
        body.quad(q[0], q[1], q[2], q[3], SAIL);
        const under = q.map(p => below(p, .06));
        glowQuad(parts, under, i % 2 ? SAIL : '#96a6b6', WASH.sail);
        undersides.push([under[0], under[1], under[2]], [under[0], under[2], under[3]]);
        // A fine seam along the panel's far side, seen from below.
        if (!low && i < spans - 1) {
          const t = (i + 1) / spans, d = .12 / (SAILS[sail].radius - 1.5);
          const u0 = j / across - .5, u1 = (j + 1) / across - .5;
          body.quad(below(sailPoint(sail, t - d, u0), .11), below(sailPoint(sail, t - d, u1), .11),
            below(sailPoint(sail, t + d, u1), .11), below(sailPoint(sail, t + d, u0), .11), SEAM);
        }
      }
      // Dark rolled edges.
      if (!low) for (const j of [0, across]) beam(body, point(i, j), point(i + 1, j), .28);
    }
  }
  // The two mast ends that stand proud of the upper sail's far edge.
  if (!low) for (const u of [-.48, -.12]) beam(body, sailPoint(0, .98, u), sailPoint(0, 1.03, u), .45);
  // Leaning portals: a raking leg and a beam back to a post by the wall, headed by an upright pin
  // that runs through the lower sail and ends on the underside of the upper one.
  for (const [x, z] of PINS) {
    const heights = heightsAt(undersides, x, z);
    const lowest = heights[0], highest = heights[heights.length - 1];
    const head = lowest - .25;
    beam(body, [x - 2, 0, z + 1], [x, head, z], .45);
    beam(body, [x, head, z], [x - 2.6, Math.max(1.6, head - 2.6), 25], .35);
    beam(body, [x - 2.6, 0, 25], [x - 2.6, Math.max(1.6, head - 2.6), 25], .25);
    beam(body, [x, head - .2, z], [x, highest, z], .25);
  }
}

/** The heights at which the vertical through (x, z) meets `triangles`, lowest first. */
function heightsAt(triangles: number[][][], x: number, z: number) {
  const heights: number[] = [];
  for (const [a, b, c] of triangles) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    const v = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
    const w = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
    // A support on a panel seam counts as under it.
    if (v >= -1e-9 && w >= -1e-9 && v + w <= 1 + 1e-9) heights.push(a[1] + v * (b[1] - a[1]) + w * (c[1] - a[1]));
  }
  return heights.sort((p, q) => p - q);
}

/**
 * The glazed entrance canopy, from the door out to the street: two leaves rising from a central
 * valley, the V of the street photographs. Its line and length are from aerial imagery; its width
 * and heights are fitted to the photographs.
 */
export const CANOPY = { x: 3.2, half: 4.5, from: 24.4, to: 39.4, valley: 3.6, wing: 5.2 };
function walk(parts: Parts) {
  const { body, low } = parts;
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  flat(-28, 19, 22, 41, .04, PAVING);
  const { x, half, from, to, valley, wing } = CANOPY;
  for (const side of [-1, 1]) {
    const edge = x + side * half;
    const leaf = [[x, valley, from], [x, valley, to], [edge, wing, to], [edge, wing, from]];
    const top = side < 0 ? [leaf[3], leaf[2], leaf[1], leaf[0]] : leaf;
    body.quad(top[0], top[1], top[2], top[3], SAIL);
    glowQuad(parts, leaf.map(([px, py, pz]) => [px, py - .07, pz]), ROOF_GLASS, WASH.canopy);
    // Glazing bars across each leaf.
    if (!low) for (let z = from; z <= to; z += 1.25) beam(body, [x, valley + .05, z], [edge, wing + .05, z], .1);
  }
  for (const z of [30.5, 38]) beam(body, [x, 0, z], [x, valley, z], .3);
  if (!low) beam(body, [x, valley - .1, from], [x, valley - .1, to], .18);
  // Ground lamps beside the walk under the sails.
  for (const r of low ? [4, 10] : [2, 4.5, 7, 9.5, 12]) {
    const [px, pz] = along(r);
    glowQuad(parts, [[px - .25, .07, pz - 2.6], [px - .25, .07, pz - 2.1], [px + .25, .07, pz - 2.1], [px + .25, .07, pz - 2.6]], '#cfe0f0', WASH.path);
  }
}

/**
 * The Storyteller: a stag-headed figure on a log with a two-lamp staff, and three dogs listening. It sits
 * against the east slate wall. The exact spot is estimated.
 */
export const STORYTELLER_AT: P2 = [-15.4, 11];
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
      glow(parts, [lx + dx, 3.6, lz + dz], [lx - dz, 3.6, lz + dx], [lx, 4.05, lz], '#e6d7ae', WASH.lantern);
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
  lit.material = labNightWash(new StaticLandmarkMaterial(), night);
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
  const [w, x, y, z] = [sailPoint(0, 0, -.5), sailPoint(0, 1, -.5), sailPoint(0, 1, .5), sailPoint(0, 0, .5)];
  b.quad(w, x, y, z, SAIL);
  b.quad(z, y, x, w, SAIL);
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'Buckhead Library (far)';
  group.add(mesh);
  return group;
}
