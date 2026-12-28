import { Group, Mesh, ShapeUtils, Vector2 } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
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

/** The wavy glass front, from the rounded west nose to the southeast corner. */
const FRONT: P2[] = [
  [-27.6, -13], [-26.9, -6], [-23.5, -1.4], [-18, .6], [-11, .2], [-4, -2.6], [2.5, -4.5],
  [9, -4], [15, -1.6], [19.6, 0],
];
/** Southeast corner to the northwest one: the brown stone side and back. */
const REAR: P2[] = [[19.6, 0], [33.4, -43.5], [-27.8, -32], [-27.6, -13]];

const SILVER = '#d5d8d8', GLASS = '#4b6579', STONE = '#8d6a55', STRIP = '#33424c', DECK = '#9a9890';
const WHITE = '#e3e4e0', METAL = '#6f767d', NAME = '#23262b', PAVING = '#bdb9ae';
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
  const roof = (ring: P2[], y: number, color: string) => {
    for (const [a, b, c] of ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), [])) {
      const point = (i: number) => [ring[i][0], y, ring[i][1]];
      body.tri(point(a), point(b), point(c), color);
    }
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    shell.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, color);

  const front = curve(FRONT, low ? 1 : 4);
  for (let i = 1; i < front.length; i++) {
    const a = front[i - 1], b = front[i];
    for (const [y0, y1] of RIBBONS) wall(a, b, y0, y1, GLASS, random() < .2 ? lights : body);
    surfaced(() => surfaces.precast({ width: 2.4, height: 1.4 }), () => {
      for (const [y0, y1] of [...BANDS, [20, ROOF]]) wall(a, b, y0, y1, SILVER);
    });
    // The two lower floors: flush round the nose, set back behind the columns elsewhere.
    const recessed = a[0] > -9;
    const set = ([x, z]: P2): P2 => [x, recessed ? z - 4 : z];
    const ga = set(a), gb = set(b);
    wall(ga, gb, 0, 4.2, GLASS, random() < .75 ? lights : body);
    wall(ga, gb, 4.2, 5.2, SILVER);
    wall(ga, gb, 5.2, 8, GLASS, random() < .5 ? lights : body);
    // The lit soffit over the recess.
    if (recessed) lights.quad([a[0], 8, a[1]], [b[0], 8, b[1]], [gb[0], 8, gb[1]], [ga[0], 8, ga[1]], '#c9cac5');
    if (!low) {
      // Mullions, one to a segment.
      for (const [y0, y1] of RIBBONS) {
        const run = [a, b], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        wall(along(run, 0, .04), along(run, Math.min(.12, l), .04), y0, y1, '#7c8a92');
      }
    }
  }

  // Close the two ends of the recess.
  const first = front.findIndex(([x]) => x > -9);
  for (const [x, z] of [front[first], front[front.length - 1]]) wall([x, z - 4], [x, z], 0, 8, STONE);

  // Southeast side and back: brown stone with flat strip windows.
  for (let i = 1; i < REAR.length; i++) {
    const a = REAR[i - 1], b = REAR[i];
    surfaced(() => surfaces.granite({ course: 1.4 }), () => wall(a, b, 0, ROOF, STONE));
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]), run = [a, b];
    const bays = low ? 1 : Math.round(length / 8);
    for (const [y0, y1] of [[4.8, 7.6], ...RIBBONS]) {
      for (let k = 0; k < bays; k++) {
        const from = along(run, length * k / bays + .8, .06), to = along(run, length * (k + 1) / bays - .8, .06);
        wall(from, to, y0 + .2, y1 - .2, STRIP, random() < .12 ? lights : body);
      }
    }
  }
  const outline = [...front, ...REAR.slice(1, -1)];
  roof(outline, ROOF - .7, DECK);

  // Roof: white stair and plant houses under dark metal gables, and the shaded deck.
  const gable = (x0: number, x1: number, z0: number, z1: number, eave: number, ridge: number) => {
    box(x0, x1, ROOF - .7, eave, z0, z1, WHITE);
    const mx = (x0 + x1) / 2;
    body.quad([x0 - .3, eave, z0 - .3], [x0 - .3, eave, z1 + .3], [mx, ridge, z1 + .3], [mx, ridge, z0 - .3], METAL);
    body.quad([mx, ridge, z0 - .3], [mx, ridge, z1 + .3], [x1 + .3, eave, z1 + .3], [x1 + .3, eave, z0 - .3], METAL);
    for (const z of [z0, z1]) body.tri([x0, eave, z], [mx, ridge, z], [x1, eave, z], WHITE);
  };
  gable(-5, 4, -24, -14, 25.8, PENTHOUSE_TOP);
  gable(-19, -14, -14, -9, 23.4, 24.6);
  gable(11, 15.5, -25, -16, 23.6, 24.8);
  box(4, 11, ROOF - .7, 23.2, -24, -17, WHITE);
  box(-24, -21.5, ROOF - .7, 22.6, -11, -8, METAL);
  // The shade stands on posts at both tiers: its corners at Low.
  const posts = low ? [[5, -37], [21, -37], [5, -29], [21, -29]] : [[5, -37], [13, -37], [21, -37], [5, -29], [13, -29], [21, -29]];
  for (const [x, z] of posts) box(x - .12, x + .12, ROOF - .7, 23.8, z - .12, z + .12, METAL);
  if (low) box(4, 22, 23.6, 23.9, -38, -28, '#aab0b3');
  else for (let x = 4; x < 22; x += 1.5) box(x, x + .7, 23.6, 23.85, -38, -28, '#aab0b3');

  // The building's own name on the top band, right of the entrance.
  const name = front, cell = .2, text = 'ATLANTA TECH VILLAGE';
  const total = front.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - front[i][0], p[1] - front[i][1]), 0);
  const width = (text.length * 4 - 1) * cell, start = total - width - 1.4;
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
    V: [[0, 2, 1, 3], [2, 2, 1, 3], [1, 0, 1, 2]],
  };
  const mark = (at: number, size: number, y0: number, y1: number) =>
    wall(along(name, at, .12), along(name, at + size, .12), y0, y1, NAME);
  if (low) {
    // At this distance the words are three dark runs.
    let from = 0;
    for (const word of text.split(' ')) {
      mark(start + from * cell * 4, (word.length * 4 - 1) * cell, 20.45, 21.15);
      from += word.length + 1;
    }
  } else {
    [...text].forEach((letter, i) => {
      for (const [c, r, w, h] of letters[letter] ?? []) {
        mark(start + (i * 4 + c) * cell, w * cell, 20.3 + r * cell, 20.3 + (r + h) * cell);
      }
    });
  }
}

