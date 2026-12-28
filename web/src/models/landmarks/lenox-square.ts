import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshLambertMaterial, Quaternion, Vector3,
} from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { surfaces } from '../../materials';
import { Builder, compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Lenox Square, 3393 Peachtree Road. Local +u runs east-northeast, +v south-southeast along the
 * mall spine. Place with this origin and axis (axis is +u as east, south). Heights are metres above
 * `datumNavd88`. See docs/handoffs/sonnet-malls-lenox.md for sources and for what is estimated.
 */
export const LENOX_FRAME = { lat: 33.84636, lon: -84.36256, axis: [.8746, -.4848] as P2, datumNavd88: 289.5 };

// Bare-earth 3DEP ground, metres above the datum: u = -240..240 and v = -270..270, 60 m apart.
const GROUND = [
  [8.5, 3, 7.5, 7.5, 7.6, 7.7, 8.5, 8.8, 10.1], [5.3, 1.6, 3, 5.5, 6, 6, 6.1, 6.6, 9.2],
  [.7, -.8, 1.9, 4.3, 5.1, 6, 4.2, 6.3, 9], [-.8, -3.2, 4, 4.9, 4.9, .3, .1, 6.8, 9],
  [-4, -4, -.1, 1.2, .4, .4, .3, 5.3, 8.3], [-7.7, -3.4, -1.5, -1.1, -.3, .4, 0, .9, 3.3],
  [-9.1, .2, -.7, -1.1, 0, .4, -1.3, 5.4, -.1], [-10.7, -11.2, -1.6, -2.2, -.4, -2.3, -5.4, 0, .9],
  [-12.4, -13.3, -3.7, -4.4, -3.9, -3.8, -3.5, -.3, .9], [-12.4, -9.5, -5.7, -6.6, -5.8, -4.8, -4.7, -2.5, -.8],
];
export function lenoxGround(u: number, v: number) {
  const x = Math.min(7.999, Math.max(0, (u + 240) / 60)), z = Math.min(8.999, Math.max(0, (v + 270) / 60));
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j;
  return (GROUND[j][i] * (1 - a) + GROUND[j][i + 1] * a) * (1 - b)
    + (GROUND[j + 1][i] * (1 - a) + GROUND[j + 1][i + 1] * a) * b;
}

const rect = (u0: number, v0: number, u1: number, v1: number): P2[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

const cream = '#cdc7b5', creamAlt = '#c5bfae', weathered = '#aeaa9f', gravel = '#8f8d86', white = '#e6e5de';
const stucco = '#c9bea6', travertine = '#d6ceba', tan = '#c4b196', deckTop = '#9b9890';
const storefront = ['#45606c', '#52707c', '#3d5560'];

type Block = { plan: P2[]; top: number; wall: string; roof: string; kind?: 'glazed' | 'blank' | 'band' };
/** Roof heights are 3DEP return medians. The octagon and the chamfer follow the aerial. */
export const LENOX_BLOCKS: Block[] = [
  { plan: rect(-22, -202, 97, -147), top: 17.7, wall: stucco, roof: cream, kind: 'glazed' },
  { plan: rect(-22, -147, 45, -80), top: 19.3, wall: stucco, roof: cream, kind: 'band' },
  { plan: rect(-22, -80, 82, 70), top: 19.2, wall: stucco, roof: cream, kind: 'band' },
  { plan: rect(-19, 70, 83, 101), top: 19, wall: stucco, roof: creamAlt, kind: 'blank' },
  { plan: rect(45, -146, 101, -80), top: 21.5, wall: tan, roof: weathered, kind: 'blank' },
  { plan: rect(101, -197, 160, -79), top: 21.6, wall: tan, roof: '#c6c3b8', kind: 'band' },
  { plan: rect(-94, -94, -22, 0), top: 20.1, wall: stucco, roof: '#d2ccb6', kind: 'glazed' },
  { plan: rect(-158, -92, -94, -8), top: 17.6, wall: travertine, roof: gravel, kind: 'blank' },
  { plan: rect(-85, 70, 10, 131), top: 15.7, wall: stucco, roof: white, kind: 'band' },
  { plan: [[-88, 131], [3, 131], [3, 167], [-70, 167], [-88, 150]], top: 11, wall: stucco, roof: '#54575a', kind: 'glazed' },
  { plan: rect(10, 101, 99, 178), top: 11.4, wall: stucco, roof: '#cdc8b8', kind: 'band' },
  { plan: rect(26, 178, 105, 206), top: 11.1, wall: stucco, roof: '#bdb7a6', kind: 'glazed' },
  { plan: rect(103, 182, 188, 234), top: 15.6, wall: tan, roof: '#9a968b', kind: 'band' },
];
export const LENOX_DECKS = [
  { plan: rect(94, -66, 232, 70), top: 12.3 },
  { plan: rect(94, 70, 210, 104), top: 12.3 },
  { plan: rect(100, 106, 196, 170), top: 5.8 },
  { plan: rect(-166, 3, -42, 135), top: 5.2 },
  { plan: rect(-100, 167, 14, 250), top: 4.7 },
];
// Open ramp slots seen in the aerial, cut into the deck tops as dark strips.
const ramps = [rect(112, 4, 152, 17), rect(174, 4, 214, 17), rect(-150, 66, -100, 79), rect(-150, 118, -100, 132), rect(-24, 184, -6, 234)];

const lowestGround = (plan: P2[]) => Math.min(...plan.map(([u, v]) => lenoxGround(u, v))) - 1.2;

/** Two roof slopes and the two gable ends of the glazed spine, split into the aerial's four runs. */
function spine(body: Builder, low: boolean) {
  const centre = 27, half = 9, eave = 19.3, ridge = 23.2;
  const runs: [number, number, string][] = [
    [-198, -147, '#91a99c'], [-147, -80, '#48655f'], [-80, 32, '#6f8c7f'], [32, 88, '#48665f'],
  ];
  for (const [a, b, colour] of runs) {
    for (const side of [-1, 1]) {
      const edge = centre + side * half;
      const slope = (v: number) => [[edge, eave, v], [centre, ridge, v]];
      const [p0, p1] = slope(a), [q0, q1] = slope(b);
      body.quad(p0, p1, q1, q0, colour);
      const step = low ? 16 : 6;
      for (let v = a + step / 2; v < b - 1; v += step) {
        const [r0, r1] = slope(v), [s0, s1] = slope(v + .55);
        const up = (p: number[]) => [p[0], p[1] + .07, p[2]];
        body.quad(up(r0), up(r1), up(s1), up(s0), '#b9c4ba');
      }
    }
    for (const v of [a, b]) body.tri([centre - half, eave, v], [centre + half, eave, v], [centre, ridge, v], '#c6c4b4');
  }
}

/** Single-stroke capitals in a 4 x 6 cell, for the building's own name over its north entrance. */
const STROKES: Record<string, number[][]> = {
  L: [[0, 6, 0, 0], [0, 0, 4, 0]], E: [[4, 6, 0, 6], [0, 6, 0, 0], [0, 0, 4, 0], [0, 3, 3, 3]],
  N: [[0, 0, 0, 6], [0, 6, 4, 0], [4, 0, 4, 6]], O: [[0, 0, 4, 0], [4, 0, 4, 6], [4, 6, 0, 6], [0, 6, 0, 0]],
  X: [[0, 0, 4, 6], [0, 6, 4, 0]], S: [[4, 6, 0, 6], [0, 6, 0, 3], [0, 3, 4, 3], [4, 3, 4, 0], [4, 0, 0, 0]],
  Q: [[0, 0, 4, 0], [4, 0, 4, 6], [4, 6, 0, 6], [0, 6, 0, 0], [2.5, 1.8, 4.5, -.4]],
  U: [[0, 6, 0, 0], [0, 0, 4, 0], [4, 0, 4, 6]], A: [[0, 0, 2, 6], [2, 6, 4, 0], [1, 2.5, 3, 2.5]],
  R: [[0, 0, 0, 6], [0, 6, 4, 6], [4, 6, 4, 3], [4, 3, 0, 3], [1.5, 3, 4, 0]],
};
function lettering(body: Builder, text: string, centre: number, y: number, v: number, colour: string) {
  const scale = .34, advance = 5.6 * scale, width = text.length * advance - 1.6 * scale;
  let cursor = centre + width / 2; // Read from the north, so the text runs from +u to -u.
  for (const ch of text) {
    for (const [x0, y0, x1, y1] of STROKES[ch] ?? []) {
      const a = [cursor - x0 * scale, y + y0 * scale], b = [cursor - x1 * scale, y + y1 * scale];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]), w = .17;
      const nx = -(b[1] - a[1]) / length * w, ny = (b[0] - a[0]) / length * w;
      body.quad([a[0] + nx, a[1] + ny, v], [b[0] + nx, b[1] + ny, v], [b[0] - nx, b[1] - ny, v],
        [a[0] - nx, a[1] - ny, v], colour);
    }
    cursor -= advance;
  }
}

