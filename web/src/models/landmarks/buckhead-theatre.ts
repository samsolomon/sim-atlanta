import { DoubleSide, Float16BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshLambertMaterial } from 'three';
import { localLandmarkShell } from '../../city/landmark-shell';
import { surfaces } from '../../materials';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { nightWash } from '../../materials/night-wash';
import { Builder, compactAttributes, type P2 } from '../../vignette/geom';
import type { VBuilding } from '../../vignette/world';

/**
 * Local frame: +x runs along the Roswell Road frontage (to the viewer's right, north), +z points out
 * of the front door (east), y is metres above the sidewalk. `origin` is the frontage midpoint and
 * `axis` the +x direction, both in east/south metres from OSM way 887735886's centroid
 * (33.84033, -84.38002), ready for `localLandmarkShell` when the City places it.
 */
export const THEATRE_FRAME = { origin: [38.25, 6.75] as P2, axis: [.298, -.955] as P2 };

const toLocal = ([x, z]: P2): P2 => {
  const [ox, oz] = THEATRE_FRAME.origin, [c, s] = THEATRE_FRAME.axis;
  return [(x - ox) * c + (z - oz) * s, -(x - ox) * s + (z - oz) * c];
};

/** OSM footprint, way 887735886, east/south of its centroid. */
const FOOTPRINT: P2[] = ([
  [12, 14.4], [-1.9, 10], [-1, 7], [1.8, 7.8], [2.8, 4.6], [-5.5, 2], [-8.4, 11.3], [-23.9, 6.4],
  [-21.1, -2.6], [-22.6, -3], [-17.2, -20], [-11.6, -18.2], [-11.4, -18], [8.7, -11.7], [10.7, -18],
  [42.8, -7.8], [33.7, 21.3],
] as P2[]).map(toLocal);
/** The same outline without the notches under 3 m that no camera height shows. */
const FOOTPRINT_LOW: P2[] = [0, 7, 10, 14, 15, 16].map(i => FOOTPRINT[i]);

export const HALF_FRONT = 15.25;
export const PARAPET = 10.1;
export const BLADE_TOP = 11.6;
export const TOWER_TOP = 16;

/** Park features in the same frame. The outline is OSM way 96433200; positions are estimates. */
export const PARK: P2[] = ([[36.2, 66.4], [112.6, 9.5], [69.8, -18.9]] as P2[]).map(toLocal);
export const SCULPTURE_AT = toLocal([69.6, -3]);
export const CLOCK_AT: P2 = [24, 36];
export const STATUE_AT: P2 = [6, 40];

const CREAM = '#eee0c0', TAN = '#c9a474', TRIM = '#b0876a', ROOF = '#8d8a82', GLASS = '#4a626e';
const WINDOW = '#a9bdb8', BURGUNDY = '#6b2533', CANOPY = '#2e262b', NAME = '#f4ead2';

/** 3×5 letter strokes, [col, row from the bottom, width, height]. */
export const FONT: Record<string, number[][]> = {
  A: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 4, 1, 1], [1, 2, 1, 1]],
  B: [[0, 0, 1, 5], [1, 4, 1, 1], [1, 2, 1, 1], [1, 0, 1, 1], [2, 3, 1, 1], [2, 1, 1, 1]],
  C: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 0, 2, 1]],
  D: [[0, 0, 1, 5], [1, 4, 1, 1], [1, 0, 1, 1], [2, 1, 1, 3]],
  E: [[0, 0, 1, 5], [1, 4, 2, 1], [1, 2, 1, 1], [1, 0, 2, 1]],
  H: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 2, 1, 1]],
  K: [[0, 0, 1, 5], [1, 2, 1, 1], [2, 3, 1, 2], [2, 0, 1, 2]],
  R: [[0, 0, 1, 5], [1, 4, 1, 1], [1, 2, 1, 1], [2, 3, 1, 1], [2, 0, 1, 2]],
  T: [[1, 0, 1, 4], [0, 4, 3, 1]],
  U: [[0, 0, 1, 5], [2, 0, 1, 5], [1, 0, 1, 1]],
};

