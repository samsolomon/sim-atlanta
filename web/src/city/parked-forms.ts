/**
 * Parked cars' light bodies: 100 to 150 triangles each, cut from the outline of the road model they
 * stand in for. Seven outlines were drawn by hand; `pnpm data:cars` measures the rest (parked-measure.ts). They have sloped glass, wheels, a dark sill and
 * lamps that are off. Metres, +z forward, y up. Drawn with the road cars' `vehicleMaterial`.
 */
import { BufferAttribute, type BufferGeometry } from 'three';
import { BLACK, GLASS, HEAD, METAL, PAINT, SHADE, TAIL, TRIM, TYRE, carKit, packCar } from '../vignette/car-parts';
import type { V } from '../vignette/face-kit';
import type { RoadCarId } from '../vignette/road-catalogue';
import measured from './parked-outlines.json';

/** Half widths and heights, read off the road model. Stations run rear to front. */
export interface Outline {
  half: number;
  /** Body: half width at the sides, and at the two ends where the plan corners have turned in. */
  width: number;
  ends: readonly [number, number];
  /** How far the rear and front corners run along the side. */
  corner: readonly [number, number];
  /** Top of the body at the tail, the rear corner, the windscreen's foot, the front corner and the nose. */
  top: readonly [number, number, number, number, number];
  /** Bottom edge, and the line under which the side is unpainted (the same height for none). */
  rocker: number;
  sill: number;
  /** Cabin on the centre line: rear glass foot, roof rear, roof front, windscreen foot. */
  cabin: readonly [number, number, number, number];
  roof: number;
  /** Roof half width, and how far the cabin stands in from the shoulder. */
  roofWidth: number;
  /** Side glass between these shares of the cabin's length, and the dark pillar in it. */
  glass: readonly [number, number, number];
  wheel: { r: number; x: number; rear: number; front: number; face: string };
  roofColour?: string;
  /** Lamp bands: low, high, and how far in from the corner they run (all the way across for a light bar). */
  head: readonly [number, number, number];
  tail: readonly [number, number, number];
  /** Dark opening in the nose: low, high, half width. */
  grille?: readonly [number, number, number];
  bed?: { floor: number; rail: number };
  /** Wings that stand out over the wheels to this half width, and a spare wheel on the tail. */
  wings?: number;
}