/** The north entrance: a pale stone frame with a dished top around a tall glass wall. */
function portal(body: Builder, lights: Builder, low: boolean) {
  const centre = 27, half = 13, front = -206, back = -202, pier = 3.4;
  const base = lenoxGround(centre, -205) - .6;
  const top = (t: number) => 26 - 1.5 * (1 - t * t);       // t = -1..1 across the frame
  const glassTop = (t: number) => 20.8 - 1.4 * (1 - t * t);
  const segments = low ? 6 : 10;
  const stone = '#d8d5cb';
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments * 2 - 1, t1 = (i + 1) / segments * 2 - 1;
    const u0 = centre + t0 * half, u1 = centre + t1 * half;
    const inner = half - pier;
    const g0 = centre + t0 * inner, g1 = centre + t1 * inner;
    lights.quad([u0, glassTop(t0), front], [u0, top(t0), front], [u1, top(t1), front], [u1, glassTop(t1), front], stone);
    body.quad([u0, top(t0), front], [u0, top(t0), back], [u1, top(t1), back], [u1, top(t1), front], '#aaa79d');
    lights.quad([g0, base, front + .7], [g0, glassTop(t0 * inner / half), front + .7],
      [g1, glassTop(t1 * inner / half), front + .7], [g1, base, front + .7], '#62808a');
  }
  for (const side of [-1, 1]) {
    const outer = centre + side * half, inner = centre + side * (half - pier);
    lights.quad([outer, base, front], [outer, top(side), front], [inner, glassTop(side * (1 - pier / half)), front],
      [inner, base, front], stone);
    body.quad([outer, base, front], [outer, top(side), front], [outer, top(side), back], [outer, base, back], '#bcb9ae');
  }
  const mullions = low ? 4 : 9;
  for (let i = 1; i < mullions; i++) {
    const t = (i / mullions * 2 - 1) * (half - pier) / half;
    body.box(.22, glassTop(t) - base, .2, centre + t * half, (glassTop(t) + base) / 2, front + .55, '#d6dbd8');
  }
  for (const y of low ? [8] : [5.2, 10.4, 15.6]) body.box((half - pier) * 2, .22, .2, centre, y, front + .5, '#d6dbd8');
  body.box((half - pier) * 2 + 1.6, .4, 4, centre, base + 5, front - 1.2, '#d8d8d0'); // entrance canopy
  lettering(body, 'LENOX SQUARE', centre, 21.7, front - .06, '#2e3234');
  // Dark glazed pavilion west of the portal and the screened wall east of it, as photographed.
  body.box(17, 12.5, 3.2, 5.3, base + 6.25, -203.6, '#2c383d');
  lights.quad([-2.5, base + .6, -205.25], [-2.5, base + 9.5, -205.25], [13, base + 9.5, -205.25], [13, base + .6, -205.25], '#8aa0a2');
  body.box(19, .7, 4.4, 5.3, base + 12.8, -204, '#cfcbbd');
  body.box(22, 8, .4, 54, base + 9, -202.3, '#6c706f');
}

