/**
 * Parked cars for any lot: which stalls are taken, by which car, and the meshes that draw them.
 * Illustrative: nobody counts these cars. Three downtown garage roofs carry them, and Lenox on the strip (tiles/lenox-cars.ts), which is off for visitors (Refs #1393).
 */
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { packOff, type Builder } from '../vignette/geom';
import { ELECTRIC_SUV_PAINTS } from '../vignette/road-electric-suv';
import { PICKUP_PAINTS } from '../vignette/road-f150';
import { BODIES, TONES, type Tone } from './traffic-bodies';
import { decodeRoofBody, roofBody, type encodeRoofBody } from './roof-body';
import { lightCarGeometry, OUTLINES, type LightBody } from './parked-forms';

export interface Stall {
  /** Middle of the stall, on its surface. */
  x: number;
  y: number;
  z: number;
  /** The way into the stall from the aisle, as a unit vector. */
  dx: number;
  dz: number;
  /** Length of the painted stall. */
  depth: number;
}
/** `row` names the strip ground a lot car stands on. `rise` is the slope under the car, metres up per metre along it and across it. */
export interface ParkedCar { body: LightBody; paint: string; x: number; y: number; z: number; turn: number; rise?: [number, number]; row?: string }

/** Shares of a lot. Low draws three shapes, High seven. A tier's shapes are its draws in a view. */
export const PARKED_MIX: Record<'low' | 'high', readonly (readonly [LightBody, number])[]> = {
  low: [['sedan', .42], ['compactSuv', .43], ['pickup', .15]],
  high: [['sedan', .33], ['compactSuv', .29], ['fullSizeSuv', .12], ['pickup', .12], ['offroadSuv', .06], ['crosshatch', .05], ['electricSuv', .03]],
};

/** Paints the road bodies' own catalogues use, by tone. The two bodies traffic keeps elsewhere are listed here. */
const tonesOf = (body: LightBody): Record<Tone, readonly string[]> => {
  if (body === 'pickup') return { colour: [PICKUP_PAINTS.blue, PICKUP_PAINTS.red], light: [PICKUP_PAINTS.white, PICKUP_PAINTS.silver, PICKUP_PAINTS.stone], dark: [PICKUP_PAINTS.black, PICKUP_PAINTS.grey] };
  if (body === 'electricSuv') {
    const all = Object.values(ELECTRIC_SUV_PAINTS).map(p => p.hex), l = (hex: string) => new Color(hex).getHSL({ h: 0, s: 0, l: 0 });
    return { colour: all.filter(h => l(h).s > .2), light: all.filter(h => l(h).s <= .2 && l(h).l > .35), dark: all.filter(h => l(h).s <= .2 && l(h).l <= .35) };
  }
  const car = BODIES[body], paints = car.paints as Record<string, { hex: string }>;
  return Object.fromEntries((Object.keys(TONES) as Tone[]).map(t => [t, Object.keys(car.tones[t]).map(k => paints[k].hex)])) as unknown as Record<Tone, string[]>;
};
/** A lot holds more white, silver and black than City's roads, where black cars vanish. */
const LOT_TONES: readonly (readonly [Tone, number])[] = [['colour', .19], ['light', .58], ['dark', .23]];
/** A strong red, by eye: City's sun makes these the loudest thing in a lot. */
export function isRed(paint: string) {
  const { h, s } = new Color(paint).getHSL({ h: 0, s: 0, l: 0 });
  return s > .35 && (h < .04 || h > .94);
}
/** No two reds this close, in metres: beside, behind or across an aisle's end. */
const RED_APART = 7;
/** Beyond this a car is under 2 px wide in an 800 px high view, so it is not drawn. */
export const PARKED_REACH_M = 2000;

/** 0 to 1 from two whole numbers, the same on every machine (no trigonometry). */
export function parkHash(a: number, b: number) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d);
  h = Math.imul(h ^ h >>> 12, 0x297a2d39);
  return ((h ^ h >>> 15) >>> 0) / 2 ** 32;
}
/** Smooth noise over the ground, so taken stalls come in clumps about 11 m across. */
function clump(x: number, z: number, seed: number) {
  const cell = 11, u = x / cell, v = z / cell, i = Math.floor(u), j = Math.floor(v), ease = (t: number) => t * t * (3 - 2 * t);
  const at = (a: number, b: number) => parkHash(a * 7919 + b, seed), [s, t] = [ease(u - i), ease(v - j)];
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}
function pick<T>(options: readonly (readonly [T, number])[], at: number): T {
  let left = at * options.reduce((sum, [, n]) => sum + n, 0);
  for (const [option, n] of options) if ((left -= n) < 0) return option;
  return options[options.length - 1][0];
}