/** The corner forecourt: white columns, chessboard patio, red umbrellas and the striped walk. */
function forecourt(shell: Shell, low: boolean) {
  const { body, lights } = shell;
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number, color: string) =>
    body.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color);
  flat(-24, 20, -5, 9, .05, PAVING);
  for (const x of [-6, 1.5, 9, 16.5]) {
    const z = x < -3 ? -2.6 : x < 6 ? -5.4 : x < 12 ? -5 : -2.4;
    const sides = low ? 4 : 10;
    for (let i = 0; i < sides; i++) {
      const p = (k: number, y: number) => [x + .48 * Math.cos(k / sides * Math.PI * 2), y, z + .48 * Math.sin(k / sides * Math.PI * 2)];
      lights.quad(p(i, 0), p(i, 8), p(i + 1, 8), p(i + 1, 0), WHITE);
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
  const umbrellas: [number, number][] = low ? [[-12, 4], [8, 1.5], [13, 3]] : [[-12, 4], [-9.5, 6], [8, 1.5], [10.5, 4], [13, 2]];
  for (const [x, z] of umbrellas) {
    const c = [[x - 1.3, 2.3, z], [x, 2.3, z + 1.3], [x + 1.3, 2.3, z], [x, 2.3, z - 1.3]];
    for (let i = 0; i < 4; i++) body.tri(c[i], c[(i + 1) % 4], [x, 3, z], i % 2 ? '#d8503f' : '#e96a4f');
    body.quad([x - .06, 0, z], [x - .06, 2.4, z], [x + .06, 2.4, z], [x + .06, 0, z], METAL);
  }
  // Lit bollards along the patio edge.
  for (const x of [-21, -13, -5, 7, 15]) {
    lights.quad([x - .15, 0, 8.6], [x - .15, 1.1, 8.6], [x + .15, 1.1, 8.6], [x + .15, 0, 8.6], '#e8e2d2');
  }
}

export function createTechVillage(low: boolean) {
  const site: VBuilding = { id: 'lab:tech-village', h: null, floors: null, rings: [[...FRONT, ...REAR.slice(1, -1)]] };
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
    for (const [y0, y1, color] of [[0, 9.4, GLASS], [9.4, 13.5, SILVER], [13.5, ROOF, i < 3 ? GLASS : STONE]] as const) {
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
