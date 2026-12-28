import { Float16BufferAttribute, Group, Mesh } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { labNightWash } from '../lab-night-wash';
import { Builder, compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: +x runs west-southwest along the front, +z out toward West Paces Ferry Road
 * (north-northeast). `origin` and `axis` are in east/south metres from the centroid of the outline of
 * OSM way 536844677 (33.839793, -84.382648).
 */
export const REGIS_FRAME = { origin: [6, -14.8] as P2, axis: [-.926, -.378] as P2 };
export const EAVE = 83;
export const RIDGE = 90;
export const CHIMNEY_TOP = 94;

const HALF = 32, CENTRE = 16;
const BASE_TOP = 26, SHAFT_TOP = 71;
const STONE = '#d9d2c3', TRIM = '#eee9dc', GLASS = '#46525f', SLATE = '#5c7b80', ROOF = '#8b9396';
const WING_ROOF = '#6f978f', PAVING = '#bdb7aa', WATER = '#5f98a8', HEDGE = '#557245', METAL = '#3a3d42';

/** Night weights. Negative glows in the stone's own pale colour (warm white); positive is amber. */
export const WASH = { shaftFoot: -.31, shaftTop: -.22, base: -.62, baseTop: -.36, crown: -.95, lit: 15, dark: 0, canopy: -.8 };

/** The tower plan: two end pavilions standing 2 m proud of the middle, front and back. */
const PLAN: P2[] = [
  [-HALF, 12], [-CENTRE, 12], [-CENTRE, 10], [CENTRE, 10], [CENTRE, 12], [HALF, 12],
  [HALF, -12], [CENTRE, -12], [CENTRE, -10], [-CENTRE, -10], [-CENTRE, -12], [-HALF, -12],
];

/** A flat wall to hang windows on: runs from `a` for `length`, facing outward. */
interface Face { a: P2; dir: P2; out: P2; length: number }
const face = (a: P2, b: P2): Face => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir: P2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  return { a, dir, out: [-dir[1], dir[0]], length };
};
const at = (f: Face, along: number, y: number, out: number) =>
  [f.a[0] + f.dir[0] * along + f.out[0] * out, y, f.a[1] + f.dir[1] * along + f.out[1] * out];

// PLAN runs clockwise seen from above, so each edge's left-hand normal points out.
const EDGES = PLAN.map((p, i) => face(p, PLAN[(i + 1) % PLAN.length]));

interface Parts { body: Builder; lit: Builder; wash: number[]; low: boolean }

/** A quad on the lit mesh, weighted at night; `upper` fades it toward its last two corners. */
function glow(parts: Parts, corners: number[][], color: string, weight: number, upper = weight) {
  parts.lit.quad(corners[0], corners[1], corners[2], corners[3], color);
  parts.wash.push(weight, weight, upper, weight, upper, upper);
}

/** A rectangle on a face, `out` metres proud of it. */
function panel(parts: Parts, f: Face, from: number, to: number, y0: number, y1: number, color: string, weight: number, out = .08, upper = weight) {
  glow(parts, [at(f, from, y0, out), at(f, to, y0, out), at(f, to, y1, out), at(f, from, y1, out)], color, weight, upper);
}

/** A round head over a window. */
function arch(parts: Parts, f: Face, from: number, to: number, spring: number, color: string, weight: number) {
  const middle = (from + to) / 2, r = (to - from) / 2, sides = parts.low ? 3 : 8;
  for (let i = 0; i < sides; i++) {
    const point = (k: number) => at(f, middle - r * Math.cos(k / sides * Math.PI), spring + r * Math.sin(k / sides * Math.PI), .08);
    parts.lit.tri(at(f, middle, spring, .08), point(i), point(i + 1), color);
    for (let j = 0; j < 3; j++) parts.wash.push(weight);
  }
}

/** A chimney stack rising out of the roof: four sides and a cap, with no buried underside. */
function chimney(body: Builder, x: number, z: number, width: number, depth: number) {
  const x0 = x - width / 2, x1 = x + width / 2, z0 = z - depth / 2, z1 = z + depth / 2, y0 = RIDGE - 2, y1 = CHIMNEY_TOP;
  body.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], TRIM);
  body.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], TRIM);
  body.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], TRIM);
  body.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], TRIM);
  body.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], TRIM);
}

