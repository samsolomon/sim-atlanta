/**
 * Parts every Lab road car shares, drawn on the face kit: palette, wheels, mirrors, strips laid on a
 * body surface (glass, lamps, grilles, shut lines) and the packer. Metres, +z forward, y up.
 *
 * API for other models (keep it small and stable): the palette constants, `carKit`, `wheel`,
 * `mirror`, `strip`, `pair`, `line`, `ribs`, `packCar`, `farCarGeometry` and `carStats`.
 */
import * as THREE from 'three';
import { faceKit, packFaces, type FaceKit, type V } from './face-kit';
import { compactAttributes } from './geom';

/** Paint takes the instance colour. Every other colour is fixed, so one mesh serves every paint. */
export const PAINT = '#ffffff';
/** Paint in shade: shut lines and recesses that take a darker tone of whatever the car's paint is. */
export const SHADE = '#5f5f5f';
export const GLASS = '#26343f';
/** Unpainted plastic: arches, sills, bumpers. */
export const TRIM = '#4b4f54';
/** Gloss black pillars, grilles and openings. */
export const BLACK = '#15181c';
export const METAL = '#b4babe';
export const TYRE = '#1b1c1f';
export const HEAD = '#f9f7ec';
export const TAIL = '#c42b33';
export const AMBER = '#da8d36';
/** A red clearance or identification lamp: lit at night like an amber marker, and no brighter under braking. */
export const MARKER = '#ed5046';

/** Vehicle-material kinds: 0 paint, 1 headlamp, 2 tail lamp, 3 glass, 4 fixed, 5 marker (amber or red). */
const KINDS: Record<string, number> = { [PAINT]: 0, [SHADE]: 0, [HEAD]: 1, [TAIL]: 2, [GLASS]: 3, [AMBER]: 5, [MARKER]: 5 };
export const carKind = (colour: string) => KINDS[colour] ?? 4;

/** Maps two flat coordinates to a point on the body: (z, y) from the side or (across, y) from an end. */
export interface Surface {
  (a: number, b: number, lift: number): V;
  /** Curved: a band is cut finely enough to follow it, or it would sink into the panel. */
  curved?: boolean;
}
export type P2 = readonly [number, number];
/** High is `near`. Low is not, and `lean` is the smaller form for City traffic: same curves, fewest cuts. */
export type Detail = { near: boolean; lean?: boolean };

export interface CarKit extends FaceKit, Detail {
  /** Height one stacked layer stands off the surface below it. Coarse facets need a little more. */
  layer: number;
}
export const carKit = (near: boolean, lean = false): CarKit => ({ ...faceKit(), near, lean: lean && !near, layer: near ? .007 : .009 });

/**
 * A band between two edges of equal length, laid on a surface. `layer` stacks one band over another
 * (1 is directly on the body). `away` is any point inside the car.
 */
export function strip(kit: CarKit, on: Surface, a: readonly P2[], b: readonly P2[], colour: string, layer = 1, away: V = [0, .8, 0], smooth?: string) {
  if (a.length !== b.length) throw new Error(`strip: edges of ${a.length} and ${b.length} points`);
  if (on.curved) {
    const between = (p: P2, q: P2, t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    /** How far a straight edge from p to q leaves the surface. */
    const sag = (p: P2, q: P2) => Math.max(...[.25, .5, .75].map(t => {
      const m = between(p, q, t), [c, d, e] = [on(m[0], m[1], 0), on(p[0], p[1], 0), on(q[0], q[1], 0)];
      return Math.hypot(...c.map((v, k) => v - d[k] - (e[k] - d[k]) * t));
    }));
    const pieces = (p: P2, q: P2) => { let n = 1; while (n < 12 && sag(p, between(p, q, 1 / n)) + sag(between(p, q, 1 - 1 / n), q) > .013) n++; return n; };
    const cuts = a.flatMap((p, i) => {
      if (i === 0) return [[0, 0]];
      const n = Math.max(pieces(a[i - 1], p), pieces(b[i - 1], b[i]));
      return Array.from({ length: n }, (_, k) => [i - 1, (k + 1) / n]);
    });
    const edge = (e: readonly P2[]) => cuts.map(([i, t]) => between(e[i], e[Math.min(i + 1, e.length - 1)], t));
    const m = Math.min(4, Math.max(...a.map((p, i) => pieces(p, b[i]))));
    const from = edge(a), to = edge(b), flat: Surface = (u, v, lift) => on(u, v, lift);
    for (let k = 0; k < m; k++) strip(kit, flat, from.map((p, i) => between(p, to[i], k / m)), from.map((p, i) => between(p, to[i], (k + 1) / m)), colour, layer, away, smooth);
    return;
  }
  const at = ([u, v]: P2) => on(u, v, layer * kit.layer);
  for (let i = 1; i < a.length; i++) {
    const quad = [at(a[i - 1]), at(a[i]), at(b[i]), at(b[i - 1])];
    const same = (p: V, q: V) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-6;
    const points = quad.filter((p, j) => !same(p, quad[(j + 1) % 4]));
    // Judge facing from inside the car at the band's own station, so a long body can't flip an end.
    if (points.length >= 3) kit.panel(points, colour, away, smooth);
  }
}

/** The same band on both sides of an end: `a` and `b` are given for +x and mirrored. */
export function pair(kit: CarKit, on: Surface, a: readonly P2[], b: readonly P2[], colour: string, layer = 1, away: V = [0, .8, 0]) {
  for (const s of [-1, 1]) strip(kit, on, a.map(([x, y]) => [s * x, y] as const), b.map(([x, y]) => [s * x, y] as const), colour, layer, away);
}

/** A line of constant width: a shut line, a crease highlight or a chrome strip. */
export function line(kit: CarKit, on: Surface, points: readonly P2[], width: number, colour = SHADE, layer = 1, away: V = [0, .8, 0]) {
  const side = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l * width / 2, (b[0] - a[0]) / l * width / 2];
  });
  strip(kit, on, points.map((p, i) => [p[0] + side[i][0], p[1] + side[i][1]] as const),
    points.map((p, i) => [p[0] - side[i][0], p[1] - side[i][1]] as const), colour, layer, away);
}