type Shell = NonNullable<ReturnType<typeof localLandmarkShell>>;

/** Night weights for materials/night-wash.ts. The front is washed as in the dusk photograph; signs
 * and the entrance are bright; other glass stays dark. */
export const WASH = { wall: .5, sign: 1.8, door: 7, dark: 0 };

/** Remembers the night weight of each range of the lit mesh's vertices. */
type Washer = <T>(weight: number, draw: () => T) => T;

/** A ribbon's spine as [along, height, out, width] in metres from the plinth's centre. */
type Spine = [number, number, number, number][];

/** Two Catmull-Rom steps between each pair of an open spine. */
function smooth(spine: Spine): Spine {
  const at = (k: number) => spine[Math.min(spine.length - 1, Math.max(0, k))];
  const out: Spine = [];
  for (let k = 0; k < spine.length - 1; k++) {
    for (const t of [0, 1 / 3, 2 / 3]) {
      out.push([0, 1, 2, 3].map(i => {
        const a = at(k - 1)[i], b = at(k)[i], c = at(k + 1)[i], d = at(k + 2)[i];
        return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
      }) as Spine[number]);
    }
  }
  out.push(spine[spine.length - 1]);
  return out;
}

function kit(shell: Shell) {
  const { body, lights } = shell;
  /** A vertical rectangle facing +z. */
  const front = (x0: number, x1: number, y0: number, y1: number, z: number, color: string, b: Builder = body) =>
    b.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], color);
  /** Axis-aligned box without its underside. */
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) =>
    shell.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, color);
  const pyramid = (x: number, z: number, half: number, y0: number, y1: number, color: string) => {
    const c = [[x - half, y0, z - half], [x + half, y0, z - half], [x + half, y0, z + half], [x - half, y0, z + half]];
    for (let i = 0; i < 4; i++) body.tri(c[(i + 1) % 4], c[i], [x, y1, z], color);
  };
  /** A pointed, ogee-like head over a flat sill. */
  const arch = (x: number, half: number, y0: number, spring: number, apex: number, z: number, color: string, fine: boolean, b: Builder = body) => {
    const rise = apex - spring;
    const side: P2[] = fine
      ? [[1, 0], [.95, .3], [.7, .5], [.35, .62], [.12, .8], [0, 1]]
      : [[1, 0], [.55, .6], [0, 1]];
    const points: P2[] = [
      [x + half, y0], ...side.map(([u, v]): P2 => [x + u * half, spring + v * rise]),
      ...side.slice(0, -1).reverse().map(([u, v]): P2 => [x - u * half, spring + v * rise]), [x - half, y0],
    ];
    for (let i = 1; i < points.length - 1; i++) {
      b.tri([points[0][0], points[0][1], z], [points[i][0], points[i][1], z], [points[i + 1][0], points[i + 1][1], z], color);
    }
  };
  const word = (text: string, centre: number, y: number, z: number, cell: number) => {
    const width = text.length * 4 - 1;
    [...text].forEach((letter, i) => {
      for (const [c, r, w, h] of FONT[letter]) {
        const x = centre + (i * 4 + c - width / 2) * cell;
        front(x, x + w * cell, y + r * cell, y + (r + h) * cell, z, NAME, lights);
      }
    });
  };
  /** An octahedron-like leaf clump from a subdivision-0 icosahedron. */
  const clump = (x: number, y: number, z: number, r: number, color: string) => {
    const g = new IcosahedronGeometry(r, 0);
    g.translate(x, y, z);
    body.addGeometry(g, color);
    g.dispose();
  };
  return { front, box, pyramid, arch, word, clump };
}

