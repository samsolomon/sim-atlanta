/**
 * MARTA CQ400 (Stadler, 4-car sets with open gangways), modelled from reference photos.
 *
 * - Matte light-grey body with a softly rounded roof.
 * - Cab car: a raked, rounded nose lofted from the body section, its face one dark mask framed
 *   by the grey sides; a wide driver's pane and an offset end door with its own window; a
 *   destination display across the top; a flush line-colour light down both mask edges that
 *   turns in under the windows; corner light clusters (white leading, red tail); grey bumper
 *   blocks with vents; and a lit bar where the operator's wordmark sits (we show no logos).
 * - Sides: dark windows with rounded corners, three door pairs with line-colour indicator bars,
 *   and the floor-height stripe: a teal/gold/orange chevron at each nose, then a band that runs
 *   blue → gold → orange along the set.
 * - Open gangway bellows between cars of a set; bogies and an equipment skirt below; roof HVAC.
 *
 * Dimensions are estimates (about 75 ft long, 10.5 ft wide); proportions follow photos.
 * Every car faces +z; origin at the centre of the car, top of rail.
 *
 * Per-vertex `aKind` (read by `cq400Material`):
 *   0 fixed colour   1 headlight (lit when leading)   2 tail light (lit at the tail)
 *   3 glass (warm interior glow at night)   5 line-colour LED (always lit)
 *   6 name-bar (white leading, red tail, dark in the middle of a train)   7 destination display
 *   8 corner light cluster (white leading, red tail)
 *   9 cab chevron light (line colour; dark on a cab coupled inside a train)
 */
import * as THREE from 'three';

export const CAR_LENGTH = 22.9;
export const CAR_GAP = 0.9; // gangway between cars
export const CAR_WIDTH = 3.2;
const W = CAR_WIDTH;
const FLOOR = 1.12;
/** Car floor above the railhead (the model's origin), metres. */
export const CAR_FLOOR = FLOOR;
const ROOF = 3.78;

export const LINE_COLORS = { red: '#d1282f', gold: '#e0b129', blue: '#1474c4', green: '#13a44f' } as const;
export type MartaLine = keyof typeof LINE_COLORS;

const C = {
  body: '#c3c7ca', // matte light grey (reads warmer in sun)
  bodyShade: '#b2b6ba',
  roof: '#aeb2b6',
  mask: '#15181d', // the dark front mask
  frontGlass: '#36404d',
  seam: '#2e333b',
  vent: '#121418',
  coupler: '#3a3d42',
  glass: '#1d232b',
  frame: '#2b3038',
  under: '#34373d',
  bogie: '#2a2c31',
  wheel: '#55585e',
  gangway: '#3b3e44',
  hvac: '#a9adb2',
  door: '#bfc3c6',
  teal: '#1fa79b',
  gold: '#efbd2f',
  orange: '#ec8a2b',
  blue: '#2f6fc0',
};

/** Body cross-section (x across, y up), counter-clockwise, top of rail at y = 0. */
const SECTION: [number, number][] = [
  [-W / 2 + 0.12, FLOOR - 0.25],
  [W / 2 - 0.12, FLOOR - 0.25],
  [W / 2, FLOOR + 0.1],
  [W / 2, 3.15],
  [W / 2 - 0.12, 3.45],
  [W / 2 - 0.42, 3.66],
  [W / 2 - 0.9, ROOF],
  [-W / 2 + 0.9, ROOF],
  [-W / 2 + 0.42, 3.66],
  [-W / 2 + 0.12, 3.45],
  [-W / 2, 3.15],
  [-W / 2, FLOOR + 0.1],
];

class Kit {
  pos: number[] = [];
  col: number[] = [];
  kind: number[] = [];
  private c = new THREE.Color();
  tri(a: number[], b: number[], d: number[], color: string, kind: number) {
    this.c.set(color);
    this.pos.push(...a, ...b, ...d);
    for (let i = 0; i < 3; i++) {
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.kind.push(kind);
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], color: string, kind: number) {
    this.tri(a, b, c, color, kind);
    this.tri(a, c, d, color, kind);
  }
  geo(g: THREE.BufferGeometry, color: string, kind: number, m?: THREE.Matrix4) {
    const gg = g.index ? g.toNonIndexed() : g;
    if (m) gg.applyMatrix4(m);
    const p = gg.attributes.position.array;
    this.c.set(color);
    for (let i = 0; i < p.length; i++) this.pos.push(p[i]);
    for (let i = 0; i < p.length / 3; i++) {
      this.col.push(this.c.r, this.c.g, this.c.b);
      this.kind.push(kind);
    }
  }
  box(w: number, h: number, l: number, x: number, y: number, z: number, color: string, kind = 0, m?: THREE.Matrix4) {
    const g = new THREE.BoxGeometry(w, h, l);
    g.translate(x, y, z);
    this.geo(g, color, kind, m);
  }
  /** Extrude the body section along z from z0 to z1. */
  section(z0: number, z1: number, color: string) {
    const sh = new THREE.Shape(SECTION.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false });
    g.translate(0, 0, z0);
    this.geo(g, color, 0);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.computeVertexNormals();
    return g;
  }
}

