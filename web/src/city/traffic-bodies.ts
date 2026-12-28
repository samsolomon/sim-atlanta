/**
 * The shaped cars City traffic draws (docs/city-traffic-cars.md): which bodies share each kind of
 * slot in each layer, and how their catalogue paints are weighted for the map. Shares are
 * illustrative. Low draws six bodies in each layer, a different set per layer, and has no pickup or
 * van slots, so its pickups stand in SUV slots. High draws each body.
 */
import type { BufferGeometry } from 'three';
import type { CarPaint } from '../vignette/car-parts';
import { COMPACT_CROSSOVER, COMPACT_CROSSOVER_PAINTS, roadCompactCrossoverGeometry } from '../vignette/road-compact-crossover';
import { COMPACT_SUV, COMPACT_SUV_PAINTS, roadCompactSuvGeometry } from '../vignette/road-compact-suv';
import { ELECTRIC_CROSSHATCH, ELECTRIC_CROSSHATCH_PAINTS, roadElectricCrosshatchGeometry } from '../vignette/road-electric-crosshatch';
import { ELECTRIC_HATCH, ELECTRIC_HATCH_PAINTS, roadElectricHatchGeometry } from '../vignette/road-electric-hatch';
import { FULL_SIZE_SUV, FULL_SIZE_SUV_PAINTS, roadFullSizeSuvGeometry } from '../vignette/road-full-size-suv';
import { HATCHBACK, HATCHBACK_PAINTS, roadHatchbackGeometry } from '../vignette/road-hatchback';
import { MIDSIZE_PICKUP, MIDSIZE_PICKUP_PAINTS, roadMidsizePickupGeometry } from '../vignette/road-midsize-pickup';
import { MIDSIZE_SEDAN, MIDSIZE_SEDAN_PAINTS, roadMidsizeSedanGeometry } from '../vignette/road-midsize-sedan';
import { MINIVAN, MINIVAN_PAINTS, roadMinivanGeometry } from '../vignette/road-minivan';
import { OFFROAD_SUV, OFFROAD_SUV_PAINTS, roadOffroadSuvGeometry } from '../vignette/road-offroad-suv';
import { THREE_ROW_SUV, THREE_ROW_SUV_PAINTS, roadThreeRowSuvGeometry } from '../vignette/road-three-row-suv';
import { BOX_TRUCK, BOX_TRUCK_PAINTS, STEP_VAN, STEP_VAN_PAINTS, roadBoxTruckGeometry, roadStepVanGeometry } from '../vignette/road-trucks';
import { WORK_VAN, WORK_VAN_PAINTS, roadWorkVanGeometry } from '../vignette/road-work-van';

/** How a paint reads on City's dark navy roads: a clear colour, white to mid grey, or near-black. */
export type Tone = 'colour' | 'light' | 'dark';
/** Shares for the shaped cars. Full-size pickups keep their own palette, with more black, so dark
 * sits below the 10% the whole street may have. Vans and box trucks are mostly white (`fleet`). */
export const TONES: Record<Tone, number> = { colour: .40, light: .54, dark: .06 };