export const OUTLINES = {
  sedan: {
    half: 2.4575, width: .915, ends: [.70, .66], corner: [.36, .52], top: [1.05, 1.075, .955, .82, .70], rocker: .20, sill: .20,
    cabin: [-1.80, -.94, .36, 1.14], roof: 1.435, roofWidth: .61, glass: [.13, .90, .50],
    wheel: { r: .336, x: .80, rear: -1.3525, front: 1.4725, face: '#8d9397' }, head: [.60, .70, .36], tail: [.80, .96, .34], grille: [.30, .50, .50],
  },
  compactSuv: {
    half: 2.347, width: .930, ends: [.76, .72], corner: [.32, .46], top: [1.12, 1.18, 1.13, 1.00, .90], rocker: .275, sill: .50,
    cabin: [-2.17, -1.93, .22, 1.27], roof: 1.675, roofWidth: .645, glass: [.09, .90, .50],
    wheel: { r: .370, x: .80, rear: -1.298, front: 1.402, face: '#858b90' }, head: [.77, .88, .30], tail: [.84, 1.10, .20], grille: [.56, .85, .365],
  },
  fullSizeSuv: {
    half: 2.6835, width: 1.022, ends: [.90, .86], corner: [.24, .42], top: [1.40, 1.415, 1.35, 1.24, 1.17], rocker: .335, sill: .44,
    cabin: [-2.53, -2.30, .51, 1.40], roof: 1.880, roofWidth: .765, glass: [.05, .92, .60],
    wheel: { r: .401, x: .895, rear: -1.4075, front: 1.6635, face: '#8f9498' }, head: [.98, 1.11, .32], tail: [.97, 1.35, .17], grille: [.74, 1.10, .485],
  },
  offroadSuv: {
    half: 2.3925, width: .775, ends: [.775, .62], corner: [.10, .50], top: [1.26, 1.26, 1.30, 1.21, 1.145], rocker: .56, sill: .56,
    cabin: [-1.93, -1.80, .47, .86], roof: 1.845, roofWidth: .665, glass: [.05, .93, .56],
    wheel: { r: .400, x: .80, rear: -1.3575, front: 1.6505, face: '#5d6266' }, roofColour: '#383c40', head: [.89, 1.08, .19], tail: [.88, 1.12, .16], grille: [.80, 1.07, .33], wings: .9385,
  },
  crosshatch: {
    half: 2.317, width: .940, ends: [.76, .72], corner: [.30, .42], top: [1.02, 1.08, .985, .87, .80], rocker: .27, sill: .40,
    cabin: [-2.06, -1.62, .30, 1.27], roof: 1.585, roofWidth: .63, glass: [.12, .90, .50],
    wheel: { r: .365, x: .82, rear: -1.52, front: 1.48, face: '#6d7378' }, head: [.68, .77, .36], tail: [.80, .92, 2], grille: [.32, .48, .55],
  },
  electricSuv: {
    half: 2.361, width: .950, ends: [.82, .80], corner: [.24, .34], top: [1.12, 1.16, 1.15, 1.08, 1.02], rocker: .29, sill: .46,
    cabin: [-2.24, -2.06, .30, 1.07], roof: 1.675, roofWidth: .68, glass: [.06, .92, .50],
    wheel: { r: .385, x: .82, rear: -1.361, front: 1.574, face: '#74797d' }, head: [.88, .97, 2], tail: [.96, 1.04, 2], roofColour: '#3b3c44',
  },
  pickup: {
    half: 2.9465, width: .985, ends: [.92, .84], corner: [.12, .44], top: [1.34, 1.34, 1.42, 1.32, 1.22], rocker: .42, sill: .50,
    cabin: [-.985, -.90, .72, 1.44], roof: 1.945, roofWidth: .74, glass: [.10, .90, .52],
    wheel: { r: .414, x: .88, rear: -1.71, front: 1.983, face: '#a0a7ac' }, head: [.94, 1.16, .17], tail: [.92, 1.28, .14], grille: [.72, 1.16, .60], bed: { floor: .90, rail: .10 },
  },
} satisfies Partial<Record<RoadCarId, Outline>>;
/** Bodies drawn as instances on the strip, one draw each. */
export type LightBody = keyof typeof OUTLINES;
/** A car's light outline: drawn by hand, measured, or none, when it parks as its road body. */
export const outlineOf = (id: string): Outline | undefined =>
  (OUTLINES as Record<string, Outline>)[id] ?? (measured as unknown as Record<string, { outline?: Outline }>)[id]?.outline;

/** How far glass, lamps and pillars stand off the panel behind them. */
const LIFT = .016;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp = (a: V, b: V, t: number): V => a.map((v, k) => mix(v, b[k], t));