function octagonCrown(body: Builder, lights: Builder) {
  const at = (i: number, r: number, y: number) => {
    const a = (i + .5) * Math.PI / 4;
    return [53 + Math.cos(a) * r, y, 134 + Math.sin(a) * r];
  };
  for (let i = 0; i < 8; i++) {
    body.quad(at(i, 17, 11.4), at(i, 17, 13.4), at(i + 1, 17, 13.4), at(i + 1, 17, 11.4), '#bdb6a2');
    body.tri(at(i, 17, 13.4), [53, 16.2, 134], at(i + 1, 17, 13.4), i % 2 ? '#e2dfd4' : '#d4d1c6');
    lights.quad(at(i, 17.06, 11.9), at(i, 17.06, 12.9), at(i + .82, 17.06, 12.9), at(i + .82, 17.06, 11.9), '#64767a');
  }
}

/** Slab edges over dark voids, then the pale parking deck on top. */
function deck(body: Builder, lights: Builder, plan: P2[], top: number) {
  const base = lowestGround(plan);
  const [u0, v0] = plan[0], [u1, v1] = plan[2];
  const ring = (lo: number, hi: number, colour: string, out: number, batch = body) => {
    const p = rect(u0 - out, v0 - out, u1 + out, v1 + out);
    for (let i = 0; i < 4; i++) {
      const [a, b] = p[i], [c, d] = p[(i + 1) % 4];
      batch.quad([a, lo, b], [a, hi, b], [c, hi, d], [c, lo, d], colour);
    }
  };
  ring(base, top, '#3d4042', 0);
  for (let y = top - .55; y > base + 1; y -= 3.1) {
    ring(y, y + .9, '#aeaa9e', .12);
    ring(y - .5, y - .15, '#8c9090', .03, lights); // the lit ceiling seen through each open level
  }
  ring(top - .1, top + 1, '#bab6aa', .2);
  body.quad([u0, top, v0], [u0, top, v1], [u1, top, v1], [u1, top, v0], deckTop);
  // Worn drive aisles run across the deck between the rows of bays.
  for (let v = v0 + 10; v < v1 - 6; v += 17) {
    body.quad([u0 + 4, top + .03, v], [u0 + 4, top + .03, v + 6], [u1 - 4, top + .03, v + 6], [u1 - 4, top + .03, v], '#87847d');
  }
}