function theatre(shell: Shell, low: boolean, wash: Washer) {
  const { body, lights, prism, paint } = shell;
  const { front, box, pyramid, arch, word } = kit(shell);
  const surfaced = <T>(surface: () => Parameters<typeof paint>[0], draw: () => T) => low ? draw() : paint(surface(), draw);

  surfaced(() => surfaces.stucco(), () => prism(low ? FOOTPRINT_LOW : FOOTPRINT, 0, PARAPET - .5, CREAM, ROOF));
  // The parapet stands proud of the flat roof along the street, with a stepped cornice. Everything
  // on the front that the floodlights reach goes in the washed mesh.
  wash(WASH.wall, () => {
    front(-HALF_FRONT, HALF_FRONT, .55, PARAPET - 1.5, .02, CREAM, lights);
    front(-HALF_FRONT, HALF_FRONT, PARAPET - 1.5, PARAPET, .22, CREAM, lights);
    front(-HALF_FRONT, HALF_FRONT, PARAPET - 1.6, PARAPET - 1.42, .24, TAN, lights);
    front(-HALF_FRONT, HALF_FRONT, PARAPET - .28, PARAPET, .24, TAN, lights);
    if (!low) {
      // The little blind arcade under the cornice.
      for (let x = -HALF_FRONT + .45; x < HALF_FRONT - .4; x += .76) arch(x, .28, PARAPET - 1.2, PARAPET - .85, PARAPET - .42, .235, TAN, false, lights);
      front(-HALF_FRONT, HALF_FRONT, 4.65, 4.85, .05, TRIM, lights);
    }
    front(-HALF_FRONT, HALF_FRONT, 0, .55, .04, TRIM, lights);
  });
  box(-HALF_FRONT, HALF_FRONT, PARAPET - .02, PARAPET, -.5, .22, CREAM);

  // Six bays a side, in two groups of three between piers, each with a tall window under an ogee.
  const piers = [HALF_FRONT - .25, 10.1, 5.15];
  const bays = [[5.4, 9.85], [10.35, 14.8]];
  for (const side of [-1, 1]) {
    for (const [from, to] of bays) {
      const step = (to - from) / 3;
      for (let i = 0; i < 3; i++) {
        const x = side * (from + step * (i + .5));
        wash(WASH.wall, () => {
          arch(x, .68, 7.35, 7.4, 8.65, .04, TAN, !low, lights);
          if (!low) arch(x, .46, 7.45, 7.5, 8.3, .06, CREAM, false, lights);
        });
        // One upstairs office stays lit.
        wash(side < 0 && from < 6 && i === 1 ? WASH.door : WASH.dark, () => front(x - .52, x + .52, 5.55, 7.4, .07, WINDOW, lights));
        if (!low) {
          front(x - .62, x + .62, 5.4, 5.55, .09, TRIM);
          front(x - .025, x + .025, 5.55, 7.4, .08, TRIM);
        }
      }
      // The long panel under each group, and the shopfront below it: dark but for the bay by the door.
      const left = side < 0 ? -to : from, right = side < 0 ? -from : to;
      wash(WASH.wall, () => {
        front(left + .2, right - .2, 4.0, 4.55, .05, TAN, lights);
        if (!low) front(left + .3, right - .3, 4.1, 4.45, .07, CREAM, lights);
        front(left + .2, right - .2, .55, 3.3, .05, TRIM, lights);
      });
      wash(side > 0 && from < 6 ? WASH.door : WASH.dark, () => {
        for (let i = 0; i < 3; i++) front(left + .3 + step * i, left + step * (i + 1) - .1, .65, 3.15, .08, GLASS, lights);
      });
    }
    for (const x of piers) {
      wash(WASH.wall, () => front(side * x - .25, side * x + .25, .55, PARAPET - 1.5, .14, CREAM, lights));
      for (const e of [-.25, .25]) body.quad([side * x + e, .55, 0], [side * x + e, .55, .14], [side * x + e, PARAPET - 1.5, .14], [side * x + e, PARAPET - 1.5, 0], CREAM);
      // Twin turned finials crown each pier.
      for (const dx of x > 14 ? [-.02] : [-.3, .3]) {
        if (!low) box(side * x + dx - .13, side * x + dx + .13, PARAPET, PARAPET + .35, -.13, .13, TAN);
        pyramid(side * x + dx, 0, low ? .24 : .2, PARAPET + (low ? 0 : .35), PARAPET + 1.1, TAN);
      }
    }
    for (const x of bays.map(([from, to]) => (from + to) / 2)) pyramid(side * x, 0, .18, PARAPET, PARAPET + .7, TAN);

    // The two ornate gables that rise behind the blade sign.
    const g = side * 3.9;
    surfaced(() => surfaces.stucco(), () => box(g - .9, g + .9, PARAPET, 11.5, -.35, .1, CREAM));
    body.tri([g - 1.05, 11.5, .12], [g + 1.05, 11.5, .12], [g, 12.7, .12], TAN);
    pyramid(g, -.1, .28, 12.4, 13.7, TAN);
    for (const dx of [-.85, .85]) pyramid(g + dx, -.1, .18, 11.5, 12.4, TAN);

    // Two angled sign faces meet at the white centre fin, pointing out over the street.
    const near: P2 = [side * .3, 1.75], far: P2 = [side * 3.85, .45];
    const face = (t0: number, t1: number, y0: number, y1: number, off: number, color: string, b: Builder) => {
      const at = (t: number, y: number) => [near[0] + (far[0] - near[0]) * t, y, near[1] + (far[1] - near[1]) * t + off];
      b.quad(at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1), color);
    };
    face(0, 1, 5.4, BLADE_TOP, 0, CANOPY, body);
    face(.05, .95, 5.7, BLADE_TOP - .3, .03, BURGUNDY, body);
    wash(WASH.sign, () => {
      face(.14, .86, 9.5, 10.6, .06, NAME, lights);
      face(.22, .78, 8.6, 9.0, .06, TAN, lights);
      if (!low) face(.14, .86, 6.4, 6.55, .06, NAME, lights);
    });
    // Back of the sign.
    body.quad([far[0], 5.4, far[1]], [far[0], 5.4, 0], [far[0], BLADE_TOP, 0], [far[0], BLADE_TOP, far[1]], CANOPY);
    body.tri([near[0], BLADE_TOP, near[1]], [far[0], BLADE_TOP, far[1]], [far[0], BLADE_TOP, 0], CANOPY);
    body.tri([near[0], BLADE_TOP, near[1]], [far[0], BLADE_TOP, 0], [near[0], BLADE_TOP, 0], CANOPY);
  }
  box(-.28, .28, 5.0, BLADE_TOP + .25, 0, 1.95, '#e9e6dc');
  wash(WASH.sign, () => front(-.09, .09, 5.2, BLADE_TOP, 1.97, NAME, lights));

  // The entry canopy with the theatre's own name, its underside lit.
  box(-5, 5, 3.55, 5.0, 0, 2.35, CANOPY);
  front(-5, 5, 4.9, 5.0, 2.37, '#cfc7b4');
  wash(WASH.sign, () => {
    front(-5, 5, 3.55, 3.68, 2.37, NAME, lights);
    lights.quad([-4.8, 3.54, .2], [4.8, 3.54, .2], [4.8, 3.54, 2.2], [-4.8, 3.54, 2.2], NAME);
    word('BUCKHEAD', 0, 4.2, 2.38, .125);
    if (!low) word('THEATRE', 0, 3.82, 2.38, .058);
  });
  // Recessed doors and ticket window, brightly lit.
  wash(WASH.wall, () => front(-4.6, 4.6, 0, 3.5, .1, '#d6c29a', lights));
  for (const x of [-1.2, 1.2]) {
    front(x - 1.05, x + 1.05, .1, 2.65, .13, TRIM);
    wash(WASH.door, () => {
      front(x - .93, x - .07, .2, 2.55, .15, GLASS, lights);
      front(x + .07, x + .93, .2, 2.55, .15, GLASS, lights);
    });
  }
  wash(WASH.door, () => { for (const x of [-3.5, 3.5]) front(x - .5, x + .5, 1.0, 2.5, .15, GLASS, lights); });
}