/**
 * The cab nose as one continuous surface: z = zb + F(x, y) over the body section. It is rounded
 * in plan (the corners sweep back), nearly upright below the windscreen and raked toward the
 * roof. The dark mask, the windscreen, the lights and the grey corner wraps all lie on this one
 * surface, so nothing floats or sticks out. Simplified for diorama scale: one shield-shaped
 * windscreen (no end door) and one continuous line-colour chevron.
 */
const NOSE_LEN = 2.1;
const CAB_WIN_BACK = 1.35; // cab side window centre, measured back from where the nose starts
const Y_BOT = FLOOR - 0.25;

/** Half-width of the body section at height y. */
function halfWidth(y: number) {
  const right = SECTION.filter(([x]) => x > 0).sort((p, q) => p[1] - q[1]);
  if (y <= right[0][1]) return right[0][0];
  for (let i = 1; i < right.length; i++) {
    const [x0, y0] = right[i - 1];
    const [x1, y1] = right[i];
    if (y <= y1) return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1);
  }
  return right[right.length - 1][0];
}

function noseDepth(x: number, y: number) {
  const ax = Math.min(1, Math.abs(x) / (W / 2));
  const t = Math.min(1, Math.max(0, (y - 1.5) / (ROOF - 1.5)));
  // Profile photos: upright up to the light line, then a straight rake back to the roof,
  // with only a small round-over where it meets the roof.
  const rake = 0.1 + (NOSE_LEN - 0.3) * t + 0.15 * Math.pow(t, 6);
  const plan = 1 - 0.12 * Math.pow(ax, 2.0) - 0.18 * Math.pow(ax, 8); // slightly rounded corners
  return Math.max(0.02, (NOSE_LEN - rake) * plan);
}

/** The chevron light's path on the face: down each mask edge, then in to meet below the screen. */
function chevronPath(): [number, number][] {
  const side: [number, number][] = [];
  for (let y = 3.28; y >= 1.98; y -= 0.08) side.push([W / 2 - 0.18 - (3.28 - y) * 0.02, y]);
  const x0 = side[side.length - 1][0];
  for (let i = 1; i <= 10; i++) {
    const f = i / 10;
    side.push([x0 * (1 - f), 1.98 - 0.16 * f]); // in and slightly down to the centre
  }
  // Left half runs top → point; right half point → top, sharing the point.
  const left = side.map(([x, y]) => [-x, y] as [number, number]);
  const right = [...side].reverse();
  return [...left, ...right.slice(1)];
}

