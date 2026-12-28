import { Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { PALETTE, surfaces } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder, compactAttributes, rng, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: +x runs southeast along the Piedmont Road face, +z out toward the street
 * (southwest). `origin` and `axis` are in east/south metres from the centroid of OSM way
 * 244094458 (33.84856, -84.3735).
 */
export const VILLAGE_FRAME = { origin: [-9.4, 15.75] as P2, axis: [.803, .596] as P2 };
export const ROOF = 21.6;
export const PENTHOUSE_TOP = 27.4;

/** The Lenox Road side, from the back corner to where the curved corner starts. */
const LENOX: P2[] = [[-27.8, -32], [-27.75, -27.25], [-27.7, -22.5], [-27.65, -17.75], [-27.6, -13]];
/** The wavy glass front, from the rounded west nose to the southeast corner. */
const FRONT: P2[] = [
  [-27.6, -13], [-26.9, -6], [-23.5, -1.4], [-18, .6], [-11, .2], [-4, -2.6], [2.5, -4.5],
  [9, -4], [15, -1.6], [19.6, 0],
];
/** Southeast corner to the back corner of the Lenox side: the brick side and back. */
const REAR: P2[] = [[19.6, 0], [33.4, -43.5], [-27.8, -32]];

/** Cool matte silver, and dark bronze glass that reads nearly black by day. */
export const SILVER = PALETTE.metal.silver, GLASS = '#393029', BRICK = '#a37a65';
const DECK = '#9a9890', WHITE = '#e3e4e0', METAL = '#6f767d', NAME = '#23262b', PAVING = '#bdb9ae';
const MULLION = '#6a5f52', JOINT = '#8b929d', SOFFIT = '#c9cac5', CEILING = '#77756f', GARAGE = '#2e2d2b', ASPHALT = '#55544f';
/**
 * The drive under the southeast end: east of `x`, back to `z`, under a ceiling at `height`. On the
 * brick side it is open higher, to `open`: the underside of the lowest silver band over the front.
 */
export const DRIVE = { x: 11.5, z: -16, height: 4.2, open: 8 };
/** Round silver columns along the overhang; the last one stands at the corner over the drive. */
export const COLUMNS: P2[] = [[-6, -2.4], [2.5, -5], [11.5, -3.4], [19, -.7]];
/** Floors above the two-storey colonnade: each a silver band and then dark ribbon glass. */
const BANDS = [[8, 9.4], [12.1, 13.5], [16.2, 17.6]];
const RIBBONS = [[9.4, 12.1], [13.5, 16.2], [17.6, 20]];

/** Catmull-Rom points along an open polyline, `per` to each span. */
function curve(points: P2[], per: number): P2[] {
  if (per === 1) return points;
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const out: P2[] = [];
  for (let k = 0; k < points.length - 1; k++) {
    for (let step = 0; step < per; step++) {
      const t = step / per;
      out.push([0, 1].map(i => {
        const a = at(k - 1)[i], b = at(k)[i], c = at(k + 1)[i], d = at(k + 2)[i];
        return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
      }) as P2);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** The point `distance` metres along a line, pushed `out` metres toward the street. */
function along(line: P2[], distance: number, out: number): P2 {
  let left = distance;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], length = Math.hypot(bx - ax, bz - az);
    if (left <= length || i === line.length - 1) {
      const t = left / length;
      return [ax + (bx - ax) * t - (bz - az) / length * out, az + (bz - az) * t + (bx - ax) / length * out];
    }
    left -= length;
  }
  return line[0];
}

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

function building(shell: Shell, low: boolean) {
  const { body, lights, paint } = shell;
  const random = rng(3423);
  const surfaced = (surface: () => Parameters<typeof paint>[0], draw: () => void) => low ? draw() : paint(surface(), draw);
  const wall = (a: P2, b: P2, y0: number, y1: number, color: string, batch: Builder = body) =>
    batch.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color);
  /** The silver: library metal at High, plain colour at Low. */
  const metal = (a: P2, b: P2, y0: number, y1: number, color: string = SILVER) =>
    surfaced(surfaces.metal, () => wall(a, b, y0, y1, color));
  const roof = (ring: P2[], y: number, color: string) => {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const point = (i: number) => [ring[i][0], y, ring[i][1]];
      body.tri(point(a), point(b), point(c), color);
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    shell.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, color);
  const glass = (a: P2, b: P2, y0: number, y1: number, lit: number) => wall(a, b, y0, y1, GLASS, random() < lit ? lights : body);

  // The banded face: the whole Lenox side, round the corner and along the wavy front.
  const front = curve(FRONT, low ? 1 : 4);
  const banded = [...LENOX.slice(0, -1), ...front];
  for (let i = 1; i < banded.length; i++) {
    const a = banded[i - 1], b = banded[i];
    for (const [y0, y1] of RIBBONS) glass(a, b, y0, y1, .2);
    for (const [y0, y1] of [...BANDS, [20, ROOF]]) metal(a, b, y0, y1);
    // The two lower floors: flush along Lenox and round the nose, set back behind the columns elsewhere.
    const recessed = i >= LENOX.length && a[0] > -9;
    const set = ([x, z]: P2): P2 => [x, recessed ? z - 4 : z];
    let ga = set(a), gb = set(b);
    metal(ga, gb, 4.2, 5.2);
    glass(ga, gb, 5.2, 8, .5);
    // The lit soffit over the recess.
    if (recessed) lights.quad([a[0], 8, a[1]], [b[0], 8, b[1]], [gb[0], 8, gb[1]], [ga[0], 8, ga[1]], SOFFIT);
    // The ground floor stops at the drive, which runs open under the floor above.
    const cut = (p: P2, q: P2, x: number): P2 => [x, p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0])];
    if (!recessed || ga[0] < DRIVE.x) glass(ga, recessed && gb[0] > DRIVE.x ? cut(ga, gb, DRIVE.x) : gb, 0, 4.2, .75);
    if (recessed && gb[0] > DRIVE.x) {
      const from = ga[0] < DRIVE.x ? cut(ga, gb, DRIVE.x) : ga;
      body.quad([from[0], DRIVE.height, from[1]], [gb[0], DRIVE.height, gb[1]], [gb[0], DRIVE.height, DRIVE.z], [from[0], DRIVE.height, DRIVE.z], CEILING);
    }
    if (!low) {
      // A mullion to each pane segment, and a joint between the silver panels.
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]), run = [a, b];
      for (const [y0, y1] of RIBBONS) wall(along(run, 0, .04), along(run, Math.min(.12, length), .04), y0, y1, MULLION);
      for (const [y0, y1] of [...BANDS, [20, ROOF]]) metal(along(run, 0, .03), along(run, Math.min(.06, length), .03), y0, y1, JOINT);
    }
  }

  // The inner end of the recess. Its other end is open to the side, over the drive.
  const first = banded.findIndex((p, i) => i >= LENOX.length - 1 && p[0] > -9);
  const [x0, z0] = banded[first], [x1, z1] = banded[banded.length - 1];
  wall([x0, z0 - 4], [x0, z0], 0, 8, GLASS);
  // Southeast side and back: brown brick bands between dark ribbon windows. The side stands on
  // the drive's ceiling as far back as the drive goes.
  const [corner, back] = REAR;
  const turn: P2 = [corner[0] + (back[0] - corner[0]) * DRIVE.z / (back[1] - corner[1]), DRIVE.z];
  // As far back as the drive, the brick starts at the lowest silver band; behind that pier, at the ground.
  const runs: [P2, P2, number][] = [[corner, turn, DRIVE.open], [turn, back, 0], [back, REAR[2], 0]];
  for (const [a, b, foot] of runs) {
    surfaced(() => surfaces.brick({ colour: 'brown' }), () => wall(a, b, foot, ROOF, BRICK));
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), run = [a, b];
    const bays = low ? 1 : Math.max(1, Math.round(length / 8));
    for (const [y0, y1] of [[1, 3.4], [5.2, 7.6], ...RIBBONS]) {
      if (y0 < foot) continue;
      for (let k = 0; k < bays; k++) {
        const from = along(run, length * k / bays + (k ? 0 : .5), .06);
        const to = along(run, length * (k + 1) / bays - (k === bays - 1 ? .5 : 0), .06);
        glass(from, to, y0, y1, .12);
      }
    }
  }
  // Under the cut: the two floors over the drive end in a face set in from the brick (which slants
  // outward going back), a soffit runs from that face out to the wall, and a silver return edges it.
  wall([x1, DRIVE.z], [x1, z1 - 4], 5.2, DRIVE.open, GLASS);
  metal([x1, DRIVE.z], [x1, z1 - 4], DRIVE.height, 5.2);
  lights.tri([corner[0], DRIVE.open, corner[1]], [turn[0], DRIVE.open, turn[1]], [x1, DRIVE.open, DRIVE.z], SOFFIT);
  const edge = [corner, turn], reach = Math.hypot(corner[0] - turn[0], corner[1] - turn[1]);
  metal(along(edge, 0, .12), along(edge, reach, .12), DRIVE.open, DRIVE.open + .35);
  // The wall at the back of the drive closes the two floors' height too.
  wall([x1, DRIVE.z], [turn[0], DRIVE.z], DRIVE.height, DRIVE.open, GARAGE);
  // The drive's back and inner walls, under the building.
  const inner = front.findIndex(p => p[0] > DRIVE.x);
  const [p, q] = [front[inner - 1], front[inner]];
  const mouth = p[1] + (q[1] - p[1]) * (DRIVE.x - p[0]) / (q[0] - p[0]) - 4;
  wall([DRIVE.x, DRIVE.z], [turn[0], DRIVE.z], 0, DRIVE.height, GARAGE);
  wall([DRIVE.x, mouth], [DRIVE.x, DRIVE.z], 0, DRIVE.height, GARAGE);

  roof([...banded, back], ROOF - .7, DECK);

  // Roof: white stair and plant houses under dark metal gables, and the shaded deck.
  /** A white house under one sloping metal roof; `top` gives the roof height over a plan point. */
  const shed = (x0: number, x1: number, z0: number, z1: number, top: (x: number, z: number) => number, past = .3) => {
    const plan: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    plan.forEach((a, i) => {
      const b = plan[(i + 1) % plan.length];
      body.quad([a[0], ROOF - .7, a[1]], [a[0], top(...a), a[1]], [b[0], top(...b), b[1]], [b[0], ROOF - .7, b[1]], WHITE);
    });
    const eave: P2[] = [[x0 - .3, z0 - .3], [x0 - .3, z1 + .3], [x1 + past, z1 + .3], [x1 + past, z0 - .3]];
    // The eaves hang past the walls on the same plane as the wall tops, so neither shows through the other.
    const [p, q, r, t] = eave.map(([x, z]) => [x, top(x, z), z]);
    body.quad(p, q, r, t, METAL);
  };
  const slope = (from: number, to: number, a: number, b: number) => (v: number) => a + (b - a) * (v - from) / (to - from);
  // Read from the walls' top edges in the aerials: the tall house steps up to the southeast in two sheds,
  // the small one falls to the southeast, and the long one falls to the northwest.
  // The lower roof stops at the upper house's wall; the upper one's eave tip is the building's top.
  shed(-5, -.5, -23, -14, x => slope(-5, -.5, 24.6, 26)(x), 0);
  shed(-.5, 4, -25, -16, x => slope(-.5, 4.3, 26.4, PENTHOUSE_TOP)(x));
  shed(-19, -14, -14, -9, x => slope(-19, -14, 24.6, 23.6)(x));
  shed(11, 15.5, -25, -16, x => slope(11, 15.5, 23.5, 25)(x));
  box(4, 11, ROOF - .7, 23.2, -24, -17, WHITE);
  box(-24, -21.5, ROOF - .7, 22.6, -11, -8, METAL);
  // The shade stands on posts at both tiers: its corners at Low.
  const posts = low ? [[5, -37], [21, -37], [5, -29], [21, -29]] : [[5, -37], [13, -37], [21, -37], [5, -29], [13, -29], [21, -29]];
  for (const [x, z] of posts) box(x - .12, x + .12, ROOF - .7, 23.8, z - .12, z + .12, METAL);
  if (low) box(4, 22, 23.6, 23.9, -38, -28, '#aab0b3');
  else for (let x = 4; x < 22; x += 1.5) box(x, x + .7, 23.6, 23.85, -38, -28, '#aab0b3');

  // The building's own name on the top band: right of the entrance, and at the far end of Lenox.
  const cell = .2, text = 'ATLANTA TECH VILLAGE';
  const width = (text.length * 4 - 1) * cell;
  const total = front.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - front[i][0], p[1] - front[i][1]), 0);
  // 3×5 strokes, [col, row from the bottom, width, height].
  const letters: Record<string, number[][]> = {
    A: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 4, 1, 1], [1, 2, 1, 1]],
    C: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 0, 2, 1]],
    E: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 2, 1, 1], [1, 0, 2, 1]],
    H: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 2, 1, 1]],
    T: [[1, 0, 1, 4], [0, 4, 3, 1]],
    G: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 0, 2, 1], [2, 1, 1, 2]],
    I: [[1, 0, 1, 5]],
    L: [[0, 0, 1, 5], [1, 0, 2, 1]],
    N: [[0, 0, 1, 5], [1, 4, 1, 1], [2, 0, 1, 4]],
    V: [[0, 2, 1, 3], [2, 2, 1, 3], [.45, 1, .8, 1], [1.75, 1, .8, 1], [1, 0, 1, 1]],
  };
  for (const [line, start] of [[front, total - width - 1.4], [LENOX, 1.4]] as const) {
    const mark = (at: number, size: number, y0: number, y1: number) =>
      wall(along(line, at, .12), along(line, at + size, .12), y0, y1, NAME);
    [...text].forEach((letter, i) => {
      for (const [c, r, w, h] of letters[letter] ?? []) {
        mark(start + (i * 4 + c) * cell, w * cell, 20.3 + r * cell, 20.3 + (r + h) * cell);
      }
    });
  }
}