function park(shell: Shell, low: boolean, wash: Washer) {
  const { body, lights, prism, paint } = shell;
  const { front, box, pyramid, clump } = kit(shell);
  const surfaced = <T>(surface: () => Parameters<typeof paint>[0], draw: () => T) => low ? draw() : paint(surface(), draw);

  const centre: P2 = [(PARK[0][0] + PARK[1][0] + PARK[2][0]) / 3, (PARK[0][1] + PARK[1][1] + PARK[2][1]) / 3];
  const flat = (ring: P2[], y: number, color: string) =>
    body.tri([ring[0][0], y, ring[0][1]], [ring[2][0], y, ring[2][1]], [ring[1][0], y, ring[1][1]], color);
  surfaced(() => surfaces.concrete(), () => flat(PARK, .04, '#c4c0b4'));
  flat(PARK.map(([x, z]): P2 => [centre[0] + (x - centre[0]) * .68, centre[1] + (z - centre[1]) * .68]), .08, '#7d9a5c');

  const polygon = (cx: number, cz: number, r: number, n: number): P2[] =>
    Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * Math.PI * 2), cz + r * Math.sin(i / n * Math.PI * 2)]);

  // John Portman's polished steel piece on its round black granite plinth.
  const [sx, sz] = SCULPTURE_AT;
  surfaced(() => surfaces.granite(), () => {
    prism(polygon(sx, sz, 3.3, low ? 6 : 16), .04, .16, '#b7b5ae', '#b7b5ae');
    prism(polygon(sx, sz, 2.7, low ? 10 : 24), .16, .72, '#4a4f55', '#656b72');
  });
  /** A polished steel ribbon: broad in the middle of each sweep, turned `turn` radians. */
  const ribbon = (turn: number, spine: Spine, color: string) => {
    const c = Math.cos(turn), s = Math.sin(turn);
    const path = low ? spine : smooth(spine);
    const edges = path.map(([u, y, o, w], i) => {
      const before = path[Math.max(0, i - 1)], after = path[Math.min(path.length - 1, i + 1)];
      const du = after[0] - before[0], dy = after[1] - before[1], length = Math.hypot(du, dy) || 1;
      return [-1, 1].map(side => {
        const eu = u - side * dy / length * w / 2, ey = y + side * du / length * w / 2;
        return [sx + eu * c - o * s, .72 + Math.max(0, ey), sz + eu * s + o * c];
      });
    });
    for (let i = 1; i < edges.length; i++) body.quad(edges[i - 1][0], edges[i][0], edges[i][1], edges[i - 1][1], color);
  };
  // A long low tail, two tall curling lobes and a crossing bar, as photographed from the south-west.
  ribbon(.3, [[-2.6, .35, .3, .2], [-1.5, .65, .2, .45], [-.2, 1.25, 0, .55], [1.1, 1.35, -.2, .5], [1.8, .5, -.1, .3]], '#e1e5e7');
  ribbon(.3, [[-.3, .05, .4, .25], [-1.2, 1.4, .5, .6], [-1.45, 2.7, .4, 1.15], [-.5, 3.45, .1, .8], [.5, 2.5, -.2, .45], [.2, 1.5, -.3, .2]], '#c8cfd3');
  ribbon(.9, [[.5, .05, -.3, .3], [1.45, 1.2, -.3, .75], [1.55, 2.6, -.1, 1], [.8, 3.66, .2, .45], [0, 3.0, .3, .25]], '#b5bdc2');
  ribbon(1.7, [[-.6, .05, .1, .25], [-.2, 1.5, 0, .5], [.7, 2.2, -.1, .7], [1.3, 2.9, .1, .3]], '#d3d9dc');

  // The park's clock tower: a brick shaft, a cream belfry with clock faces and a slate spire.
  const [tx, tz] = CLOCK_AT;
  surfaced(() => surfaces.brick(), () => box(tx - 2.1, tx + 2.1, 0, 8.4, tz - 2.1, tz + 2.1, '#b0765c'));
  surfaced(() => surfaces.limestone(), () => {
    box(tx - 2.35, tx + 2.35, 8.4, 8.85, tz - 2.35, tz + 2.35, '#d9cdb0');
    box(tx - 1.85, tx + 1.85, 8.85, 12.4, tz - 1.85, tz + 1.85, '#d9cdb0');
    box(tx - 2.15, tx + 2.15, 12.4, 12.75, tz - 2.15, tz + 2.15, '#d9cdb0');
  });
  surfaced(() => surfaces.slate(), () => pyramid(tx, tz, 2.15, 12.75, 15.5, '#5d646c'));
  pyramid(tx, tz, .16, 15.2, TOWER_TOP, '#3b3f44');
  for (let turn = 0; turn < 4; turn++) {
    const c = Math.round(Math.cos(turn * Math.PI / 2)), s = Math.round(Math.sin(turn * Math.PI / 2));
    const at = (u: number, y: number, out: number) => [tx + u * c - out * s, y, tz + u * s + out * c];
    const sides = low ? 6 : 12;
    wash(WASH.sign, () => {
      for (let i = 0; i < sides; i++) {
        const a = i / sides * Math.PI * 2, b = (i + 1) / sides * Math.PI * 2;
        lights.tri(at(0, 9.95, 1.9), at(Math.cos(a) * .95, 9.95 + Math.sin(a) * .95, 1.9),
          at(Math.cos(b) * .95, 9.95 + Math.sin(b) * .95, 1.9), '#f2efe4');
      }
    });
    if (!low) {
      body.quad(at(-.05, 9.9, 1.92), at(.05, 9.9, 1.92), at(.05, 10.65, 1.92), at(-.05, 10.65, 1.92), '#23272b');
      body.quad(at(0, 9.9, 1.92), at(.55, 9.9, 1.92), at(.55, 10.0, 1.92), at(0, 10.0, 1.92), '#23272b');
    }
    for (const u of low ? [0] : [-.9, 0, .9]) {
      const half = low ? 1.1 : .3;
      body.quad(at(u - half, 11.1, 1.87), at(u + half, 11.1, 1.87), at(u + half, 12.15, 1.87), at(u - half, 12.15, 1.87), '#3a3c3e');
    }
  }

  // The bronze figure of Charlie Loudermilk, facing the theatre.
  const [bx, bz] = STATUE_AT;
  const bronze = '#5b4a39';
  surfaced(() => surfaces.granite(), () => box(bx - 1.2, bx + 1.2, 0, .5, bz - 1.2, bz + 1.2, '#a8a6a0'));
  if (low) box(bx - .3, bx + .3, .5, 2.3, bz - .22, bz + .22, bronze);
  else {
    for (const dx of [-.18, .18]) box(bx + dx - .12, bx + dx + .12, .5, 1.45, bz - .14, bz + .14, bronze);
    box(bx - .36, bx + .36, 1.45, 2.3, bz - .22, bz + .22, bronze);
    for (const dx of [-.43, .43]) box(bx + dx - .08, bx + dx + .08, 1.45, 2.22, bz - .1, bz + .1, bronze);
  }
  box(bx - .17, bx + .17, 2.27, 2.72, bz - .17, bz + .17, bronze);

  // Young street trees round the edges and two larger ones behind the lawn.
  const trees: [number, number, number][] = [
    [-42, 22, 1.7], [-28, 29, 1.5], [-13, 42, 1.9], [2, 52, 1.6], [13, 62, 1.8],
    [27, 45, 1.7], [31, 31, 1.4], [-20, 26, 2.3], [18, 54, 2.3],
  ];
  trees.forEach(([x, z, r], i) => {
    const green = i % 3 === 0 ? '#668a4b' : i % 3 === 1 ? '#789a55' : '#587b47';
    pyramid(x, z, .25, 0, r * 2.2, '#6b5540');
    clump(x, r * 2.1, z, r, green);
    if (!low) {
      clump(x - r * .55, r * 1.75, z + r * .3, r * .65, green);
      clump(x + r * .5, r * 2.5, z - r * .25, r * .6, green);
    }
  });
  // Lamp posts along the Roswell Road walk.
  for (const x of [-36, -21, 19, 29]) {
    const z = 17 + (x + 36) * .02;
    box(x - .1, x + .1, 0, 4.2, z - .1, z + .1, '#24272a');
    wash(WASH.sign, () => front(x - .28, x + .28, 4.2, 4.75, z, '#f0e4c4', lights));
  }
}