function addNose(k: Kit, zb: number, line: string) {
  const NU = 28;
  // Rows: uniform, plus every body-section vertex height, so the nose meets the body's
  // chamfers exactly (otherwise its edge steps across them and the seam looks ragged).
  const vs = [...new Set([...Array.from({ length: 25 }, (_, j) => j / 24), ...SECTION.map(([, y]) => (y - Y_BOT) / (ROOF - Y_BOT))].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 1e5) / 1e5))].sort((a, b) => a - b);
  const NV = vs.length - 1;
  const pt = (u: number, vi: number) => {
    const y = Y_BOT + (ROOF - Y_BOT) * vi;
    const x = u * halfWidth(y);
    return [x, y, zb + noseDepth(x, y)];
  };
  const at = (x: number, y: number, lift = 0) => [x, y, zb + noseDepth(x, y) + lift];
  const region = (x: number, y: number, u: number) => {
    const ax = Math.abs(x);
    if (Math.abs(u) > 0.94) return C.body; // grey wraps round the corners
    // Grey under the bumper panels too, so no dark mask can show at the curved corner.
    // (Kept well inside the panel's edges so the grid's stair-steps never show.)
    if (y < 1.22 && ax > 0.92) return C.body;
    return C.mask;
  };
  // Front surface.
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const u0 = -1 + (2 * i) / NU;
      const u1 = -1 + (2 * (i + 1)) / NU;
      const a = pt(u0, vs[j]);
      const b = pt(u1, vs[j]);
      const c = pt(u1, vs[j + 1]);
      const d = pt(u0, vs[j + 1]);
      k.quad(a, b, c, d, region((a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + d[1]) / 2, (u0 + u1) / 2), 0);
    }
  // Shell walls: from the body end (z = zb) out to the front surface, all round the outline.
  const wall = (p: number[], q: number[], color: string) => k.quad([p[0], p[1], zb], [q[0], q[1], zb], q, p, color, 0);
  for (let j = 0; j < NV; j++) {
    wall(pt(1, vs[j]), pt(1, vs[j + 1]), C.body);
    wall(pt(-1, vs[j + 1]), pt(-1, vs[j]), C.body);
  }
  for (let i = 0; i < NU; i++) {
    const u0 = -1 + (2 * i) / NU;
    const u1 = -1 + (2 * (i + 1)) / NU;
    wall(pt(u1, 1), pt(u0, 1), C.body);
    wall(pt(u0, 0), pt(u1, 0), C.under);
  }

  /** A flush panel on the front surface between x0..x1, y0..y1. */
  const face = (x0: number, x1: number, y0: number, y1: number, color: string, kind: number, lift = 0.012, nx = 6, ny = 3) => {
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const xa = x0 + ((x1 - x0) * i) / nx;
        const xb = x0 + ((x1 - x0) * (i + 1)) / nx;
        const ya = y0 + ((y1 - y0) * j) / ny;
        const yb = y0 + ((y1 - y0) * (j + 1)) / ny;
        k.quad(at(xa, ya, lift), at(xb, ya, lift), at(xb, yb, lift), at(xa, yb, lift), color, kind);
      }
  };
  // The nose's grey side panel: one triangular window. Its back edge is vertical, its bottom
  // flat, and its long edge follows the rake of the nose.
  for (const s2 of [-1, 1]) {
    const x = s2 * (W / 2 + 0.012);
    const front = (y: number) => zb + noseDepth(s2 * (W / 2 - 0.02), y) - 0.22;
    const y0 = 2.05;
    const y1 = 3.14;
    const back = zb + 0.08; // reaches back close to where the nose meets the body
    for (const [inset, color, kind, dx] of [[0, C.frame, 0, 0], [0.05, C.glass, 3, 0.004]] as [number, string, number, number][]) {
      const xx = x + s2 * dx;
      k.tri([xx, y0 + inset, back + inset], [xx, y0 + inset, front(y0) - inset * 2.2], [xx, y1 - inset * 2.2, back + inset], color, kind);
      k.tri([xx, y0 + inset, back + inset], [xx, y1 - inset * 2.2, back + inset], [xx, y0 + inset, front(y0) - inset * 2.2], color, kind);
    }
  }
  // The cab's one side window, centred in the grey section between the nose and first door.
  for (const s2 of [-1, 1]) {
    k.box(0.03, 1.16, 1.2, s2 * (W / 2 + 0.006), 2.6, zb - CAB_WIN_BACK, C.frame, 0);
    k.box(0.04, 1.04, 1.06, s2 * (W / 2 + 0.01), 2.6, zb - CAB_WIN_BACK, C.glass, 3);
  }
  // One shield-shaped windscreen: full width at the top, tapering toward the chevron's point.
  const shield = (lift: number, inset: number, color: string, kind: number) => {
    const NX = 14;
    const NY = 8;
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const v0 = j / NY;
        const v1 = (j + 1) / NY;
        const P = (u: number, v: number) => {
          const y = 2.12 + inset + (3.18 - inset - (2.12 + inset)) * v;
          const half = (W / 2 - 0.34 - inset) * (0.62 + 0.38 * v);
          // The bottom edge dips toward the centre, echoing the chevron.
          const yy = y - (1 - v) * (1 - Math.abs(u)) * 0.12;
          return at(u * half, yy, lift);
        };
        const u0 = -1 + (2 * i) / NX;
        const u1 = -1 + (2 * (i + 1)) / NX;
        k.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), color, kind);
      }
  };
  shield(0.008, -0.04, C.seam, 0);
  shield(0.014, 0, C.frontGlass, 3);
  // Destination display across the top of the mask.
  face(-1.12, 1.12, 3.3, 3.5, '#ffb84a', 7, 0.035, 12, 3);
  // The line-colour chevron: one continuous lit band.
  // One continuous ribbon with shared (mitred) corners, so the halves meet cleanly at the point.
  const path = chevronPath();
  const width = (x: number, y: number) => {
    const cx = Math.abs(x) / (W / 2 - 0.18);
    return y > 2.0 ? 0.038 : 0.038 + 0.075 * Math.pow(1 - cx, 1.3); // thicker toward the point
  };
  const edgePts: [number[], number[]][] = path.map(([x, y], i) => {
    const [xp, yp] = path[Math.max(0, i - 1)];
    const [xn, yn] = path[Math.min(path.length - 1, i + 1)];
    let dx = xn - xp;
    let dy = yn - yp;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const w = width(x, y);
    return [at(x + dy * w, y - dx * w, 0.018), at(x - dy * w, y + dx * w, 0.018)];
  });
  for (let i = 1; i < edgePts.length; i++) {
    const [a, d] = edgePts[i - 1];
    const [b, c] = edgePts[i];
    // Keep every quad facing forward (+z), whichever way the path runs.
    const nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (nz >= 0) k.quad(a, b, c, d, line, 9);
    else k.quad(a, d, c, b, line, 9);
  }
  // Small red tail lights at each end of the destination display, and under each corner cluster.
  for (const s2 of [-1, 1]) {
    face(s2 > 0 ? 1.15 : -1.27, s2 > 0 ? 1.27 : -1.15, 3.32, 3.48, '#ffffff', 2, 0.03, 1, 1);
    face(s2 > 0 ? 1.26 : -1.38, s2 > 0 ? 1.38 : -1.26, 1.36, 1.5, '#ffffff', 2, 0.022, 1, 1);
  }
  // Light clusters at the lower outer corners: white when leading, red at the tail.
  for (const s2 of [-1, 1]) face(s2 > 0 ? 1.26 : -1.38, s2 > 0 ? 1.38 : -1.26, 1.52, 1.8, '#ffffff', 8, 0.02, 1, 3);
  // Bumper blocks: clean grey rectangles on the surface, each with a dark vent.
  for (const s2 of [-1, 1]) {
    const xo = 1.54; // out to (and under) the grey corner wrap, so there's no notch
    face(s2 > 0 ? 0.74 : -xo, s2 > 0 ? xo : -0.74, Y_BOT + 0.005, 1.32, C.body, 0, 0.016, 10, 4);
    face(s2 > 0 ? 0.94 : -1.4, s2 > 0 ? 1.4 : -0.94, 0.97, 1.2, C.vent, 0, 0.02, 4, 2);
  }
  // Vent slats on the bumpers, and the lit bar where the wordmark sits (no logo).
  for (const s2 of [-1, 1]) for (let v = 0; v < 3; v++) face(s2 > 0 ? 0.97 : -1.37, s2 > 0 ? 1.37 : -0.97, 1.01 + v * 0.06, 1.03 + v * 0.06, C.bodyShade, 0, 0.03, 4, 1);
  face(-0.4, 0.4, 1.02, 1.16, '#ffffff', 6, 0.016, 4, 1);
  // Coupler below the nose (the one part that really does stick out).
  const zf = zb + noseDepth(0, Y_BOT);
  k.box(0.42, 0.3, 0.55, 0, 0.72, zf + 0.05, C.coupler, 0);
  k.box(0.3, 0.16, 0.3, 0, 0.62, zf + 0.37, '#8a8f94', 0);
}