// The roof builder and footprint scan only read CPU attributes. Share one
// template per body (seven at most). Instanced lots own their GPU meshes.
declare const __ROOF_BODIES__: Record<LightBody, ReturnType<typeof encodeRoofBody>> | undefined;
const baked = typeof __ROOF_BODIES__ === 'undefined' ? undefined : __ROOF_BODIES__;
const templates = new Map<LightBody, ReturnType<typeof roofBody>>();
function roofTemplate(body: LightBody) {
  let geometry = templates.get(body);
  if (!geometry) {
    geometry = baked && !packOff ? decodeRoofBody(baked[body]) : roofBody(lightCarGeometry(body));
    templates.set(body, geometry);
  }
  return geometry;
}

const footprints = new Map<LightBody, { x: number; z: number }>();
/** Half the size of a body's whole mesh, mirrors and wheel arches included. `OUTLINES` holds the sheet metal alone. */
function footprint(body: LightBody) {
  let size = footprints.get(body);
  if (!size) {
    const p = roofTemplate(body).position;
    size = { x: 0, z: 0 };
    for (let i = 0; i < p.length; i += 3) size = { x: Math.max(size.x, Math.abs(p[i])), z: Math.max(size.z, Math.abs(p[i + 2])) };
    footprints.set(body, size);
  }
  return size;
}
/** Metres between two cars' whole footprints seen from above, or below 0 where they overlap (separating axes: at a
 * corner it reads a little under the true gap). */
export function carGap(a: ParkedCar, b: ParkedCar) {
  const reach = (c: ParkedCar, x: number, z: number) => {
    const { x: wide, z: long } = footprint(c.body), sin = Math.sin(c.turn), cos = Math.cos(c.turn);
    return long * Math.abs(sin * x + cos * z) + wide * Math.abs(cos * x - sin * z);
  };
  return Math.max(...[a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].map(t => {
    const x = Math.sin(t), z = Math.cos(t);
    return Math.abs((a.x - b.x) * x + (a.z - b.z) * z) - reach(a, x, z) - reach(b, x, z);
  }));
}

/** Bare ground between any car and a lamp post or tree trunk. */
export const PARKED_CLEAR_M = 2;

/**
 * Park cars in a lot. The `share` best stalls are taken: near an entrance scores high, then the
 * clumps, then chance. One stall in eleven stays empty even in a full row, and three cars in ten
 * stand nose out. A body longer than its stall is never put there, nor one within `PARKED_CLEAR_M`
 * of an `avoid` circle (x, z, radius: lamp posts and tree trunks). `ground` gives surface heights,
 * so cars tilt with a slope and none stands where it is over `PARKED_STEEPEST`. `full` puts a car in
 * every stall given that is clear of those circles, for a caller that has already chosen them.
 */