/** Evenly spaced bars filling a box on a surface: grille slats ('x' runs across, 'y' runs up). */
export function ribs(kit: CarKit, on: Surface, [a0, b0]: P2, [a1, b1]: P2, n: number, run: 'x' | 'y', width: number, colour: string, layer = 2, away: V = [0, .8, 0]) {
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    if (run === 'x') {
      const b = b0 + (b1 - b0) * t, mid = (a0 + a1) / 2;
      line(kit, on, a0 * a1 < 0 ? [[a0, b], [mid, b], [a1, b]] : [[a0, b], [a1, b]], width, colour, layer, away);
    } else line(kit, on, [[a0 + (a1 - a0) * t, b0], [a0 + (a1 - a0) * t, b1]], width, colour, layer, away);
  }
}

export interface Wheel {
  /** Tyre radius and width, and the rim's radius. */
  r: number;
  w: number;
  rim: number;
  /** Spokes: how many, their half width at hub and rim (metres), and colour. */
  spokes: number;
  hub?: number;
  tip?: number;
  colour?: string;
  /** Radius of a dark centre over the spokes, for wheels with bright tips only. */
  cap?: number;
  /** What shows between the spokes. */
  dish?: string;
  /** Stands clear of the body: keep all of the tread, and close the inner face at every level. */
  open?: boolean;
  /** Under a tall body: close the lower inner face in the Low forms too, where City's lowest camera sees the far wheels. */
  low?: boolean;
  /** The one flat colour the Low form uses for the whole wheel face. */
  far?: string;
}

/** One wheel, its outer face looking away from the centre line. `x` is the centre of the tyre. */
export function wheel(kit: CarKit, x: number, z: number, spec: Wheel) {
  const { r, w, rim, spokes, hub = .04, tip = .025, colour = METAL, dish = BLACK } = spec;
  const s = Math.sign(x), n = kit.near ? 16 : kit.lean ? 8 : 10, face = w / 2;
  const at = (d: number, radius: number, a: number): V => [x + s * d, r + radius * Math.cos(a), z + radius * Math.sin(a)];
  const ring = (d: number, radius: number, m = n) => Array.from({ length: m }, (_, i) => at(d, radius, i * 2 * Math.PI / m));
  const hubPoint: V = [x - s, r, z];
  // Tread, then shoulder. High closes the inner face below the sill, and `low` does so in the Low forms, where a low camera sees it.
  const band = (d0: number, r0: number, d1: number, r1: number, c: string, smooth?: string) => {
    const a = ring(d0, r0), b = ring(d1, r1);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      kit.panel([a[i], a[j], b[j], b[i]], c, d0 === d1 || Math.abs(d1 - d0) < .03 ? hubPoint : [x, r, z], smooth);
    }
  };
  if (kit.lean) {
    // Flat tread down, and no tread where the arch hides it.
    const turn = Math.PI / n, a = Array.from({ length: n }, (_, i) => at(-face, r / Math.cos(turn), turn + i * 2 * turn)), b = a.map((p): V => [x + s * face, p[1], p[2]]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (spec.open || a[i][1] + a[j][1] < 3 * r) kit.panel([a[i], a[j], b[j], b[i]], TYRE, [x, r, z], `tread${x}${z}`); }
    kit.panel(b, TYRE, hubPoint);
    if (spec.open) kit.panel(a, TYRE, [x, r, z]);
    else if (spec.low) kit.panel(a.slice(1, -1), TYRE, [x, r, z]);
    kit.panel(ring(face + .012, rim * 1.05, 6), spec.far ?? colour, hubPoint);
    return;
  }
  if (!kit.near) {
    band(-face, r, face, r, TYRE, `tread${x}${z}`);
    kit.panel(ring(face, r), TYRE, hubPoint);
    if (spec.open) kit.panel(ring(-face, r), TYRE, [x, r, z]);
    else if (spec.low) kit.panel(ring(-face, r).slice(2, -1), TYRE, [x, r, z]);
    // A spoked wheel at City size reads as a grey disc: rim colour and dish, mixed.
    kit.panel(ring(face + .012, rim, 8), spec.far ?? colour, hubPoint);
    return;
  }
  const key = `tyre${x}${z}`;
  kit.panel(spec.open ? ring(-face, r) : [4, 6, 8, 10, 12].map(i => at(-face, r, i * Math.PI / 8)), TYRE, [x, r, z]);
  band(-face, r, face * .78, r, TYRE, key);
  band(face * .78, r, face, r - .035, TYRE, key + 'wall');
  band(face, r - .035, face + .004, rim + .004, TYRE, key + 'side');
  band(face + .004, rim + .004, face + .001, rim - .016, colour);
  // The dish sits back from the lip, with the spokes across it.
  kit.panel(ring(face - .024, rim + .004), dish, hubPoint);
  for (let k = 0; k < spokes; k++) {
    const a = k * 2 * Math.PI / spokes, across = (radius: number, half: number, d: number, sign: number) => at(d, radius, a + sign * half / radius);
    kit.panel([across(.05, hub, face - .006, -1), across(rim - .012, tip, face - .002, -1),
      across(rim - .012, tip, face - .002, 1), across(.05, hub, face - .006, 1)], colour, hubPoint);
  }
  kit.panel(ring(face + .001, spec.cap ?? .055, 10), spec.cap ? dish : colour, hubPoint);
}

