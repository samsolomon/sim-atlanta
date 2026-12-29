/**
 * Parked cars for any lot: which stalls are taken, by which car, and the meshes that draw them.
 * Illustrative: nobody counts these cars. Not wired into City yet (Refs #1393).
 */
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import type { Builder } from '../vignette/geom';
import { ELECTRIC_SUV_PAINTS, roadElectricSuvGeometry } from '../vignette/road-electric-suv';
import { PICKUP_PAINTS, roadF150Geometry } from '../vignette/road-f150';
import { lampsOff, lightCarGeometry, OUTLINES, type LightBody } from './parked-forms';
import { BODIES, TONES, bodyGeometry, type Tone } from './traffic-bodies';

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
export interface ParkedCar { body: LightBody; paint: string; x: number; y: number; z: number; turn: number }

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
const LOT_TONES: readonly (readonly [Tone, number])[] = [['colour', .26], ['light', .56], ['dark', .18]];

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

/**
 * Park cars in a lot. The `share` best stalls are taken: near an entrance scores high, then the
 * clumps, then chance. Three in ten back in. A body longer than its stall is never put there.
 */
export function parkCars(stalls: readonly Stall[], { share, entrances = [], seed, tier }: {
  share: number; entrances?: readonly (readonly [number, number])[]; seed: number; tier: 'low' | 'high';
}): ParkedCar[] {
  const scored = stalls.map((stall, i) => {
    const d = Math.min(...entrances.map(([x, z]) => Math.hypot(stall.x - x, stall.z - z)));
    const near = Number.isFinite(d) ? 1 / (1 + (d / 70) ** 2) : .5;
    const loose = .75 * clump(stall.x, stall.z, seed) + .45 * parkHash(i, seed + 1);
    return { stall, i, loose, score: .9 * near + loose };
  });
  // One car in five ignores the entrances, so a lot far from a door is thin and not bare.
  const want = Math.round(share * stalls.length), best = scored.sort((a, b) => b.score - a.score || a.i - b.i), close = Math.round(want * .8);
  const taken = [...best.slice(0, close), ...best.slice(close).sort((a, b) => b.loose - a.loose || a.i - b.i).slice(0, want - close)].sort((a, b) => a.i - b.i);
  const cars: ParkedCar[] = [];
  let last: ParkedCar | undefined, lastAt = -2;
  for (const { stall, i } of taken) {
    // A bumper may stand 20 cm over the line, as they do.
    const fits = PARKED_MIX[tier].filter(([body]) => 2 * OUTLINES[body].half <= stall.depth + .4);
    if (!fits.length) continue;
    let body = fits[0][0], paint = '';
    // Neighbours do not match in both shape and paint.
    for (let go = 0; go < 6; go++) {
      const h = (n: number) => parkHash(i * 8 + go, seed + n), tones = tonesOf(body = pick(fits, h(2)));
      const offered = tones[pick(LOT_TONES.filter(([t]) => tones[t].length), h(3))];
      paint = offered[Math.floor(h(4) * offered.length)];
      if (lastAt !== i - 1 || last!.body !== body || last!.paint !== paint) break;
    }
    const out = parkHash(i, seed + 5) < .3 ? -1 : 1, [a, b, c] = [6, 7, 8].map(n => parkHash(i, seed + n) - .5);
    // The far end stays 5 cm inside the line, so a long truck stands out into the aisle, not into the car behind.
    const along = Math.min(b * .3, stall.depth / 2 - OUTLINES[body].half - .05);
    last = { body, paint, x: stall.x + a * .24 * stall.dz + along * stall.dx, y: stall.y, z: stall.z - a * .24 * stall.dx + along * stall.dz,
      turn: Math.atan2(out * stall.dx, out * stall.dz) + c * .05 };
    lastAt = i;
    cars.push(last);
  }
  return cars;
}

/** A road model with its lamps off, for the closest cars. */
export function nearParkedGeometry(body: LightBody, quality: 'low' | 'high'): BufferGeometry {
  const near = quality === 'high';
  if (body === 'pickup') return lampsOff(roadF150Geometry({ near, paint: '#ffffff' }));
  if (body === 'electricSuv') return lampsOff(roadElectricSuvGeometry(near ? { near } : { near, lean: true }));
  return lampsOff(bodyGeometry(body, quality));
}

/** One lot's cars: an instanced draw per shape in view, and one more per shape while a car is close. */
export class ParkedCars extends Group {
  private readonly shapes: { cars: ParkedCar[]; matrices: Matrix4[]; colours: Color[]; light: InstancedMesh; near?: InstancedMesh }[] = [];
  private readonly at = new Vector3();
  /** `material` must compile to the road cars' program: alpha hash, the same fade patch, four planes (docs/handoffs/parked-cars.md). */
  constructor(cars: readonly ParkedCar[], material: Material, private readonly closer = 0, quality: 'low' | 'high' = 'low') {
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
        m.frustumCulled = false;
        m.setColorAt(0, new Color());
        this.add(m);
        return m;
      };
      this.shapes.push({
        cars: mine,
        matrices: mine.map(c => new Matrix4().compose(new Vector3(c.x, c.y, c.z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), c.turn), new Vector3(1, 1, 1))),
        colours: mine.map(c => new Color(c.paint)),
        light: mesh(lightCarGeometry(body), 'light'), near: closer > 0 ? mesh(nearParkedGeometry(body, quality), 'near') : undefined,
      });
    }
    this.place(null);
  }
  /** Share the cars between the two forms. `eye` is the camera, in the lot's own frame. */
  place(eye: Vector3 | null) {
    for (const { cars, matrices, colours, light, near } of this.shapes) {
      let l = 0, n = 0;
      cars.forEach((c, i) => {
        const close = near && eye && eye.distanceTo(this.at.set(c.x, c.y, c.z)) < this.closer, mesh = close ? near : light, k = close ? n++ : l++;
        mesh.setMatrixAt(k, matrices[i]);
        mesh.setColorAt(k, colours[i]);
      });
      for (const [mesh, count] of [[light, l], [near, n]] as const) if (mesh) {
        mesh.count = count;
        mesh.visible = count > 0;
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
  const g = lightCarGeometry(car.body), p = g.getAttribute('position'), c = g.getAttribute('color'), kind = g.getAttribute('aKind'), index = g.index!;
  const [cos, sin] = [Math.cos(car.turn), Math.sin(car.turn)], paint = new Color(car.paint), tint = new Color();
  const at = (i: number) => [car.x + p.getX(i) * cos + p.getZ(i) * sin, car.y + p.getY(i), car.z - p.getX(i) * sin + p.getZ(i) * cos];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, d] = [0, 1, 2].map(k => index.getX(i + k));
    tint.setRGB(c.getX(a), c.getY(a), c.getZ(a));
    if (kind.getX(a) === 0) tint.multiply(paint);
    batch.tri(at(a), at(b), at(d), '#' + tint.getHexString());
  }
  g.dispose();
}