function tower(parts: Parts) {
  const { body, low } = parts;
  const random = rng(8826);
  const window = () => random() < .62 ? WASH.lit : WASH.dark;
  for (const [i, f] of EDGES.entries()) {
    // The base uplight fades out up its own wall and on into the dim shaft.
    for (const [y0, y1, foot, head] of [
      [0, BASE_TOP, WASH.base, WASH.baseTop], [BASE_TOP, SHAFT_TOP, WASH.shaftFoot, WASH.shaftTop], [SHAFT_TOP, EAVE, WASH.crown, WASH.crown],
    ]) {
      panel(parts, f, 0, f.length, y0, y1, STONE, foot, 0, head);
    }
    // Cornices: over the base, under the crown and at the eaves.
    if (f.length < 3) continue;
    for (const y of [BASE_TOP, SHAFT_TOP, EAVE - .9]) panel(parts, f, -.3, f.length + .3, y, y + .9, TRIM, y === BASE_TOP ? WASH.baseTop : WASH.shaftTop, .3);

    const centre = i === 2 || i === 8;
    const bays = centre ? (low ? 6 : 9) : Math.max(1, Math.round(f.length / (low ? 5.4 : 3.6)));
    const bay = f.length / bays, half = low ? .9 : .7;
    for (let k = 0; k < bays; k++) {
      const x = (k + .5) * bay;
      if (low) {
        // Bay-wide strips in three lengths, each lit or dark.
        for (const [y0, y1] of [[11, 25], [28, 48.5], [50, 69.5]]) panel(parts, f, x - half, x + half, y0, y1, GLASS, window() * .8);
      } else {
        for (let y = 11; y < 69; y += 3.2) {
          if (y > 24 && y < 28) continue;
          panel(parts, f, x - half, x + half, y, y + 2.1, GLASS, window());
        }
      }
    }
    // The crown: three great arches in the middle, two storeys of small arched windows beside them.
    if (centre) {
      for (let k = 0; k < 3; k++) {
        const x = f.length / 2 + (k - 1) * 9.4;
        panel(parts, f, x - 3.6, x + 3.6, 73, 77.5, GLASS, WASH.lit);
        arch(parts, f, x - 3.6, x + 3.6, 77.5, GLASS, WASH.lit);
      }
    } else {
      const small = Math.max(1, Math.round(f.length / 5.4));
      for (let k = 0; k < small; k++) {
        const x = (k + .5) * f.length / small;
        panel(parts, f, x - 1, x + 1, 73, 75.6, GLASS, window());
        // The upper pane and its arched head are one opening, so one light.
        const upper = window();
        panel(parts, f, x - 1, x + 1, 77, 79.4, GLASS, upper);
        arch(parts, f, x - 1, x + 1, 79.4, GLASS, upper);
      }
    }
    // Tall arched windows at the lobby floors.
    const arches = centre ? 3 : f.length > 10 ? 2 : 0;
    for (let k = 0; k < arches; k++) {
      const x = f.length / 2 + (k - (arches - 1) / 2) * (centre ? 9.4 : 7);
      panel(parts, f, x - 2, x + 2, 1.2, 6.8, GLASS, WASH.lit);
      arch(parts, f, x - 2, x + 2, 6.8, GLASS, WASH.lit);
    }
  }

  // The slate mansard: sloped sides up to a flat ridge.
  const inset = ([x, z]: P2): P2 => [x - Math.sign(x) * 2.2, z - Math.sign(z) * 3.5];
  const outer: P2[] = [[-HALF, 12], [HALF, 12], [HALF, -12], [-HALF, -12]], top = outer.map(inset);
  outer.forEach((a, i) => {
    const j = (i + 1) % 4, b = outer[j];
    body.quad([a[0], EAVE, a[1]], [b[0], EAVE, b[1]], [top[j][0], RIDGE, top[j][1]], [top[i][0], RIDGE, top[i][1]], SLATE);
  });
  body.quad([top[0][0], RIDGE, top[0][1]], [top[1][0], RIDGE, top[1][1]], [top[2][0], RIDGE, top[2][1]], [top[3][0], RIDGE, top[3][1]], ROOF);

  // Dormers: a round-headed one over each pavilion and three small ones between.
  for (const side of [1, -1]) {
    for (const [x, half, height] of [[-24, 2.6, 4], [-9.4, 1.3, 2.4], [0, 1.3, 2.4], [9.4, 1.3, 2.4], [24, 2.6, 4]]) {
      // At Low the three small dormers are on the street side only.
      if (parts.low && side < 0 && half < 2) continue;
      const z = side * 11.6, f = side > 0 ? face([x - half, z], [x + half, z]) : face([x + half, z], [x - half, z]);
      panel(parts, f, 0, 2 * half, EAVE, EAVE + height, STONE, WASH.crown, 0);
      const peak = EAVE + height + half * .8, back = side * (11.6 - 3.2);
      body.tri(at(f, 0, EAVE + height, 0), at(f, 2 * half, EAVE + height, 0), at(f, half, peak, 0), TRIM);
      // Cheeks close each side, from the front back to where the main slope (2 m up per metre in)
      // reaches the dormer's eave.
      for (const end of [-1, 1]) {
        const edge = x + end * half;
        const foot = [edge, EAVE + .8, z], eave = [edge, EAVE + height, z], rear = [edge, EAVE + height, side * (12 - height / 2)];
        if (end * side < 0) body.tri(foot, eave, rear, STONE);
        else body.tri(foot, rear, eave, STONE);
      }
      for (const end of [x - half, x + half]) {
        body.quad([end, EAVE + height, z], [x, peak, z], [x, peak, back], [end, EAVE + height, back], SLATE);
      }
      if (!parts.low || half > 2) panel(parts, f, half * .5, half * 1.5, EAVE + .8, EAVE + height - .3, GLASS, WASH.lit);
    }
  }
  for (const x of [-28, -18, 18, 28]) {
    for (const z of low ? [0] : [-4, 4]) chimney(body, x, z, low ? 2.4 : 2, low ? 5 : 2);
  }
}