export function parkCars(stalls: readonly Stall[], { share, entrances = [], avoid = [], ground, seed, tier, full }: {
  share: number; full?: boolean; avoid?: readonly (readonly [number, number, number])[]; ground?: (x: number, z: number) => number | null; entrances?: readonly (readonly [number, number])[]; seed: number; tier: 'low' | 'high';
}): ParkedCar[] {
  const skip = (i: number) => parkHash(i, seed + 9) < .11;
  const open = (s: Stall) => !avoid.some(([x, z, r]) => {
    const u = x - s.x, v = z - s.z, long = Math.abs(u * s.dx + v * s.dz) - s.depth / 2 - .45, wide = Math.abs(u * s.dz - v * s.dx) - 1.25;
    return Math.hypot(Math.max(long, 0), Math.max(wide, 0)) < r + PARKED_CLEAR_M;
  });
  const scored = stalls.map((stall, i) => {
    const d = Math.min(...entrances.map(([x, z]) => Math.hypot(stall.x - x, stall.z - z)));
    const near = Number.isFinite(d) ? 1 / (1 + (d / 70) ** 2) : .5;
    const loose = .75 * clump(stall.x, stall.z, seed) + .45 * parkHash(i, seed + 1);
    return { stall, i, loose, score: .9 * near + loose };
  }).filter(({ stall, i }) => (!skip(i) || skip(i - 1)) && open(stall));
  // One car in five ignores the entrances, so a lot far from a door is thin and not bare.
  const want = Math.round(share * stalls.length), best = scored.sort((a, b) => b.score - a.score || a.i - b.i), close = Math.round(want * .8);
  const taken = full ? stalls.map((stall, i) => ({ stall, i })).filter(({ stall }) => open(stall)) : [...best.slice(0, close), ...best.slice(close).sort((a, b) => b.loose - a.loose || a.i - b.i).slice(0, want - close)].sort((a, b) => a.i - b.i);
  const cars: ParkedCar[] = [];
  const reds: ParkedCar[] = [];
  let last: ParkedCar | undefined, lastAt = -2;
  for (const { stall, i } of taken) {
    // A bumper may stand 20 cm over the line, as they do.
    const fits = PARKED_MIX[tier].filter(([body]) => 2 * OUTLINES[body].half <= stall.depth + .4);
    if (!fits.length) continue;
    let body = fits[0][0], paint = '';
    const redNear = reds.some(c => Math.hypot(c.x - stall.x, c.z - stall.z) < RED_APART);
    // Neighbours do not match in both shape and paint, and reds stand apart.
    for (let go = 0; go < 8; go++) {
      const h = (n: number) => parkHash(i * 8 + go, seed + n), tones = tonesOf(body = pick(fits, h(2)));
      const all = tones[pick(LOT_TONES.filter(([t]) => tones[t].length), h(3))], offered = redNear && all.some(p => !isRed(p)) ? all.filter(p => !isRed(p)) : all;
      paint = offered[Math.floor(h(4) * offered.length)];
      if (redNear && isRed(paint)) continue;
      if (lastAt !== i - 1 || last!.body !== body || last!.paint !== paint) break;
    }
    const out = parkHash(i, seed + 5) < .3 ? -1 : 1, [a, b, c] = [6, 7, 8].map(n => parkHash(i, seed + n) - .5);
    // The far end stays 5 cm inside the line, so a long truck stands out into the aisle, not into the car behind.
    const along = Math.min(b * .3, stall.depth / 2 - OUTLINES[body].half - .05);
    const car: ParkedCar = { body, paint, x: stall.x + a * .24 * stall.dz + along * stall.dx, y: stall.y, z: stall.z - a * .24 * stall.dx + along * stall.dz,
      turn: Math.atan2(out * stall.dx, out * stall.dz) + c * .05 };
    if (ground && !stand(car, ground)) continue;
    last = car;
    if (isRed(paint)) reds.push(last);
    lastAt = i;
    cars.push(last);
  }
  return cars;
}

/** Steeper than this, a stall is on a bank or across a step in the surface, and stays empty. */
export const PARKED_STEEPEST = .1;
/** Set a car on the ground under its wheels: 1.45 m either way along it, 0.8 m across. False where it is too steep. */
function stand(car: ParkedCar, ground: (x: number, z: number) => number | null) {
  const [sin, cos] = [Math.sin(car.turn), Math.cos(car.turn)];
  const at = (long: number, wide: number) => ground(car.x + sin * long + cos * wide, car.z + cos * long - sin * wide);
  const [a, b, c, d] = [at(1.45, .8), at(1.45, -.8), at(-1.45, .8), at(-1.45, -.8)];
  if (a === null || b === null || c === null || d === null) return true;
  car.y = (a + b + c + d) / 4;
  car.rise = [(a + b - c - d) / 5.8, (a + c - b - d) / 3.2];
  return Math.max(...car.rise.map(Math.abs)) <= PARKED_STEEPEST;
}
/** Where a car stands: turned, then tipped to the slope along it and across it. */
export function parkedMatrix(car: ParkedCar) {
  const [sin, cos] = [Math.sin(car.turn), Math.cos(car.turn)], [long, wide] = car.rise ?? [0, 0];
  const z = new Vector3(sin, long, cos).normalize(), x = new Vector3(cos, wide, -sin), y = new Vector3().crossVectors(z, x).normalize();
  return new Matrix4().makeBasis(x.crossVectors(y, z), y, z).setPosition(car.x, car.y, car.z);
}

