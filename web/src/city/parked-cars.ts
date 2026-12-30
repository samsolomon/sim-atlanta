/**
 * Parked cars for any lot: which stalls are taken, by which car, and the meshes that draw them.
 * Illustrative: nobody counts these cars. Three downtown garage roofs carry them, and Lenox on the strip (tiles/lenox-cars.ts), which is off for visitors (Refs #1393).
 */
import { Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3, type BufferGeometry, type Material } from 'three';
import { packOff, type Builder } from '../vignette/geom';
import { paintTone, ROAD_CARS, type CarKind, type RoadCar, type RoadCarId, type Tone } from '../vignette/road-catalogue';
import { lampsOff, lightGeometry, outlineOf, type LightBody } from './parked-forms';
import { decodeRoofBody, roofBody, type encodeRoofBody } from './roof-body';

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
  /** Bare deck past the paint that a nose may use, up to the middle line of a pair of rows. None if not given. */
  nose?: number;
  /** How far a tail may stand behind the paint: `PARKED_TAIL_M` over an aisle, less where a wall is near. */
  tail?: number;
}
/** `row` names the strip ground a lot car stands on. `rise` is the slope under the car, metres up per metre along it and across it. */
export interface ParkedCar { body: RoadCarId; paint: string; x: number; y: number; z: number; turn: number; rise?: [number, number]; row?: string }

/** Shares of a lot whose cars are drawn as instances. Low draws three shapes, High seven. A tier's shapes are its draws in a view. */
export const PARKED_MIX: Record<'low' | 'high', readonly (readonly [LightBody, number])[]> = {
  low: [['sedan', .42], ['compactSuv', .43], ['pickup', .15]],
  high: [['sedan', .33], ['compactSuv', .29], ['fullSizeSuv', .12], ['pickup', .12], ['offroadSuv', .06], ['crosshatch', .05], ['electricSuv', .03]],
};
/** Shares of a lot baked into a building, where a shape costs no draw: every car in the catalogue parks there, and
 * the cars of a kind share its part by `weight`. Trucks park nowhere. Illustrative. */
export const KIND_SHARES: Partial<Record<CarKind, number>> = { car: .35, suv: .38, large: .13, pickup: .12, van: .02 };

const catalogue: Record<string, RoadCar> = ROAD_CARS;
export const parks = (Object.keys(ROAD_CARS) as RoadCarId[]).filter(id => KIND_SHARES[catalogue[id].kind]);
/** The mesh a car parks with: its light body, or its Low road body with the lamps off where it has none. */
export function parkedGeometry(body: RoadCarId): BufferGeometry {
  const outline = outlineOf(body);
  return outline ? lightGeometry(outline) : lampsOff(catalogue[body].build({ near: false, lean: true }));
}
const sizes = new Map<string, { half: number; width: number }>();
/** Half the length and width of a car's sheet metal, mirrors left out. */
export function bodySize(body: RoadCarId) {
  let size: { half: number; width: number } | undefined = outlineOf(body) ?? sizes.get(body);
  if (!size) {
    const { x, z } = footprint(body);
    sizes.set(body, size = { half: z, width: x });
  }
  return size;
}

const tones = new Map<string, Record<Tone, string[]>>();
/** A car's paints by tone, sorted by the catalogue or by eye (`paintTone`). */
function tonesOf(body: RoadCarId) {
  let sorted = tones.get(body);
  if (!sorted) {
    const { paints, tones: listed } = catalogue[body];
    sorted = { colour: [], light: [], dark: [] };
    for (const tone of Object.keys(sorted) as Tone[]) sorted[tone] = listed ? Object.keys(listed[tone]).map(k => paints[k].hex) : Object.values(paints).map(p => p.hex).filter(hex => paintTone(hex) === tone);
    tones.set(body, sorted);
  }
  return sorted;
}
/** A lot holds more white, silver and black than City's roads, where black cars vanish. */
const LOT_TONES: readonly (readonly [Tone, number])[] = [['colour', .19], ['light', .58], ['dark', .23]];
/** A strong red, by eye: City's sun makes these the loudest thing in a lot. */
export function isRed(paint: string) {
  const { h, s } = new Color(paint).getHSL({ h: 0, s: 0, l: 0 });
  return s > .35 && (h < .04 || h > .94);
}
/** A car may stand this far behind its paint, into the aisle. */
export const PARKED_TAIL_M = .45;
/** Room for a car along its stall: the paint, the bare deck ahead of it and the aisle behind. */
const room = (s: Stall) => s.depth + (s.nose ?? 0) + (s.tail ?? PARKED_TAIL_M);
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

