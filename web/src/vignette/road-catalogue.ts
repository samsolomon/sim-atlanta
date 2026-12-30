/**
 * Every approved road car, once: how it is built, its size, its paints and what kind of car it is.
 * Adding a car here is all it takes to park it in City's lots (city/parked-cars.ts). `pnpm data:cars`
 * then measures its light body; until that has run, it parks as its Low road body. Cars still being
 * studied stay in the Model Lab. The robotaxi is left out because it keeps moving. City traffic
 * picks its own cars and shares from here (city/traffic-bodies.ts).
 */
import type { BufferGeometry } from 'three';
import type { CarPaint } from './car-parts';
import { COMPACT_CROSSOVER, COMPACT_CROSSOVER_PAINTS, roadCompactCrossoverGeometry } from './road-compact-crossover';
import { COMPACT_SUV, COMPACT_SUV_PAINTS, roadCompactSuvGeometry } from './road-compact-suv';
import { ELECTRIC_CROSSHATCH, ELECTRIC_CROSSHATCH_PAINTS, roadElectricCrosshatchGeometry } from './road-electric-crosshatch';
import { CROSSOVER_LENGTH } from './road-electric-crossover';
import { ELECTRIC_HATCH, ELECTRIC_HATCH_PAINTS, roadElectricHatchGeometry } from './road-electric-hatch';
import { ELECTRIC_SUV, ELECTRIC_SUV_PAINTS, roadElectricSuvGeometry } from './road-electric-suv';
import { PICKUP_PAINTS, roadF150Geometry, roadPickupLength } from './road-f150';
import { FULL_SIZE_SUV, FULL_SIZE_SUV_PAINTS, roadFullSizeSuvGeometry } from './road-full-size-suv';
import { HATCHBACK, HATCHBACK_PAINTS, roadHatchbackGeometry } from './road-hatchback';
import { MIDSIZE_SEDAN, MIDSIZE_SEDAN_PAINTS, roadMidsizeSedanGeometry } from './road-midsize-sedan';
import { MINIVAN, MINIVAN_PAINTS, roadMinivanGeometry } from './road-minivan';
import { MODEL_Y_PAINTS, roadModelYTrafficGeometry } from './road-model-y';
import { OFFROAD_SUV, OFFROAD_SUV_PAINTS, roadOffroadSuvGeometry } from './road-offroad-suv';
import { roadTacomaGeometry, TACOMA, TACOMA_PAINTS } from './road-tacoma';
import { THREE_ROW_SUV, THREE_ROW_SUV_PAINTS, roadThreeRowSuvGeometry } from './road-three-row-suv';
import { BOX_TRUCK, BOX_TRUCK_PAINTS, STEP_VAN, STEP_VAN_PAINTS, roadBoxTruckGeometry, roadStepVanGeometry } from './road-trucks';
import { WORK_VAN, WORK_VAN_PAINTS, roadWorkVanGeometry } from './road-work-van';