/**
 * One silver metal quad in the lit mesh. The shell paints that mesh only through `facade`, which
 * sets its panes .07 m off the line, so the line is moved back by as much.
 */
function litMetal(shell: Shell, a: P2, b: P2, y0: number, y1: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = .07 * (b[1] - a[1]) / length, dz = -.07 * (b[0] - a[0]) / length;
  shell.facade([a[0] - dx, a[1] - dz], [b[0] - dx, b[1] - dz], y0, y1, 1, 100, 1, 1, [SILVER], 1, surfaces.metal());
}

/** The corner forecourt: silver columns, the drive, chessboard patio, red umbrellas and the striped walk. */
function forecourt(shell: Shell, low: boolean) {
  const { body, lights } = shell;
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  flat(-24, 20, -5, 9, .05, PAVING);
  flat(DRIVE.x, 20, DRIVE.z, 9, .07, ASPHALT);
  for (const [x, z] of COLUMNS) {
    const sides = low ? 4 : 10;
    for (let i = 0; i < sides; i++) {
      const p = (k: number, y: number) => [x + .48 * Math.cos(k / sides * Math.PI * 2), y, z + .48 * Math.sin(k / sides * Math.PI * 2)];
      // The columns stand in the lit mesh, so they still read lit after dark.
      if (low) lights.quad(p(i, 0), p(i, 8), p(i + 1, 8), p(i + 1, 0), SILVER);
      else litMetal(shell, [p(i, 0)[0], p(i, 0)[2]], [p(i + 1, 0)[0], p(i + 1, 0)[2]], 0, 8);
    }
  }
  const [cols, rows] = low ? [4, 2] : [8, 6];
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 2) flat(-22 + i * 8 / cols, -22 + (i + 1) * 8 / cols, 2.4 + j * 5 / rows, 2.4 + (j + 1) * 5 / rows, .08, '#3b3d40');
      else flat(-22 + i * 8 / cols, -22 + (i + 1) * 8 / cols, 2.4 + j * 5 / rows, 2.4 + (j + 1) * 5 / rows, .08, '#efece2');
    }
  }
  for (let i = 0; i < (low ? 3 : 6); i++) {
    const step = low ? 1.8 : .9, x = -3 + i * step;
    flat(x, x + step * .5, -.5, 9, .09, '#8c8981');
  }
  const umbrellas: [number, number][] = low ? [[-12, 4], [8, 1.5], [9.5, 5]] : [[-12, 4], [-9.5, 6], [8, 1.5], [9.5, 5], [5.5, 4]];
  for (const [x, z] of umbrellas) {
    const c = [[x - 1.3, 2.3, z], [x, 2.3, z + 1.3], [x + 1.3, 2.3, z], [x, 2.3, z - 1.3]];
    for (let i = 0; i < 4; i++) body.tri(c[i], c[(i + 1) % 4], [x, 3, z], i % 2 ? '#d8503f' : '#e96a4f');
    body.quad([x - .06, 0, z], [x - .06, 2.4, z], [x + .06, 2.4, z], [x + .06, 0, z], METAL);
  }
  // Lit bollards along the patio edge.
  for (const x of [-21, -13, -5, 7]) {
    lights.quad([x - .15, 0, 8.6], [x - .15, 1.1, 8.6], [x + .15, 1.1, 8.6], [x + .15, 0, 8.6], '#e8e2d2');
  }
}