/** A six-box massing for distance, under 100 triangles. */
export function lenoxFarForm() {
  const body = new Builder();
  const boxes: [number, number, number, number, number, string][] = [
    [-22, -202, 83, 101, 19, cream], [83, -197, 160, -79, 21.5, weathered], [-158, -94, -22, 0, 18.8, creamAlt],
    [-88, 70, 105, 206, 12, white], [94, -66, 232, 170, 10, deckTop], [-166, 3, -42, 250, 5, deckTop],
  ];
  for (const [u0, v0, u1, v1, top, roof] of boxes) {
    const plan = rect(u0, v0, u1, v1), base = lowestGround(plan);
    for (let i = 0; i < 4; i++) {
      const [a, b] = plan[i], [c, d] = plan[(i + 1) % 4];
      body.quad([a, base, b], [a, top, b], [c, top, d], [c, base, d], stucco);
    }
    body.quad([u0, top, v0], [u0, top, v1], [u1, top, v1], [u1, top, v0], roof);
  }
  return body;
}

type Placed = { u: number; y: number; v: number; size: [number, number, number]; colour: string; turn?: number };

/** Roof plant, deck light poles and (High only) a few illustrative parked cars: one instanced box. */
function instances(low: boolean) {
  const random = rng(3393);
  const list: Placed[] = [];
  for (const { plan, top, kind } of LENOX_BLOCKS) {
    const [u0, v0] = plan[0], [u1, v1] = plan[2];
    const count = Math.round((u1 - u0) * (v1 - v0) / (low ? 1600 : 650));
    for (let i = 0; i < count; i++) {
      const u = u0 + 4 + random() * (u1 - u0 - 8), v = v0 + 4 + random() * (v1 - v0 - 8);
      const w = 1.6 + random() * 3.6, h = .7 + random() * 1.3, d = 1.4 + random() * 2.6;
      if (kind && Math.abs(u - 27) < 12 && v < 90) continue; // keep the spine clear
      list.push({ u, y: top + h / 2, v, size: [w, h, d], colour: random() < .35 ? '#8f908b' : '#bbb8aa' });
    }
  }
  const carColours = ['#e7e8e6', '#262a2e', '#8d949a', '#a4453d', '#3d5f86', '#c9c7bf'];
  for (const { plan, top } of LENOX_DECKS) {
    const [u0, v0] = plan[0], [u1, v1] = plan[2];
    for (let u = u0 + 16; u < u1 - 8; u += 34) for (let v = v0 + 14; v < v1 - 8; v += 34) {
      list.push({ u, y: top + 3.5, v, size: [.3, 7, .3], colour: '#55595c' });
    }
    if (low) continue;
    for (let v = v0 + 6; v < v1 - 6; v += 17) for (let u = u0 + 5; u < u1 - 5; u += 2.9) {
      if (random() > .2 || ramps.some(r => u > r[0][0] - 2 && u < r[2][0] + 2 && v > r[0][1] - 3 && v < r[2][1] + 3)) continue;
      list.push({ u, y: top + .75, v, size: [1.9, 1.3, 4.5], colour: carColours[Math.floor(random() * carColours.length)] });
    }
  }
  // BoxGeometry order is +x, -x, +y, -y, +z, -z; the underside is never seen.
  const box = new BoxGeometry(1, 1, 1).toNonIndexed();
  const positions = Array.from(box.getAttribute('position').array);
  positions.splice(3 * 18, 3 * 18);
  box.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  compactAttributes(geometry);
  const mesh = new InstancedMesh(geometry, new MeshLambertMaterial(), list.length);
  const matrix = new Matrix4(), rotation = new Quaternion(), colour = new Color();
  list.forEach((p, i) => {
    matrix.compose(new Vector3(p.u, p.y, p.v), rotation, new Vector3(...p.size));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, colour.set(p.colour));
  });
  mesh.name = 'Lenox roof plant and deck fittings';
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, lamps: list.filter(p => p.size[1] === 7) };
}