/** The motor court portico in front, and the two low wings around the pool behind. */
function grounds(parts: Parts) {
  const { body, low } = parts;
  /** A box standing on `y`. */
  const stand = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) =>
    body.box(w, h, d, x, y + h / 2, z, color);
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);

  // Portico: a flat stone roof on columns, lit underneath.
  const roof: P2[] = [[-7, 22], [7, 22], [7, 10], [-7, 10]];
  roof.forEach((p, i) => {
    const f = face(p, roof[(i + 1) % 4]);
    panel(parts, f, 0, f.length, 6, 8, TRIM, WASH.crown, 0);
  });
  flat(-7, 7, 10, 22, 8, ROOF);
  glow(parts, [[-7, 6, 10], [7, 6, 10], [7, 6, 22], [-7, 6, 22]], TRIM, WASH.canopy);
  for (const x of low ? [-6, 6] : [-6.2, -3.6, 3.6, 6.2]) stand(.8, 6, .8, x, 0, 21, TRIM);

  // Low wings with green hipped roofs, flanking the pool deck.
  for (const [x0, x1] of [[22, 34], [-32, -19]]) {
    const ring: P2[] = [[x0, -12], [x1, -12], [x1, -48], [x0, -48]];
    ring.forEach((p, i) => {
      const f = face(p, ring[(i + 1) % 4]);
      panel(parts, f, 0, f.length, 0, 10, STONE, WASH.shaftTop, 0);
      if (i === 0) return;
      const bays = low ? 1 : Math.floor(f.length / 4);
      for (let k = 0; k < bays; k++) {
        const from = f.length * k / bays + 1, to = f.length * (k + 1) / bays - 1;
        for (const y of low ? [4] : [1.5, 6]) panel(parts, f, from, to, y, y + 2.4, GLASS, low || k % 3 ? WASH.lit * .6 : WASH.dark);
      }
    });
    const mx = (x0 + x1) / 2;
    body.quad([x0, 10, -12], [mx, 14, -16], [mx, 14, -44], [x0, 10, -48], WING_ROOF);
    body.quad([x1, 10, -48], [mx, 14, -44], [mx, 14, -16], [x1, 10, -12], WING_ROOF);
    body.tri([x1, 10, -12], [mx, 14, -16], [x0, 10, -12], WING_ROOF);
    body.tri([x0, 10, -48], [mx, 14, -44], [x1, 10, -48], WING_ROOF);
  }
  flat(-19, 22, -46, -12, .06, PAVING);
  flat(-6, 6, -38, -24, .1, WATER);

  // Motor court: paving, the fountain basin and clipped hedges.
  flat(-24, 24, 12, 44, .05, PAVING);
  // Low has no basin, so its water lies flush with the paving.
  flat(-4, 4, 30, 35, low ? .08 : .5, WATER);
  if (!low) {
    for (const [z, half] of [[35, 5], [30, 4]]) stand(2 * half, .6, .5, 0, 0, z, TRIM);
    // The basin's sides, from end rim to end rim.
    for (const x of [-4, 4]) stand(.5, .6, 5.5, x, 0, 32.5, TRIM);
    stand(2.4, 1.6, 2.4, 0, 0, 32.5, TRIM);
    for (const x of [-15, 15]) {
      for (let k = 0; k < 4; k++) stand(9, .8, 1.1, x, 0, 27 + k * 3.4, HEDGE);
    }
    for (const x of [-10, 10]) stand(.25, 4.5, .25, x, 0, 23, METAL);
  }
}