/** Clip a polygon to the horizontal band y0 ≤ y ≤ y1. */
function clipY(poly: [number, number][], y0: number, y1: number): [number, number][] {
  const clip = (pts: [number, number][], keep: (p: [number, number]) => boolean, yy: number) => {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (keep(a)) out.push(a);
      if (keep(a) !== keep(b)) {
        const t = (yy - a[1]) / (b[1] - a[1]);
        out.push([a[0] + (b[0] - a[0]) * t, yy]);
      }
    }
    return out;
  };
  return clip(clip(poly, (p) => p[1] >= y0, y0), (p) => p[1] <= y1, y1);
}

/** Floor-height stripe segment on both sides from z0 to z1. */
function stripe(k: Kit, z0: number, z1: number, color: string) {
  // Same slanted ends as the chevrons, so the stripe and chevrons read as one piece.
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(0.03, 0.15, z1 - z0);
    g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, STRIPE_SKEW, 1, 0, 0, 0, 0, 1));
    g.translate(s * (W / 2 + 0.01), 1.36, (z0 + z1) / 2);
    k.geo(g, color, 0);
  }
}
const STRIPE_SKEW = 0.9;

/** The short blue/yellow/orange chevrons on the rounded cab end, leading into the long stripe. */
function chevron(k: Kit, zStart: number, dir: 1 | -1) {
  const cols = [C.blue, C.gold, C.orange]; // from the nose: blue, yellow, orange
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const zc = zStart - dir * (0.25 + i * 0.36);
      // A parallelogram: skew the box so its ends slant like the real chevron.
      const g = new THREE.BoxGeometry(0.03, 0.15, 0.34);
      const skew = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, dir * STRIPE_SKEW, 1, 0, 0, 0, 0, 1);
      g.applyMatrix4(skew);
      g.translate(s * (W / 2 + 0.012), 1.36, zc);
      k.geo(g, cols[i], 0);
    }
  }
}

/** Door-pair centres along each car (metres from the car's middle, +z toward a cab), both sides; 1.62 m wide. */
export const CQ400_DOORS = { cab: [-8.4, -1.6, 5.2], middle: [-7.2, 0, 7.2], width: 1.62 } as const;

export interface CarSpec {
  cab: boolean; // a driving end at +z
  /** Position of this car's middle in the set (0 front … 1 rear), for the stripe colours. */
  u0: number;
  u1: number;
}