/** Hand each stall the car furthest behind its share, so even a small lot is varied. `seed` picks where it starts. */
function dealer(seed: number) {
  const owed = parks.map((_, i) => parkHash(i, seed + 40) - .5);
  return (stall: Stall) => {
    const fits = parks.map(id => 2 * bodySize(id).half <= room(stall)), whole: Partial<Record<CarKind, number>> = {};
    parks.forEach((id, i) => { if (fits[i]) whole[catalogue[id].kind] = (whole[catalogue[id].kind] ?? 0) + (catalogue[id].weight ?? 1); });
    // A kind with no car that fits gives its share to the rest.
    const total = (Object.keys(whole) as CarKind[]).reduce((sum, kind) => sum + KIND_SHARES[kind]!, 0);
    let best = -1;
    parks.forEach((id, i) => {
      if (!fits[i]) return;
      const { kind, weight = 1 } = catalogue[id];
      owed[i] += KIND_SHARES[kind]! / total * weight / whole[kind]!;
      if (best < 0 || owed[i] > owed[best]) best = i;
    });
    if (best < 0) return undefined;
    owed[best]--;
    return parks[best];
  };
}

// The roof builder and footprint scan only read CPU attributes. Share one
// template per body. Instanced lots own their GPU meshes.
declare const __ROOF_BODIES__: Partial<Record<RoadCarId, ReturnType<typeof encodeRoofBody>>> | undefined;
const baked = typeof __ROOF_BODIES__ === 'undefined' ? undefined : __ROOF_BODIES__;
const templates = new Map<RoadCarId, ReturnType<typeof roofBody>>();
function roofTemplate(body: RoadCarId) {
  let geometry = templates.get(body);
  if (!geometry) {
    const packed = baked?.[body];
    geometry = packed && !packOff ? decodeRoofBody(packed) : roofBody(parkedGeometry(body));
    templates.set(body, geometry);
  }
  return geometry;
}

const footprints = new Map<string, { x: number; z: number }>();
/** Half the size of a body's whole mesh, mirrors and wheel arches included. `bodySize` is the sheet metal alone. */
function footprint(body: RoadCarId) {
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

interface Parking {
  share: number; full?: boolean; avoid?: readonly (readonly [number, number, number])[]; ground?: (x: number, z: number) => number | null;
  entrances?: readonly (readonly [number, number])[]; seed: number; tier: 'low' | 'high' | 'baked';
}
/**
 * Park cars in a lot. The `share` best stalls are taken: near an entrance scores high, then the
 * clumps, then chance. One stall in eleven stays empty even in a full row, and three cars in ten
 * stand nose out. A body longer than its stall is never put there, nor one within `PARKED_CLEAR_M`
 * of an `avoid` circle (x, z, radius: lamp posts and tree trunks). `ground` gives surface heights,
 * so cars tilt with a slope and none stands where it is over `PARKED_STEEPEST`. `full` puts a car in
 * every stall given that is clear of those circles, for a caller that has already chosen them. `tier` picks the
 * shapes: Low's or High's few for cars drawn as instances, or the whole catalogue for `baked` ones.
 */
export function parkCars(stalls: readonly Stall[], { share, entrances = [], avoid = [], ground, seed, tier, full }: Parking): ParkedCar[] {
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
  const deal = dealer(seed);
  let last: ParkedCar | undefined, lastAt = -2;
  for (const { stall, i } of taken) {
    const dealt = tier === 'baked' ? deal(stall) : undefined;
    const fits: readonly (readonly [RoadCarId, number])[] = dealt ? [[dealt, 1]] : tier === 'baked' ? [] : PARKED_MIX[tier].filter(([body]) => 2 * bodySize(body).half <= room(stall));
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
    // The far end stays 5 cm inside its room, so a long truck stands out into the aisle, not into the car behind.
    const half = bodySize(body).half, ahead = stall.depth / 2 + (stall.nose ?? 0) - half;
    const along = Math.max(Math.min(b * .3, ahead - .05), Math.min(ahead, half - stall.depth / 2 - (stall.tail ?? PARKED_TAIL_M)));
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
  constructor(cars: readonly ParkedCar[], material: Material, private readonly near?: { closer: number; geometry(body: RoadCarId): BufferGeometry }) {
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
        light: mesh(parkedGeometry(body), 'light'), near: near && mesh(near.geometry(body), 'near'),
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

/** Fill these stalls with cars from the whole catalogue, written into a building's own mesh. Both tiers get the same: baked, a shape costs no draw. */
export function appendParkedCars(batch: Builder, stalls: readonly Stall[], seed: number) {
  for (const car of parkCars(stalls, { share: 1, full: true, seed, tier: 'baked' })) appendLightCar(batch, car);
}