interface Car {
  build(detail: { near?: boolean; lean?: boolean }): BufferGeometry;
  size: { length: number };
  paints: Record<string, CarPaint>;
  /** Catalogue paints by tone, with their weights within it. City's sun lifts silver to near-white,
   * so mid greys carry the most weight among the light paints. */
  tones: Record<Tone, Record<string, number>>;
  /** Working vehicles skip the street's tones: most are fleet white. */
  fleet?: Record<string, number>;
}
export const BODIES = {
  sedan: { build: roadMidsizeSedanGeometry, size: MIDSIZE_SEDAN, paints: MIDSIZE_SEDAN_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, pearl: 1, silver: 2, metal: 4 }, dark: { black: 2, underground: 1 } } },
  hatchback: { build: roadHatchbackGeometry, size: HATCHBACK, paints: HATCHBACK_PAINTS, tones: {
    colour: { sand: 5, red: 4 }, light: { white: 2, silver: 2, urban: 2, sonic: 2, meteorite: 1 }, dark: { black: 1 } } },
  crosshatch: { build: roadElectricCrosshatchGeometry, size: ELECTRIC_CROSSHATCH, paints: ELECTRIC_CROSSHATCH_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 3, sage: 3, grey: 2 }, dark: { black: 1 } } },
  electricHatch: { build: roadElectricHatchGeometry, size: ELECTRIC_HATCH, paints: ELECTRIC_HATCH_PAINTS, tones: {
    colour: { green: 1 }, light: { sage: 3, white: 2, grey: 1 }, dark: { black: 1 } } },
  minivan: { build: roadMinivanGeometry, size: MINIVAN, paints: MINIVAN_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, silver: 2, sonic: 3, steel: 1 }, dark: { black: 1 } } },
  compactSuv: { build: roadCompactSuvGeometry, size: COMPACT_SUV, paints: COMPACT_SUV_PAINTS, tones: {
    colour: { blue: 4, green: 3, red: 3 }, light: { white: 2, silver: 2, urban: 3, meteorite: 1 }, dark: { black: 1 } } },
  compactCrossover: { build: roadCompactCrossoverGeometry, size: COMPACT_CROSSOVER, paints: COMPACT_CROSSOVER_PAINTS, tones: {
    colour: { red: 4, green: 3, brown: 2 }, light: { white: 2, pearl: 1, meteor: 4, storm: 1 }, dark: { black: 1 } } },
  threeRowSuv: { build: roadThreeRowSuvGeometry, size: THREE_ROW_SUV, paints: THREE_ROW_SUV_PAINTS, tones: {
    colour: { blue: 4, green: 3, brown: 2 }, light: { white: 2, silver: 2, grey: 3, panthera: 1 }, dark: { black: 1 } } },
  fullSizeSuv: { build: roadFullSizeSuvGeometry, size: FULL_SIZE_SUV, paints: FULL_SIZE_SUV_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, pearl: 1, silver: 4, cypress: 1 }, dark: { black: 2, ash: 1 } } },
  offroadSuv: { build: roadOffroadSuvGeometry, size: OFFROAD_SUV, paints: OFFROAD_SUV_PAINTS, tones: {
    colour: { olive: 4, red: 5 }, light: { white: 4, anvil: 1 }, dark: { black: 1, granite: 1, blue: 1 } } },
  midsizePickup: { build: roadMidsizePickupGeometry, size: MIDSIZE_PICKUP, paints: MIDSIZE_PICKUP_PAINTS, tones: {
    colour: { blue: 4, red: 4, mud: 2, bronze: 1 }, light: { white: 2, silver: 4 }, dark: { black: 1, grey: 2 } } },
  workVan: { build: roadWorkVanGeometry, size: WORK_VAN, paints: WORK_VAN_PAINTS, tones: {
    colour: { blue: 1, red: 1 }, light: { white: 1, silver: 1 }, dark: { grey: 1, black: 1 } }, fleet: { white: 80, silver: 8, blue: 5, grey: 4, red: 3 } },
  boxTruck: { build: roadBoxTruckGeometry, size: BOX_TRUCK, paints: BOX_TRUCK_PAINTS, tones: {
    colour: { red: 1 }, light: { white: 1, silver: 1 }, dark: { black: 1 } }, fleet: { white: 80, silver: 10, red: 10 } },
  stepVan: { build: roadStepVanGeometry, size: STEP_VAN, paints: STEP_VAN_PAINTS, tones: {
    colour: {}, light: { white: 1 }, dark: {} }, fleet: { white: 1 } },
} satisfies Record<string, Car>;
export type BodyId = keyof typeof BODIES;
const cars: Record<BodyId, Car> = BODIES;

/** Kinds of slot the shaped cars fill. Tractor-trailers keep their own body. */
export type BodyKind = 'sedan' | 'suv' | 'hatch' | 'pickup' | 'van' | 'box';
/** `plain` leaves a slot its kind's own body: the full-size pickup, still the commoner one here. */
type Mix = readonly (readonly [BodyId | 'plain', number])[];
export type Fleet = Partial<Record<BodyKind, Mix>>;
/** The first body of each mix is its main one. Far hatches, vans and other SUV bodies join it, or the next SUV body when it is off screen (drawVariants). */
export const LOW_FLEETS = {
  downtown: { sedan: [['sedan', .355], ['hatchback', .35], ['compactCrossover', .295]], suv: [['compactSuv', .48], ['offroadSuv', .30], ['midsizePickup', .22]], box: [['boxTruck', 1]] },
  midtown: { sedan: [['sedan', .505], ['crosshatch', .30], ['compactCrossover', .195]], suv: [['threeRowSuv', .25], ['compactSuv', .345], ['compactCrossover', .185], ['midsizePickup', .22]], box: [['boxTruck', 1]] },
  connector: { sedan: [['sedan', .505], ['minivan', .30], ['compactCrossover', .195]], suv: [['compactSuv', .38], ['fullSizeSuv', .215], ['compactCrossover', .185], ['midsizePickup', .22]], box: [['boxTruck', 1]] },
} as const satisfies Record<string, Fleet>;
export type FleetName = keyof typeof LOW_FLEETS;
/** The electric hatch is not on sale yet, so it is very rare (Refs #1071). */
export const HIGH_FLEET: Fleet = {
  sedan: [['sedan', .69], ['compactCrossover', .31]],
  hatch: [['hatchback', .71], ['crosshatch', .25], ['electricHatch', .04]],
  suv: [['compactSuv', .45], ['compactCrossover', .235], ['threeRowSuv', .115], ['fullSizeSuv', .08], ['offroadSuv', .12]],
  pickup: [['plain', .41], ['midsizePickup', .59]],
  box: [['boxTruck', 1]],
};
/** One van body per layer, so the vans add no draw: parcel vans in Midtown, trade vans elsewhere. */
const HIGH_VANS = { downtown: 'workVan', midtown: 'stepVan', connector: 'workVan' } as const satisfies Record<FleetName, BodyId>;
export const fleetFor = (name: FleetName, quality: 'low' | 'high'): Fleet => quality === 'low' ? LOW_FLEETS[name] : { ...HIGH_FLEET, van: [[HIGH_VANS[name], 1]] };