export function cq400Geometry(spec: CarSpec, line: string, separateGear = false) {
  const k = new Kit();
  const L = CAR_LENGTH;
  const h = L / 2;
  const noseStart = spec.cab ? h - NOSE_LEN : h;
  k.section(-h, noseStart, C.body);
  if (spec.cab) addNose(k, noseStart, line);
  // Gangway bellows: full-height at the non-cab end(s), so a set reads as one walk-through train.
  k.box(W - 0.35, 2.6, CAR_GAP / 2 + 0.05, 0, 2.3, -h - CAR_GAP / 4, C.gangway, 0);
  if (!spec.cab) k.box(W - 0.35, 2.6, CAR_GAP / 2 + 0.05, 0, 2.3, h + CAR_GAP / 4, C.gangway, 0);
  // Roof: a darker cap strip and two HVAC pods.
  k.box(W - 1.9, 0.04, noseStart + h - 1.2, 0, ROOF + 0.01, (noseStart - h) / 2, C.roof, 0);
  // Roof equipment sits under smooth, low fairings: only slight bumps show.
  for (const z of [-6.2, 4.6]) {
    k.box(1.7, 0.09, 3.4, 0, ROOF + 0.045, z - (spec.cab ? 0.6 : 0), C.roof, 0);
    k.box(1.3, 0.05, 2.8, 0, ROOF + 0.11, z - (spec.cab ? 0.6 : 0), C.roof, 0);
  }
  // Doors (three pairs a side) with line-colour indicator bars above.
  const doors = spec.cab ? CQ400_DOORS.cab : CQ400_DOORS.middle;
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.006);
    for (const dz of doors) {
      k.box(0.03, 2.05, 1.62, x, FLOOR + 1.05, dz, C.door, 0);
      k.box(0.035, 1.0, 0.36, x, 2.55, dz - 0.4, C.glass, 3);
      k.box(0.035, 1.0, 0.36, x, 2.55, dz + 0.4, C.glass, 3);
      k.box(0.04, 2.05, 0.04, x, FLOOR + 1.05, dz, C.frame, 0); // centre seam
      k.box(0.04, 0.06, 1.05, s * (W / 2 + 0.02), 3.24, dz, line, 5); // indicator bar
    }
    // Windows: dark, with a frame, in the bays between doors (3 per bay, fewer at the ends).
    // On a cab car the bay between the last door and the nose is plain grey with only the
    // cab's own side window (drawn with the nose), so it gets no passenger windows.
    const edges = [-h + 0.8, ...doors.flatMap((d) => [d - 1.0, d + 1.0]), noseStart - (spec.cab ? 0.9 : 0.8)];
    if (spec.cab) edges.splice(edges.length - 2, 2);
    for (let b = 0; b < edges.length; b += 2) {
      const z0 = edges[b];
      const z1 = edges[b + 1];
      const span = z1 - z0;
      if (span < 1.2) continue;
      const n = span > 4.5 ? 3 : span > 2.6 ? 2 : 1;
      const wl = Math.min(1.25, (span - 0.4 * (n + 1)) / n);
      const gap = (span - n * wl) / (n + 1);
      for (let i = 0; i < n; i++) {
        const zc = z0 + gap + wl / 2 + i * (wl + gap);
        k.box(0.03, 1.06, wl + 0.1, x, 2.56, zc, C.frame, 0);
        k.box(0.04, 0.94, wl, x + s * 0.004, 2.56, zc, C.glass, 3);
      }
    }
  }
  // Stripe: chevron behind the nose, then the colour band along the car.
  const zA = -h + 0.2;
  // On a cab car the three short chevrons sit forward on the nose's grey side panel and the
  // long stripe runs up to meet them.
  const chevFront = noseStart + 1.15;
  const zB = spec.cab ? chevFront - 0.25 - 3 * 0.36 + 0.02 : h - 0.2;
  if (spec.cab) chevron(k, chevFront, 1);
  // Each car: blue, then yellow, then orange, starting from the end that faces the cab
  // (+z here; cars in the rear half of a set are turned round). All segments slant the same way.
  const bands: [number, string][] = [
    [0.42, C.blue],
    [0.26, C.gold],
    [0.32, C.orange],
  ];
  let zHi = zB;
  for (const [frac, color] of bands) {
    const zLo = zHi - (zB - zA) * frac;
    stripe(k, zLo, zHi, color);
    zHi = zLo;
  }

  // Underframe skirt, equipment and bogies.
  k.box(W - 0.4, 0.5, L - 5.5, 0, FLOOR - 0.45, -0.4, C.under, 0);
  if (separateGear) return k.geometry();
  const wheel = new THREE.CylinderGeometry(0.42, 0.42, 0.13, 12).rotateZ(Math.PI / 2);
  for (const bz of [-7.75, 7.0]) {
    k.box(2.1, 0.32, 2.5, 0, 0.8, bz, C.bogie, 0);
    for (const s of [-1, 1]) {
      k.box(0.16, 0.38, 2.75, s * 1.0, 0.55, bz, C.bogie, 0);
      for (const wz of [-1.05, 1.05]) {
        const g = wheel.clone();
        g.translate(s * 0.74, 0.42, bz + wz);
        k.geo(g, C.wheel, 0);
      }
    }
  }
  return k.geometry();
}