export function createBuckheadTheatre(low: boolean) {
  const site: VBuilding = { id: 'lab:buckhead-theatre', h: null, floors: null, rings: [FOOTPRINT] };
  const shell = localLandmarkShell([site], site, 'Buckhead Theatre', [0, 0], [1, 0], [], 0, 0)!;
  const ranges: { start: number; end: number; weight: number }[] = [];
  const wash: Washer = (weight, draw) => {
    const start = shell.lights.vertices, result = draw();
    ranges.push({ start, end: shell.lights.vertices, weight });
    return result;
  };
  theatre(shell, low, wash);
  park(shell, low, wash);
  const count = shell.lights.vertices;
  const model = shell.finish();
  // The lit mesh takes the City's existing night-wash program, weighted per vertex, so the front,
  // signs and doorway differ without another draw.
  const lamps = model.group.children[1] as Mesh;
  const weights = new Float16BufferAttribute(new Uint16Array(count), 1);
  for (const { start, end, weight } of ranges) for (let i = start; i < end; i++) weights.setX(i, weight);
  lamps.geometry.setAttribute('aWash', weights);
  const night = { value: 0 };
  (lamps.material as MeshLambertMaterial).dispose();
  lamps.material = nightWash(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), night);
  model.group.traverse(o => { if (o instanceof Mesh) compactAttributes(o.geometry); });
  return { ...model, setNight(value: number) { night.value = value; } };
}

/** The distant stand-in: the block, the sign, the clock tower and the park's ground in one mesh. */
export function createBuckheadTheatreFar() {
  const b = new Builder();
  const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) => {
    const c: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    c.forEach(([x, z], i) => {
      const [u, v] = c[(i + 1) % 4];
      b.quad([x, y0, z], [x, y1, z], [u, y1, v], [u, y0, v], color);
    });
    b.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], color);
  };
  block(-HALF_FRONT, HALF_FRONT, 0, PARAPET, -22, 0, CREAM);
  block(-3.8, 3.8, 5.4, BLADE_TOP, 0, 1.2, BURGUNDY);
  block(CLOCK_AT[0] - 2.1, CLOCK_AT[0] + 2.1, 0, 12.5, CLOCK_AT[1] - 2.1, CLOCK_AT[1] + 2.1, '#b0765c');
  b.tri([PARK[0][0], .05, PARK[0][1]], [PARK[2][0], .05, PARK[2][1]], [PARK[1][0], .05, PARK[1][1]], '#8a9a70');
  const mesh = new Mesh(compactAttributes(b.geometry({ byteNormals: true })), new StaticLandmarkMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  const group = new Group();
  group.name = 'Buckhead Theatre (far)';
  group.add(mesh);
  return group;
}