export function createStRegis(low: boolean) {
  const site: VBuilding = { id: 'lab:st-regis', h: null, floors: null, rings: [[...PLAN]] };
  const shell = localLandmarkShell([site], site, 'The St. Regis Atlanta', [0, 0], [1, 0], [], 0, 0)!;
  const parts: Parts = { body: shell.body, lit: shell.lights, wash: [], low };
  tower(parts);
  grounds(parts);
  const model = shell.finish('#000000', 0);
  const meshes = model.group.children as Mesh[];
  meshes.forEach(m => compactAttributes(m.geometry));
  // The lit mesh takes the City's night wash: per-vertex weights in place of one glow strength.
  const lit = meshes[1], night = { value: 0 };
  const weights = new Float16BufferAttribute(new Uint16Array(parts.wash.length), 1);
  parts.wash.forEach((weight, i) => weights.setX(i, weight));
  lit.geometry.setAttribute('aWash', weights);
  for (const material of [lit.material].flat()) material.dispose();
  lit.material = labNightWash(new StaticLandmarkMaterial(), night);
  lit.castShadow = lit.receiveShadow = true;
  return { ...model, setNight(value: number) { night.value = value; } };
}

/** The distant stand-in: the pale tower, its dark crown roof and chimney pairs. */
export function createStRegisFar() {
  const b = new Builder();
  const ring: P2[] = [[-HALF, 12], [HALF, 12], [HALF, -12], [-HALF, -12]];
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % 4];
    for (const [y0, y1, color] of [[0, BASE_TOP, STONE], [BASE_TOP, SHAFT_TOP, '#c4bfb4'], [SHAFT_TOP, EAVE, STONE]] as const) {
      b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], color);
    }
  });
  // The mansard, from the full walls at the eaves to the inset ridge.
  const top = ring.map(([x, z]): P2 => [x - Math.sign(x) * 2.2, z - Math.sign(z) * 3.5]);
  ring.forEach((a, i) => {
    const j = (i + 1) % 4, c = ring[j];
    b.quad([a[0], EAVE, a[1]], [c[0], EAVE, c[1]], [top[j][0], RIDGE, top[j][1]], [top[i][0], RIDGE, top[i][1]], SLATE);
  });
  b.quad([top[0][0], RIDGE, top[0][1]], [top[1][0], RIDGE, top[1][1]], [top[2][0], RIDGE, top[2][1]], [top[3][0], RIDGE, top[3][1]], SLATE);
  for (const x of [-24, 24]) b.box(4, CHIMNEY_TOP - RIDGE, 6, x, (CHIMNEY_TOP + RIDGE) / 2, 0, TRIM);
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'The St. Regis Atlanta (far)';
  group.add(mesh);
  return group;
}