/** Strip Low. Three separated panes match the light from the individual
 * windows and door glass at the switch distance. No overlapping
 * decals on the sides, even at a shallow viewing angle. */
export function cq400LowGeometry() {
  const k = new Kit(), h = CAR_LENGTH / 2, w = W / 2;
  // Match the full cab's rake. A vertical windscreen nearly disappears
  // from an elevated camera, even with identical night emission.
  const front = (y: number) => h - .78 * (y - .85);
  const point = (x: number, y: number, z: number) => [x,y,z === h ? front(y) : z];
  for (const s of [-1, 1]) {
    const side = (x: number, y: number, u: number, v: number, paint: string, kind = 0, a = -h, b = h) =>
      k.quad(point(s*x,y,s*a), point(s*u,v,s*a), point(s*u,v,s*b), point(s*x,y,s*b), paint, kind);
    side(1.18, 0, 1.18, .85, C.bogie, 0, -9.6, 9.6);
    side(w, .85, w, 1.16, C.bodyShade);
    side(w, 1.16, w, 1.43, C.blue);
    side(w, 1.43, w, 2.06, C.body);
    const edges = [-h, -9.4, -5.6, -1.9, 1.9, 5.6, 9.4, h];
    for (let i = 1; i < edges.length; i++) {
      const pane = i % 2 === 0;
      side(w, 2.06, w, 2.92, pane ? C.glass : C.door, pane ? 3 : 0, edges[i-1], edges[i]);
    }
    side(w, 2.92, 1.1, ROOF, C.door);
    const z = s*h;
    k.quad([-s*w,.85,z], [s*w,.85,z], point(s*w,2.92,z), point(-s*w,2.92,z), C.mask, 0);
    k.quad(point(-s*w,2.92,z), point(s*w,2.92,z), point(s*1.1,ROOF,z), point(-s*1.1,ROOF,z), C.roof, 0);
  }
  k.quad([-1.1,ROOF,-h], point(-1.1,ROOF,h), point(1.1,ROOF,h), [1.1,ROOF,-h], C.roof, 0);
  const face = (x: number, y: number) => [x,y,front(y)+.03];
  // The lit windscreen and display read as one patch at this scale.
  // Display and marker roles keep both dark at internal car ends.
  k.quad(face(-1.16,1.92), face(1.16,1.92), face(1.05,3.44), face(-1.05,3.44), '#b6b1a4', 7);
  for (const x of [-1.24,1.24])
    k.quad(face(x-.16,1.49), face(x+.16,1.49), face(x+.16,1.8), face(x-.16,1.8), C.mask, 8);
  return k.geometry();
}

/**
 * One shared distant car for moving sets and parked stock. The outer ends face +z
 * in car space. Role zero darkens the end markers at internal couplings. Keep the
 * normal car transform, gap, roof, colours and material, even in the emergency form.
 */
export function cq400DistantGeometry(form: 'distant' | 'box' = 'distant', front: 'cab' | 'middle' | 'batch' = 'cab') {
  const k = new Kit();
  const h = CAR_LENGTH / 2;
  if (form === 'box') {
    k.box(W, ROOF - 0.8, CAR_LENGTH, 0, (ROOF + 0.8) / 2, 0, C.body);
    k.box(2.4, 0.8, CAR_LENGTH - 3, 0, 0.4, 0, C.bogie);
    return k.geometry();
  }

  k.section(-h, h, C.body);
  k.box(W - 0.4, 0.5, CAR_LENGTH - 5.5, 0, FLOOR - 0.45, -0.4, C.under);
  for (const z of [-7.75, 7]) k.box(2.2, 0.95, 2.75, 0, 0.475, z, C.bogie);
  for (const z of [-6.2, 4.6]) k.box(1.7, 0.13, 3.4, 0, ROOF + 0.065, z, C.roof);
  k.box(W - 0.35, 2.6, CAR_GAP / 2, 0, 2.3, -h - CAR_GAP / 4, C.gangway);

  // In the shared batch, retract this half into the body for either
  // outer cab. A parked singleton can request the middle explicitly.
  if (front !== 'cab') k.box(W - 0.35, 2.6, CAR_GAP / 2, 0, 2.3, h + CAR_GAP / 4, C.gangway, front === 'batch' ? -1 : 0);

  // Flush panes instead of boxes. Reverse winding on the opposite side.
  for (const s of [-1, 1]) {
    const side = (z: number, width: number, y: number, height: number, paint: string, kind = 0) => {
      const x = s * (W / 2 + 0.02);
      const a = z - s * width / 2, b = z + s * width / 2;
      k.quad([x, y, a], [x, y + height, a], [x, y + height, b], [x, y, b], paint, kind);
    };
    for (const z of CQ400_DOORS.middle) {
      for (const offset of [-0.4, 0.4]) side(z + offset, 0.36, 2.05, 1, C.glass, 3);
      side(z, 0.07, 1.52, 1.55, C.frame);
      side(z, 1.05, 3.08, 0.06, C.blue, 5);
    }
    for (const z of [-9.6, -5.2, -3.6, -2, 2, 3.6, 5.2, 9.6]) side(z, 1.25, 2.09, 0.94, C.glass, 3);
    side(-7.65, 7.2, 1.25, 0.23, C.orange);
    side(-1.125, 5.85, 1.25, 0.23, C.gold);
    side(6.525, 9.45, 1.25, 0.23, C.blue);
  }
  const face = (x: number, y: number, w: number, height: number, kind: number) => {
    const z = h + (kind ? 0.04 : 0.02);
    k.quad([x-w/2,y,z], [x+w/2,y,z], [x+w/2,y+height,z], [x-w/2,y+height,z], C.mask, kind);
  };
  face(0, 1.2, 2.7, 2.15, 0);
  for (const x of [-1, 1]) face(x, 1.45, 0.35, 0.3, 8);
  face(0, 1.86, 2.35, 0.1, 9);
  face(0, 3.04, 1.3, 0.14, 6);
  return k.geometry();
}