/** One lot's cars: an instanced draw per shape in view, and one more per shape while a car is close. */
export class ParkedCars extends Group {
  private readonly shapes: { cars: ParkedCar[]; matrices: Matrix4[]; colours: Color[]; light: InstancedMesh; near?: InstancedMesh }[] = [];
  private readonly at = new Vector3();
  /** `material` must compile to the road cars' program: alpha hash, the same fade patch, four planes (docs/handoffs/parked-cars.md). */
  constructor(cars: readonly ParkedCar[], material: Material, private readonly near?: { closer: number; geometry(body: LightBody): BufferGeometry }) {
    super();
    this.name = 'Parked cars';
    for (const body of new Set(cars.map(c => c.body))) {
      const mine = cars.filter(c => c.body === body);
      const mesh = (geometry: BufferGeometry, name: string) => {
        // The road cars' program fades trips at the board edge; an unset attribute would read 0 and hide the car.
        geometry.setAttribute('tripOpacity', new InstancedBufferAttribute(new Float32Array(mine.length).fill(1), 1));
        const m = new InstancedMesh(geometry, material, mine.length);
        m.name = `Parked ${body} ${name}`;
        m.receiveShadow = true;
        m.raycast = () => {};
        m.setColorAt(0, new Color());
        this.add(m);
        return m;
      };
      this.shapes.push({
        cars: mine,
        matrices: mine.map(parkedMatrix),
        colours: mine.map(c => new Color(c.paint)),
        light: mesh(lightCarGeometry(body), 'light'), near: near && mesh(near.geometry(body), 'near'),
      });
    }
    this.place(null);
  }
  /** Share the cars between the two forms and leave out those past `PARKED_REACH_M` or not `shown`. `eye` is the camera, in
   * the lot's own frame. Every call uploads the instances again, so make one only when something changed. */
  place(eye: Vector3 | null, shown?: (car: ParkedCar) => boolean) {
    for (const { cars, matrices, colours, light, near } of this.shapes) {
      let l = 0, n = 0;
      cars.forEach((c, i) => {
        const away = eye ? eye.distanceTo(this.at.set(c.x, c.y, c.z)) : 0;
        if (away > PARKED_REACH_M || (shown && !shown(c))) return;
        const close = near && eye && away < this.near!.closer, mesh = close ? near : light, k = close ? n++ : l++;
        mesh.setMatrixAt(k, matrices[i]);
        mesh.setColorAt(k, colours[i]);
      });
      for (const [mesh, count] of [[light, l], [near, n]] as const) if (mesh) {
        mesh.count = count;
        mesh.visible = count > 0;
        mesh.boundingSphere = null; // three.js measures the cars drawn, so a lot out of view costs no draw
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
      }
    }
  }
  dispose() {
    for (const { light, near } of this.shapes) for (const mesh of [light, near]) { mesh?.geometry.dispose(); mesh?.dispose(); }
    this.removeFromParent();
  }
}

/**
 * The same light body written into a building's own vertex-colour mesh, for a roof with a few cars:
 * no draw and no program, but every car carries its own vertices.
 */
export function appendLightCar(batch: Builder, car: ParkedCar) {
  const { position, color, kind, index } = roofTemplate(car.body);
  const scale = color instanceof Uint8Array ? 255 : 1;
  const paint = new Color(car.paint), tint = new Color(), stands = parkedMatrix(car), v = new Vector3();
  const at = (i: number) => v.fromArray(position, 3 * i).applyMatrix4(stands).toArray();
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], d = index[i + 2];
    tint.setRGB(color[3 * a] / scale, color[3 * a + 1] / scale, color[3 * a + 2] / scale);
    if (kind[a] === 0) tint.multiply(paint);
    batch.tri(at(a), at(b), at(d), tint.getHex());
  }
}

/** Fill these stalls with light cars written into a building's own mesh. Both tiers get High's shapes: baked, a shape costs no draw. */
export function appendParkedCars(batch: Builder, stalls: readonly Stall[], seed: number) {
  for (const car of parkCars(stalls, { share: 1, full: true, seed, tier: 'high' })) appendLightCar(batch, car);
}