export const bodyLength = (id: BodyId) => cars[id].size.length;
/** The longest body on a slot that is culled by size. Trucks are not. */
export const LONGEST_BODY = Math.max(...Object.values(cars).filter(car => car !== BODIES.boxTruck).map(car => car.size.length));
/** High draws the detailed form, Low the City form. */
export const bodyGeometry = (id: BodyId, quality: 'low' | 'high') => cars[id].build(quality === 'high' ? { near: true } : { near: false, lean: true });
export const toneOf = (id: BodyId, paint: string) => (Object.keys(TONES) as Tone[]).find(tone => paint in cars[id].tones[tone]);

export interface Look { body: BodyId; paint: string; hex: string }
export interface Dealt<Lane> { lane: Lane; phase: number; threshold: number; kind: string; variant?: unknown; look?: Look; work?: boolean }

/** Hand out the option furthest behind its share, so any run of draws keeps the shares. */
function dealer<T extends string>(options: readonly (readonly [T, number])[]) {
  const total = options.reduce((sum, [, share]) => sum + share, 0), given = options.map(() => 0);
  let n = 0;
  return (allowed: (option: T) => boolean = () => true) => {
    let best = -1, lag = -Infinity;
    n++;
    for (const [i, [option, share]] of options.entries()) {
      const behind = share / total * n - given[i];
      if (behind > lag + 1e-9 && allowed(option)) { best = i; lag = behind; }
    }
    if (best < 0) { n--; return undefined; }
    given[best]++;
    return options[best][0];
  };
}

/**
 * Give every slot of a kind the fleet lists a body and a catalogue paint. Slots are dealt in the order the
 * hourly profile brings them on, so the shares hold at any hour, not only at the busiest. The
 * nearest cars dealt before it in its lane, ahead and behind, may not match in both. No random draw is used and no slot moves.
 */
export function dealLooks<Lane>(slots: readonly Dealt<Lane>[], fleet: Fleet) {
  const lanes = new Map<Lane, Dealt<Lane>[]>();
  // Slots an electric car takes over keep a look for when it is not drawn, outside the tally.
  const deal = (group: readonly Dealt<Lane>[]) => {
    const tone = dealer(Object.entries(TONES) as [Tone, number][]);
    const body = new Map(Object.entries(fleet).map(([kind, mix]) => [kind, dealer(mix)]));
    const paint = new Map<string, ReturnType<typeof dealer<string>>>();
    // A work-truck slot keeps the full-size pickup it was given.
    for (const slot of group.filter(slot => !slot.work).sort((a, b) => a.threshold - b.threshold || a.phase - b.phase)) {
      const id = body.get(slot.kind)?.();
      if (!id || id === 'plain') continue;
      const lane = lanes.get(slot.lane) ?? lanes.set(slot.lane, []).get(slot.lane)!;
      const at = lane.filter(other => other.phase < slot.phase).length;
      const near = lane.length ? [lane[(at + lane.length - 1) % lane.length], lane[at % lane.length]] : [];
      const free = (key: string) => !near.some(other => other.look!.body === id && other.look!.paint === key);
      const { fleet } = cars[id], t = fleet ? 'fleet' : tone()!, key = `${id} ${t}`;
      const next = paint.get(key) ?? paint.set(key, dealer(Object.entries(t === 'fleet' ? fleet! : cars[id].tones[t]))).get(key)!;
      const choice = next(free) ?? next()!;
      slot.look = { body: id, paint: choice, hex: cars[id].paints[choice].hex };
      lane.splice(at, 0, slot);
    }
  };
  deal(slots.filter(slot => !slot.variant));
  deal(slots.filter(slot => slot.variant));
}