/** Private seam study. Local origin is the wheel tread at the axle or bogie pivot. */
export function cq400StudyGear() {
  const bogie=new Kit(), axle=new Kit();
  bogie.box(2.1,.32,2.5,0,.8,0,C.bogie);
  for(const side of [-1,1]){
    bogie.box(.16,.38,2.75,side, .55,0,C.bogie);
    const wheel=new THREE.CylinderGeometry(.42,.42,.13,12).rotateZ(Math.PI/2);
    wheel.translate(side*.74,.42,0);
    axle.geo(wheel,C.wheel,0);
    wheel.dispose();
  }
  return {bogie:bogie.geometry(),axle:axle.geometry()};
}

// One instanced bogie and its two independently posed wheelsets. Negative
// kinds select a transform only, never an emissive fragment treatment.
export function cq400RunningGear() {
  const { bogie, axle } = cq400StudyGear();
  const k = new Kit();
  for (const [g, kind] of [[bogie, 0], [axle, -2], [axle, -3]] as const) {
    k.pos.push(...g.attributes.position.array);
    k.col.push(...g.attributes.color.array);
    k.kind.push(...Array(g.attributes.position.count).fill(kind));
  }
  bogie.dispose();
  axle.dispose();
  return k.geometry();
}

/**
 * Material for one car. `role`: 1 = the leading cab end (white lights and name bar),
 * −1 = the tail end (red), 0 = no lit end (middle cars, or cabs coupled inside a train).
 */
/** City pads every CQ400 clip set (board edges, edges + a tunnel mouth, the North Line portal) to this
 * many planes: three.js compiles one program per plane count, so they all share one program. */
export const CQ400_CLIP_PLANES = 5;
const NEVER_CLIP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6);

