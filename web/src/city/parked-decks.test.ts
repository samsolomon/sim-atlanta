import { expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import garage from './fixtures/international-garage.json';
import landmarkDeck from './fixtures/landmark-deck.json';
import peachtree from './fixtures/peachtree-international-deck.json';
import { createInternationalGarage } from './international-garage';
import { createLandmarkDeck } from './landmark-deck';
import { carGap, parkCars, type Stall } from './parked-cars';
import { lightCarGeometry } from './parked-forms';
import { createPeachtreeInternationalDeck } from './peachtree-international-deck';

const lots = vi.hoisted(() => [] as { stalls: Stall[]; seed: number; triangles: number }[]);
vi.mock('./parked-cars', async original => {
  const kit = await original<typeof import('./parked-cars')>();
  return { ...kit, appendParkedCars: (...[batch, stalls, seed]: Parameters<typeof kit.appendParkedCars>) => {
    const before = batch.pos.length;
    kit.appendParkedCars(batch, stalls, seed);
    lots.push({ stalls: [...stalls], seed, triangles: (batch.pos.length - before) / 9 });
  } };
});

const grid = new GroundGrid({
  version: 1, rows: 2, cols: 2, stepM: 1000,
  bounds: { minX: 200, maxX: 1200, minZ: -1000, maxZ: 0 },
  encoding: 'signed int16 little-endian',
  vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 323.8 },
  scaleM: 0.1, offsetM: 0, noData: -32768, sha256: '',
}, new Int16Array(4).fill(3191).buffer);
const building = (f: unknown) => f as VBuilding;

it.each([
  ["The Landmark's deck", 16, () => createLandmarkDeck([building(landmarkDeck)], grid, [building(landmarkDeck)])],
  ['International Garage', 10, () => createInternationalGarage([building(garage)], grid)],
  ['Peachtree International deck', 8, () => createPeachtreeInternationalDeck([building(peachtree)], grid)],
] as const)('parks kit cars on %s, one a stall and none touching', (_, count, build) => {
  lots.length = 0;
  expect(build()).not.toBeNull();
  expect(lots).toHaveLength(1);
  const { stalls, seed, triangles } = lots[0], cars = parkCars(stalls, { share: 1, full: true, seed, tier: 'high' });
  expect(cars).toHaveLength(count);
  // Every one of them reached the building's mesh.
  expect(triangles).toBe(cars.reduce((n, car) => n + lightCarGeometry(car.body).index!.count / 3, 0));
  for (const [i, car] of cars.entries()) {
    expect(Math.hypot(car.x - stalls[i].x, car.z - stalls[i].z)).toBeLessThan(0.5);
    for (const other of cars.slice(0, i)) expect(carGap(car, other)).toBeGreaterThan(0.05);
  }
});