export type CarKind = 'car' | 'suv' | 'large' | 'pickup' | 'van' | 'truck';
/** How a paint reads on City's dark navy roads: a clear colour, white to mid grey, or near-black. */
export type Tone = 'colour' | 'light' | 'dark';
export interface RoadCar {
  kind: CarKind;
  /** How common it is among its kind in a parking lot, 1 where nothing is said. */
  weight?: number;
  build(detail: { near?: boolean; lean?: boolean }): BufferGeometry;
  size: { length: number };
  paints: Record<string, CarPaint>;
  /** For City traffic: paints by tone, with their weights within it. A car without them is sorted by `paintTone`. City's sun lifts silver to near-white,
   * so mid greys carry the most weight among the light paints. */
  tones?: Record<Tone, Record<string, number>>;
  /** Working vehicles skip the street's tones: most are fleet white. */
  fleet?: Record<string, number>;
}
export const ROAD_CARS = {
  sedan: { kind: 'car', build: roadMidsizeSedanGeometry, size: MIDSIZE_SEDAN, paints: MIDSIZE_SEDAN_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, pearl: 1, silver: 2, metal: 4 }, dark: { black: 2, underground: 1 } } },
  hatchback: { kind: 'car', build: roadHatchbackGeometry, size: HATCHBACK, paints: HATCHBACK_PAINTS, tones: {
    colour: { sand: 5, red: 4 }, light: { white: 2, silver: 2, urban: 2, sonic: 2, meteorite: 1 }, dark: { black: 1 } } },
  crosshatch: { kind: 'car', weight: .5, build: roadElectricCrosshatchGeometry, size: ELECTRIC_CROSSHATCH, paints: ELECTRIC_CROSSHATCH_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 3, sage: 3, grey: 2 }, dark: { black: 1 } } },
  electricHatch: { kind: 'car', weight: .1, build: roadElectricHatchGeometry, size: ELECTRIC_HATCH, paints: ELECTRIC_HATCH_PAINTS, tones: {
    colour: { green: 3, red: 1 }, light: { sage: 3, white: 2, grey: 1 }, dark: { black: 1 } } },
  minivan: { kind: 'large', weight: .7, build: roadMinivanGeometry, size: MINIVAN, paints: MINIVAN_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, silver: 2, sonic: 3, steel: 1 }, dark: { black: 1 } } },
  compactSuv: { kind: 'suv', build: roadCompactSuvGeometry, size: COMPACT_SUV, paints: COMPACT_SUV_PAINTS, tones: {
    colour: { blue: 4, green: 3, red: 3 }, light: { white: 2, silver: 2, urban: 3, meteorite: 1 }, dark: { black: 1 } } },
  compactCrossover: { kind: 'suv', build: roadCompactCrossoverGeometry, size: COMPACT_CROSSOVER, paints: COMPACT_CROSSOVER_PAINTS, tones: {
    colour: { red: 4, green: 3, brown: 2 }, light: { white: 2, pearl: 1, meteor: 4, storm: 1 }, dark: { black: 1 } } },
  threeRowSuv: { kind: 'large', build: roadThreeRowSuvGeometry, size: THREE_ROW_SUV, paints: THREE_ROW_SUV_PAINTS, tones: {
    colour: { blue: 4, green: 3, brown: 2 }, light: { white: 2, silver: 2, grey: 3, panthera: 1 }, dark: { black: 1 } } },
  fullSizeSuv: { kind: 'large', weight: .8, build: roadFullSizeSuvGeometry, size: FULL_SIZE_SUV, paints: FULL_SIZE_SUV_PAINTS, tones: {
    colour: { blue: 5, red: 4 }, light: { white: 2, pearl: 1, silver: 4, cypress: 1 }, dark: { black: 2, ash: 1 } } },
  offroadSuv: { kind: 'suv', weight: .4, build: roadOffroadSuvGeometry, size: OFFROAD_SUV, paints: OFFROAD_SUV_PAINTS, tones: {
    colour: { olive: 4, red: 5 }, light: { white: 4, anvil: 1 }, dark: { black: 1, granite: 1, blue: 1 } } },
  workVan: { kind: 'van', build: roadWorkVanGeometry, size: WORK_VAN, paints: WORK_VAN_PAINTS, tones: {
    colour: { blue: 1, red: 1 }, light: { white: 1, silver: 1 }, dark: { grey: 1, black: 1 } }, fleet: { white: 80, silver: 8, blue: 5, grey: 4, red: 3 } },
  boxTruck: { kind: 'truck', build: roadBoxTruckGeometry, size: BOX_TRUCK, paints: BOX_TRUCK_PAINTS, tones: {
    colour: { red: 1 }, light: { white: 1, silver: 1 }, dark: { black: 1 } }, fleet: { white: 80, silver: 10, red: 10 } },
  stepVan: { kind: 'truck', build: roadStepVanGeometry, size: STEP_VAN, paints: STEP_VAN_PAINTS, tones: {
    colour: {}, light: { white: 1 }, dark: {} }, fleet: { white: 1 } },
  electricSuv: { kind: 'suv', weight: .3, build: roadElectricSuvGeometry, size: ELECTRIC_SUV, paints: ELECTRIC_SUV_PAINTS },
  modelY: { kind: 'suv', weight: .6, build: () => roadModelYTrafficGeometry(), size: { length: CROSSOVER_LENGTH }, paints: MODEL_Y_PAINTS },
  pickup: { kind: 'pickup', weight: 1.5, build: ({ near }) => roadF150Geometry({ near, paint: '#ffffff' }), size: { length: roadPickupLength('xlt') },
    paints: Object.fromEntries(Object.entries(PICKUP_PAINTS).map(([key, hex]) => [key, { name: key, hex }])) },
  tacoma: { kind: 'pickup', build: roadTacomaGeometry, size: TACOMA, paints: TACOMA_PAINTS },
} satisfies Record<string, RoadCar>;
export type RoadCarId = keyof typeof ROAD_CARS;

/** The tone of a paint nobody has sorted, by eye against the sorted ones: how far its channels spread, then how bright it is. */
export function paintTone(hex: string): Tone {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  if (Math.max(...c) - Math.min(...c) >= .09) return 'colour';
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .38 ? 'light' : 'dark';
}