declare const __CITY_STRIP__: boolean;
export function cq400Material(line: string, role: { value: number }, night: { value: number }, clip?: THREE.Plane[], batch = false) {
  if (clip && clip.length > CQ400_CLIP_PLANES) throw new Error(`CQ400 takes at most ${CQ400_CLIP_PLANES} clip planes`);
  const planes = clip ? [...clip, ...Array.from({ length: CQ400_CLIP_PLANES - clip.length }, () => NEVER_CLIP)] : null;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: planes });
  const lineCol = { value: new THREE.Color(line) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRole: role, uNight: night, uLine: lineCol });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKind;\nvarying float vKind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = aKind;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRole;\nuniform float uNight;\nuniform vec3 uLine;\nvarying float vKind;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float lead = step(0.5, uRole);
        float tail = step(0.5, -uRole);
        if (vKind > 0.5 && vKind < 1.5) diffuseColor.rgb = mix(vec3(0.35), vec3(1.0, 0.97, 0.88), lead);
        else if (vKind > 1.5 && vKind < 2.5) diffuseColor.rgb = mix(vec3(0.25, 0.08, 0.08), vec3(1.0, 0.12, 0.1), tail);
        else if (vKind > 4.5 && vKind < 5.5) diffuseColor.rgb = uLine;
        else if (vKind > 5.5 && vKind < 6.5) diffuseColor.rgb = lead > 0.5 ? vec3(1.0) : tail > 0.5 ? vec3(1.0, 0.1, 0.08) : vec3(0.18);
        else if (vKind > 7.5 && vKind < 8.5) diffuseColor.rgb = lead > 0.5 ? vec3(1.0, 0.97, 0.9) : tail > 0.5 ? vec3(1.0, 0.1, 0.08) : vec3(0.22);
        else if (vKind > 8.5) diffuseColor.rgb = uLine * mix(0.25, 1.0, step(0.5, abs(uRole)));
        else if (vKind > 6.5 && vKind < 7.5) diffuseColor.rgb *= mix(0.15, 1.0, step(0.5, abs(uRole)));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float glow = 0.35 + 1.5 * uNight;
        if (vKind > 0.5 && vKind < 1.5) totalEmissiveRadiance += diffuseColor.rgb * lead * glow;
        if (vKind > 1.5 && vKind < 2.5) totalEmissiveRadiance += diffuseColor.rgb * tail * glow;
        if (vKind > 2.5 && vKind < 3.5) totalEmissiveRadiance += vec3(1.0, 0.93, 0.78) * uNight * 0.7;
        if (vKind > 4.5 && vKind < 5.5) totalEmissiveRadiance += uLine * (0.8 + 1.4 * uNight);
        if (vKind > 5.5 && vKind < 6.5) totalEmissiveRadiance += diffuseColor.rgb * max(lead, tail) * glow;
        if (vKind > 6.5 && vKind < 7.5) totalEmissiveRadiance += diffuseColor.rgb * step(0.5, abs(uRole)) * (0.5 + uNight);
        if (vKind > 7.5 && vKind < 8.5) totalEmissiveRadiance += diffuseColor.rgb * max(lead, tail) * glow;
        if (vKind > 8.5) totalEmissiveRadiance += uLine * (0.8 + 1.4 * uNight) * step(0.5, abs(uRole));`,
      );
    // Study HTML served directly by middleware may omit the Vite client.
    // Use the same shader for ordinary cars and all strip batches.
    // Uniform selection keeps singleton prewarm and all existing clips.
    if (typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__) {
      sh.uniforms.uRailBatch = { value: batch };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          uniform bool uRailBatch;
          uniform float uRole;
          uniform vec3 uLine;
          attribute mat4 railFrame;
          attribute vec4 railService;
          attribute mat3 axleA, axleB;
          mat4 partFrame(float kind) {
            if (kind > -1.5) return railFrame;
            mat3 pose = kind > -2.5 ? axleA : axleB;
            return mat4(vec4(pose[0],0.), vec4(pose[1],0.),
              vec4(cross(pose[0],pose[1]),0.), vec4(pose[2],1.));
          }
          varying vec4 vService;`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          mat4 railPart;
          if (uRailBatch) {
            railPart = partFrame(aKind);
            objectNormal = mat3(railPart) * objectNormal;
          }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vService = uRailBatch ? railService : vec4(uLine,uRole);
          if (uRailBatch) {
            if (aKind == -1.0 && abs(railService.w) > 0.5 && railService.w < 2.5) transformed = vec3(0.);
            transformed = (railPart * vec4(transformed,1.)).xyz;
          }`);
      sh.vertexShader = sh.vertexShader.replace('vKind = aKind;',
        'vKind = vService.w > 1.5 ? (position.y > 3.4 && normal.y > 0.99 ? -4.0 : 0.0) : aKind;');
      sh.fragmentShader = sh.fragmentShader
        // Roles 2 and 3 denote unpowered parked cabs and middle cars.
        // Only the roof takes reflected mast light, as on the Low shell.
        .replace('float lead =', 'if (vService.w > 1.5) diffuseColor.rgb *= 1.0 - vKind * uNight * vec3(2.3,1.55,0.72);\nfloat lead =')
        .replace('uniform float uRole;', 'varying vec4 vService;')
        .replace('uniform vec3 uLine;', '')
        .replaceAll('uLine','vService.rgb').replaceAll('uRole','vService.w');
    }
  };
  m.customProgramCacheKey = () => 'cq400';
  return m;
}

/** The cars of a train: 4-car sets [cab, mid, mid, cab-reversed]; `sets` = 1 (4 cars) or 2 (8). */
export function cq400Consist(sets: 1 | 2) {
  const cars: { spec: CarSpec; flip: boolean; litEnd: boolean }[] = [];
  for (let sI = 0; sI < sets; sI++) {
    const first = sI === 0;
    const last = sI === sets - 1;
    cars.push({ spec: { cab: true, u0: 0, u1: 0.25 }, flip: false, litEnd: first });
    cars.push({ spec: { cab: false, u0: 0.25, u1: 0.5 }, flip: false, litEnd: false });
    cars.push({ spec: { cab: false, u0: 0.5, u1: 0.75 }, flip: true, litEnd: false }); // faces the rear cab
    // The rear cab is the same car turned around: its stripe runs the other way along the set.
    cars.push({ spec: { cab: true, u0: 0, u1: 0.25 }, flip: true, litEnd: last });
  }
  return cars;
}