/** Lab stage only: the sloping site, so the walls and deck levels meet ground. Not part of the model. */
function stage() {
  const b = new Builder();
  for (let v = -270; v < 270; v += 30) for (let u = -240; u < 240; u += 30) {
    const at = (x: number, z: number) => [x, lenoxGround(x, z) - .05, z];
    b.quad(at(u, v), at(u, v + 30), at(u + 30, v + 30), at(u + 30, v), '#77797a');
  }
  const mesh = new Mesh(b.geometry(), new MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'Lab stage ground';
  mesh.userData.labOnly = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createLenoxSquare(low: boolean, far = false) {
  const site: VBuilding = { id: 'lab:lenox-square', rings: [rect(-166, -206, 232, 250)], h: null, floors: null };
  const shell = localLandmarkShell([site], site, 'Lenox Square', [0, 0], LENOX_FRAME.axis, [], 0, 0)!;
  const { body, lights, prism, facade, paint } = shell;
  if (far) {
    const distant = lenoxFarForm();
    const mesh = new Mesh(compactAttributes(distant.geometry()), new StaticLandmarkMaterial());
    const group = new Group();
    group.name = 'Lenox Square far form';
    group.rotation.y = -Math.atan2(LENOX_FRAME.axis[1], LENOX_FRAME.axis[0]);
    group.add(mesh, stage());
    return { group, setNight() {} };
  }

  const wall = surfaces.stucco({ strength: .8 });
  for (const { plan, top, wall: colour, roof, kind } of LENOX_BLOCKS) {
    const base = lowestGround(plan);
    prism(plan, base, top, colour, roof, { wall });
    // A pale parapet lip separates neighbouring roofs of nearly the same height.
    for (let i = 0; i < plan.length; i++) {
      const [a, b] = plan[i], [c, d] = plan[(i + 1) % plan.length];
      body.quad([a, top, b], [a, top + .8, b], [c, top + .8, d], [c, top, d], '#e4ddca');
      const length = Math.hypot(c - a, d - b);
      if (length < 12) continue;
      const sill = Math.max(...plan.map(([u, v]) => lenoxGround(u, v))) + .8;
      if (kind === 'glazed') facade(plan[i], plan[(i + 1) % plan.length], sill, sill + 4.2, 1, low ? 9 : 4.5, .82, .9, storefront, .7);
      else if (kind === 'band') facade(plan[i], plan[(i + 1) % plan.length], sill, sill + 3.6, 1, low ? 12 : 6, .55, .8, storefront, .45);
      // Deep shadow joints break the long upper walls into the panels seen from the lots.
      if (kind && top - sill > 9) facade(plan[i], plan[(i + 1) % plan.length], sill + 6, top - 1.6, 1, low ? 16 : 9,
        kind === 'blank' ? .06 : .3, kind === 'blank' ? 1 : .45, ['#8d8677', '#77756c'], .03);
    }
  }
  for (const { plan, top } of LENOX_DECKS) deck(body, lights, plan, top);
  for (const ramp of ramps) {
    const top = LENOX_DECKS.find(({ plan }) => ramp[0][0] > plan[0][0] && ramp[2][0] < plan[2][0]
      && ramp[0][1] > plan[0][1] && ramp[2][1] < plan[2][1])!.top;
    const [u0, v0] = ramp[0], [u1, v1] = ramp[2];
    body.quad([u0, top + .06, v0], [u0, top + .06, v1], [u1, top + .06, v1], [u1, top + .06, v0], '#45484a');
  }
  spine(body, low);
  portal(body, lights, low);
  octagonCrown(body, lights);
  // Roof skylights and the yellow canopy along the south-east walk.
  for (const [u0, v0, u1, v1, y] of [[-78, -58, -62, -42, 20.1], [118, -178, 128, -168, 21.6]]) {
    body.box(u1 - u0 + .8, .6, v1 - v0 + .8, (u0 + u1) / 2, y + .3, (v0 + v1) / 2, '#e1ddcf');
    paint(surfaces.curtainGlass({ mullion: 2, floor: 2 }), () => body.quad([u0, y + .63, v0], [u0, y + .63, v1],
      [u1, y + .63, v1], [u1, y + .63, v0], '#3f5a5c'));
  }
  body.box(150, .5, 4, 128, 9.2, 176, '#d2a83c');
  for (let u = 58; u <= 200; u += 14) body.box(.5, 14, .5, u, 2.2, 176, '#d8d2c0');

  const units = instances(low);
  for (const { u, y, v } of units.lamps) {
    const top = y + 3.5;
    lights.quad([u - 1.3, top, v - 1.3], [u - 1.3, top, v + 1.3], [u + 1.3, top, v + 1.3], [u + 1.3, top, v - 1.3], '#d9dcd6');
  }
  const result = shell.finish('#f4efe0', .55);
  result.group.traverse(object => { if (object instanceof Mesh) compactAttributes(object.geometry); });
  result.group.add(units.mesh, stage());
  return { group: result.group, setNight: result.setNight };
}
