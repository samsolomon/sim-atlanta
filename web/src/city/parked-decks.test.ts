import { expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import garage from './fixtures/international-garage.json';
import landmarkDeck from './fixtures/landmark-deck.json';
import peachtree from './fixtures/peachtree-international-deck.json';
import { createInternationalGarage } from './international-garage';
import { createLandmarkDeck } from './landmark-deck';
import { bodySize, carGap, parkCars, parkedGeometry, type Stall } from './parked-cars';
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

/** Metres from a point to the nearest edge of a building's outline. */
const edge = (f: { rings: number[][][] }, x: number, z: number) => Math.min(...f.rings[0].map(([a, b], i, ring) => {
  const [c, d] = ring[(i + 1) % ring.length], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1)));
  return Math.hypot(x - a - t * (c - a), z - b - t * (d - b));
}));

it.each([
  ["The Landmark's deck", 16, landmarkDeck, [955, -718], () => createLandmarkDeck([building(landmarkDeck)], grid, [building(landmarkDeck)])],
  ['International Garage', 10, garage, [471, -614], () => createInternationalGarage([building(garage)], grid)],
  ['Peachtree International deck', 8, peachtree, [333, -667], () => createPeachtreeInternationalDeck([building(peachtree)], grid)],
] as const)('parks kit cars on %s, one a stall and none touching', (_, count, outline, [ox, oz], build) => {
  lots.length = 0;
  expect(build()).not.toBeNull();
  expect(lots).toHaveLength(1);
  const { stalls, seed, triangles } = lots[0], cars = parkCars(stalls, { share: 1, full: true, seed, tier: 'baked' });
  expect(cars).toHaveLength(count);
  // Every one of them reached the building's mesh.
  expect(triangles).toBe(cars.reduce((n, car) => n + parkedGeometry(car.body).index!.count / 3, 0));
  // At least three different models for every five cars.
  expect(new Set(cars.map(car => car.body)).size).toBeGreaterThanOrEqual(count * .6);
  for (const [i, car] of cars.entries()) {
    expect(Math.hypot(car.x - stalls[i].x, car.z - stalls[i].z)).toBeLessThan(0.6);
    // Its tail keeps to the room its stall gives it: the aisle, or none where a parapet is close.
    const { x, z, dx, dz, depth, tail = .45 } = stalls[i];
    expect(bodySize(car.body).half - ((car.x - x) * dx + (car.z - z) * dz)).toBeLessThan(depth / 2 + tail + .001);
    // The parapet's inner face stands .25 m in from the outline: no bumper corner reaches it.
    const { half, width } = bodySize(car.body), [sin, cos] = [Math.sin(car.turn), Math.cos(car.turn)];
    for (const long of [-half, half]) for (const wide of [-width, width])
      expect(edge(outline, ox + car.x + sin * long + cos * wide, oz + car.z + cos * long - sin * wide), car.body).toBeGreaterThan(.28);
    for (const other of cars.slice(0, i)) expect(carGap(car, other)).toBeGreaterThan(0.05);
  }
});