export function createTechVillage(low: boolean) {
  const ring: P2[] = [...LENOX.slice(0, -1), ...FRONT, ...REAR.slice(1, -1)];
  const site: VBuilding = { id: 'lab:tech-village', h: null, floors: null, rings: [ring] };
  const shell = localLandmarkShell([site], site, 'Atlanta Tech Village', [0, 0], [1, 0], [], 0, 0)!;
  building(shell, low);
  forecourt(shell, low);
  const model = shell.finish('#ffd9a0', .6);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return model;
}

/** The distant stand-in: the banded block and its tallest roof house. */
export function createTechVillageFar() {
  const b = new Builder();
  const ring: P2[] = [[-27.6, -13], [-18, .6], [2.5, -4.5], [19.6, 0], [33.4, -43.5], [-27.8, -32]];
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    // The front and the Lenox side, which closes the ring.
    const banded = i < 3 || i === ring.length - 1;
    for (const [y0, y1, color] of [[0, 9.4, banded ? GLASS : BRICK], [9.4, 13.5, banded ? SILVER : BRICK], [13.5, ROOF, GLASS]] as const) {
      b.quad([a[0], y0, a[1]], [a[0], y1, a[1]], [c[0], y1, c[1]], [c[0], y0, c[1]], color);
    }
  });
  for (const [x, y, z] of ShapeUtils.triangulateShape(ring.map(([u, v]) => new Vector2(u, v)), [])) {
    const p = (i: number) => [ring[i][0], ROOF, ring[i][1]];
    b.tri(p(x), p(y), p(z), DECK);
  }
  b.box(9, 5, 10, -.5, ROOF + 2.5, -19, WHITE);
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'Atlanta Tech Village (far)';
  group.add(mesh);
  return group;
}