/** A door mirror: a tapered housing on a short stalk, its glass facing back. */
export function mirror(kit: CarKit, x: number, y: number, z: number, { w = .20, h = .15, l = .13, colour = PAINT, cap = colour }: { w?: number; h?: number; l?: number; colour?: string; cap?: string } = {}) {
  const s = Math.sign(x), out = x + s * w, mid: V = [x + s * w / 2, y, z];
  const back: V[] = [[x + s * .03, y - h * .40, z - l / 2], [out, y - h * .38, z - l / 2], [out, y + h * .42, z - l / 2], [x + s * .03, y + h * .5, z - l / 2]];
  const front: V[] = [[x + s * .05, y - h * .34, z + l / 2], [out - s * .05, y - h * .30, z + l * .36], [out - s * .05, y + h * .30, z + l * .36], [x + s * .05, y + h * .36, z + l / 2]];
  kit.panel(back, GLASS, mid);
  kit.panel(front, cap, mid);
  for (let i = kit.near ? 0 : 1; i < (kit.lean ? 3 : 4); i++) {
    const j = (i + 1) % 4;
    kit.panel([back[i], back[j], front[j], front[i]], i === 0 ? TRIM : cap, mid);
  }
  if (kit.near) kit.skin([[z - .03, .03], [z + .05, .02]].map(([sz, hh]) => [
    [x - s * .06, y - h * .75, sz], [x + s * .06, y - h * .38, sz], [x + s * .06, y - h * .38 + hh, sz], [x - s * .06, y - h * .55 + hh, sz]]), TRIM);
}

/**
 * Pack a car into one indexed mesh for `vehicleMaterial`: float positions, byte normals, colours and
 * kinds (19 bytes a vertex). The attribute names and sizes match the other road vehicles, so the
 * material's program is unchanged. The mesh is always packed in white: paint is the instance colour.
 */
export function packCar(kit: CarKit) {
  const flat = packFaces(kit.faces, c => c === SHADE ? 4 : carKind(c), PAINT);
  // packFaces gives every paint face one colour. A shaded face is paint too, so its kind is set here.
  const colour = flat.getAttribute('color'), kind = flat.getAttribute('aKind');
  const shade = new THREE.Color(SHADE);
  for (let i = 0; i < kind.count; i++)
    if (kind.getX(i) === 4 && Math.abs(colour.getX(i) - shade.r) < 1e-4 && Math.abs(colour.getY(i) - shade.g) < 1e-4) kind.setX(i, 0);
  flat.setAttribute('aKind', new THREE.BufferAttribute(Uint8Array.from(kind.array), 1));
  return compactAttributes(flat);
}

/** The one far form: a paint box a metre each way on the ground, scaled per instance to the vehicle. */
export function farCarGeometry() {
  const kit = carKit(false);
  kit.box(0, .5, 0, 1, 1, 1, PAINT);
  return packCar(kit);
}

/** Triangles and CPU bytes of a packed mesh, for budgets and docs. */
export function carStats(g: THREE.BufferGeometry) {
  return {
    triangles: g.index!.count / 3,
    bytes: Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, 0) + g.index!.array.byteLength,
  };
}

/** A paint a maker offers: its catalogue name, and a hex estimated from photographs. */
export interface CarPaint { name: string; hex: string }