export const lightCarGeometry = (id: LightBody) => lightGeometry(OUTLINES[id]);
export function lightGeometry(o: Outline): BufferGeometry {
  const kit = carKit(false), { half, width: w, wheel, cabin, bed } = o;
  const away: V = [0, .8, 0], quad = (points: V[], colour: string, from = away, smooth?: string) => kit.panel(points, colour, from, smooth);
  const z = [-half, -half + o.corner[0], cabin[3], half - o.corner[1], half];
  const x = [o.ends[0], w, w, w, o.ends[1]];
  // Shoulders lean in a little above the widest line, so the side catches less light than the top.
  const shoulder = (i: number, s: number): V => [s * (x[i] - .035), o.top[i], z[i]];
  const side = (i: number, y: number, s: number): V => [s * x[i], y, z[i]];

  for (const s of [-1, 1]) {
    for (let i = 1; i < 5; i++) quad([side(i - 1, o.sill, s), side(i, o.sill, s), shoulder(i, s), shoulder(i - 1, s)], PAINT, away, `side${s}`);
    if (o.sill > o.rocker) for (const [i, j] of [[0, 1], [1, 3], [3, 4]])
      quad([side(i, o.rocker, s), side(j, o.rocker, s), side(j, o.sill, s), side(i, o.sill, s)], TRIM, away);
    // The dark underside: what shows between the wheels under the sill, down to the ground's shade.
    quad([[s * (w - .14), .10, wheel.rear], [s * (w - .14), .10, wheel.front], [s * (w - .14), o.rocker + .02, wheel.front], [s * (w - .14), o.rocker + .02, wheel.rear]], BLACK, [0, .3, 0]);

    for (const at of [wheel.rear, wheel.front]) {
      const face = Math.max(w, o.wings ?? 0) + .012, disc = (r: number, n: number, d: number): V[] =>
        Array.from({ length: n }, (_, k) => { const a = (k + .5) * 2 * Math.PI / n; return [s * (face + d), wheel.r + r * Math.cos(a), at + r * Math.sin(a)]; });
      quad(disc(wheel.r / Math.cos(Math.PI / 8), 8, 0), TYRE, [0, wheel.r, at]);
      quad(disc(wheel.r * .66, 6, LIFT), wheel.face, [0, wheel.r, at]);
      if (o.wings) {
        const reach = wheel.r + .12, y = 2 * wheel.r + .24;
        quad([[s * .60, y, at - reach], [s * o.wings, y, at - reach], [s * o.wings, y, at + reach], [s * .60, y, at + reach]], TRIM, [0, .3, at]);
        quad([[s * o.wings, y - .12, at - reach], [s * o.wings, y, at - reach], [s * o.wings, y, at + reach], [s * o.wings, y - .12, at + reach]], TRIM, [0, .3, at]);
      }
    }
  }
  for (const [i, dir] of [[0, -1], [4, 1]] as const) {
    const inside: V = [0, .6, dir * (half - 1)];
    quad([side(i, o.sill, -1), side(i, o.sill, 1), shoulder(i, 1), shoulder(i, -1)], PAINT, inside);
    if (o.sill > o.rocker) quad([side(i, o.rocker, -1), side(i, o.rocker, 1), side(i, o.sill, 1), side(i, o.sill, -1)], TRIM, inside);
    // Lamps run from the corner inwards, lifted off the end panel.
    const [lo, hi, run] = dir > 0 ? o.head : o.tail, out = x[i] - .045, end = z[i] + dir * LIFT, colour = dir > 0 ? HEAD : TAIL;
    const band = (a: number, b: number, low: number, high: number, c: string) => quad([[a, low, end], [b, low, end], [b, high, end], [a, high, end]], c, inside);
    if (run > out) band(-out, out, lo, hi, colour);
    else for (const s of [-1, 1]) band(s * (out - run), s * out, lo, hi, colour);
    if (dir > 0 && o.grille) band(-o.grille[2], o.grille[2], o.grille[0], o.grille[1], BLACK);
    // The off-roader's bumpers stand clear below its body.
    if (o.wings) quad([[-.80, .44, end], [.80, .44, end], [.80, .66, end], [-.80, .66, end]], TRIM, inside);
  }

  // Tops: hood ahead of the glass, deck behind it. The shelf under the cabin closes the shoulders.
  const across = (i: number): V[] => [shoulder(i, -1), shoulder(i, 1)];
  const lid = (a: V[], b: V[], colour = PAINT, smooth?: string) => quad([a[0], a[1], b[1], b[0]], colour, away, smooth);
  const beltAt = (at: number) => at <= z[1] ? mix(o.top[0], o.top[1], (at - z[0]) / (z[1] - z[0])) : mix(o.top[1], o.top[2], (at - z[1]) / (z[2] - z[1]));
  if (bed) {
    // The rails end at the shoulder's own height by the cab: a step there inks as a dashed line along the truck.
    const from = z[0] + bed.rail, to = cabin[0] - .16, inner = w - .035 - bed.rail, y = o.top[0], end = beltAt(to), below: V = [0, 3, (from + to) / 2];
    const rim: V[] = [[-inner, y, from], [inner, y, from], [inner, end, to], [-inner, end, to]], floor = rim.map(([a, , c]): V => [a, bed.floor, c]);
    // Inside faces look inwards, so they are turned from a point outside each wall.
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, m = lerp(rim[i], rim[j], .5);
      quad([rim[i], rim[j], floor[j], floor[i]], SHADE, [m[0] * 3, y, m[2] + 3 * (m[2] - (from + to) / 2)]);
    }
    quad(floor, '#5d6266', [0, 0, below[2]]);
    for (const s of [-1, 1]) quad([[s * (w - .035), y, z[1]], [s * inner, y, z[1]], [s * inner, end, to], [s * (w - .035), end, to]], BLACK);
    quad([shoulder(0, -1), shoulder(0, 1), [w - .035, y, z[1]], [-w + .035, y, z[1]]], PAINT);
    lid([[-w + .035, end, to], [w - .035, end, to]], across(2));
  } else {
    lid(across(0), across(1), PAINT, 'deck');
    lid(across(1), across(2), PAINT, 'deck');
  }
  lid(across(2), across(3), PAINT, 'hood');
  lid(across(3), across(4), PAINT, 'hood');

  // Cabin: a tapered box between the two glasses. The roof falls a little to each end.
  const foot = (at: number, s: number): V => [s * (w - .07), beltAt(at) - .01, at];
  const head = (at: number, s: number): V => [s * o.roofWidth, o.roof - .035, at];
  const crown = mix(cabin[1], cabin[2], .55), roofColour = o.roofColour ?? PAINT, over: V = [0, 1.2, (cabin[1] + cabin[2]) / 2];
  for (const s of [-1, 1]) {
    const [a, b, c, d] = [foot(cabin[0], s), foot(cabin[3], s), head(cabin[2], s), head(cabin[1], s)];
    quad([a, b, c, d], o.wings && !bed ? roofColour : PAINT, over);
    const point = (u: number, v: number, lift: number): V => { const p = lerp(lerp(a, b, u), lerp(d, c, u), v); return [p[0] + s * lift, p[1], p[2]]; };
    const [g0, g1, pillar] = o.glass;
    quad([point(g0, .10, LIFT), point(g1, .10, LIFT), point(g1, .88, LIFT), point(g0, .88, LIFT)], GLASS, over);
    quad([point(pillar - .02, .10, 2 * LIFT), point(pillar + .02, .10, 2 * LIFT), point(pillar + .02, .88, 2 * LIFT), point(pillar - .02, .88, 2 * LIFT)], BLACK, over);
    // Door mirror: one leaf facing forward, one back.
    const m = cabin[3] - .30, y = o.top[2] + .05;
    for (const dir of [-1, 1]) quad([[s * (w - .06), y, m], [s * (w + .13), y, m], [s * (w + .13), y + .15, m], [s * (w - .06), y + .13, m]], dir > 0 ? PAINT : BLACK, [s * w, y, m - dir]);
    quad([head(cabin[1], s), head(cabin[2], s), [0, o.roof, crown]], roofColour, over, 'roof');
  }
  for (const [at, top] of [[cabin[0], cabin[1]], [cabin[3], cabin[2]]]) {
    const [a, b, c, d] = [foot(at, -1), foot(at, 1), head(top, 1), head(top, -1)], dir = Math.sign(at - top);
    quad([a, b, c, d], dir > 0 ? BLACK : PAINT, over);
    const point = (u: number, v: number): V => { const p = lerp(lerp(a, b, u), lerp(d, c, u), v); return [p[0], p[1] + LIFT / 2, p[2] + dir * LIFT]; };
    quad([point(.06, .05), point(.94, .05), point(.93, .92), point(.07, .92)], GLASS, over);
    quad([head(top, -1), head(top, 1), [0, o.roof, crown]], roofColour, over, 'roof');
  }
  if (o.wings) {
    // The spare, carried on the tailgate.
    const spare = (r: number, n: number, d: number): V[] => Array.from({ length: n }, (_, k) => { const a = (k + .5) * 2 * Math.PI / n; return [.08 + r * Math.cos(a), 1.03 + r * Math.sin(a), -half - d]; });
    quad(spare(.38, 8, .06), TYRE, away);
    quad(spare(.20, 6, .06 + LIFT), METAL, away);
  }
  return lampsOff(packCar(kit));
}

/**
 * Turn a car's lamps off. The shared material lights lamps by `aKind`: 1 head, 2 tail, 5 marker. Kind 4
 * is a fixed colour that never glows, so a parked body carries its lenses as kind 4 and keeps their
 * own colour. The material, its shader and its uniforms are the road cars', unchanged.
 */
export function lampsOff(geometry: BufferGeometry) {
  const kind = geometry.getAttribute('aKind');
  const off = Uint8Array.from(kind.array, k => k === 1 || k === 2 || k === 5 ? 4 : k);
  geometry.setAttribute('aKind', new BufferAttribute(off, 1));
  return geometry;
}
