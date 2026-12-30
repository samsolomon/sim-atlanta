import { describe, expect, it } from 'vitest';
import { PHIPPS_DECK, phippsDeckLamps } from '../../models/landmarks/phipps-plaza';
import { ROAD_CARS } from '../../vignette/road-catalogue';
import { bodySize, carGap, PARKED_CLEAR_M, type ParkedCar, type Stall } from '../parked-cars';
import { PHIPPS_DECK_EAST } from './phipps';
import { PHIPPS_ROOF_CARS, phippsRoofStalls, phippsTaken } from './phipps-cars';

/** The longest car a stall admits, as far back as it may stand. */
const sizes = Object.keys(ROAD_CARS).map(id => bodySize(id as ParkedCar['body']));
const longest = Math.max(...sizes.map(s => 2 * s.half).filter(l => l <= 5.95));
const cars = (stalls: Stall[]) => stalls.map((s): ParkedCar => ({ body: 'sedan', paint: '#fff', x: s.x, y: s.y, z: s.z, turn: Math.atan2(s.dx, s.dz) }));

describe('Phipps garage roof cars', () => {
  it('lays every stall on the roof, inside the parapet and off the aisles', () => {
    const stalls = phippsRoofStalls(PHIPPS_DECK_EAST);
    expect(stalls.length).toBeGreaterThan(80);
    for (const { x, y, z, dz } of stalls) {
      expect(y).toBeCloseTo(PHIPPS_DECK.top, 1);
      expect(x - 1.35).toBeGreaterThan(PHIPPS_DECK.west + .5);
      expect(x + 1.35).toBeLessThan(PHIPPS_DECK_EAST - .5);
      expect(z - 2.75).toBeGreaterThan(PHIPPS_DECK.near + .5);
      expect(z + 2.75).toBeLessThan(PHIPPS_DECK.far - .5);
      // The aisle starts 10 m in and repeats every 17 m, 6 m wide; the tail meets its edge.
      const tail = (z - dz * 2.75 - PHIPPS_DECK.near - 10 + 170) % 17;
      expect(Math.min(tail, Math.abs(tail - 6))).toBeLessThan(.01);
    }
  });
  it('takes separate stalls, clear of the lamp poles, and Low takes some of High\'s', () => {
    const low = phippsTaken('low', PHIPPS_DECK_EAST), high = phippsTaken('high', PHIPPS_DECK_EAST);
    expect([low.length, high.length]).toEqual([PHIPPS_ROOF_CARS.low, PHIPPS_ROOF_CARS.high]);
    for (const s of low) expect(high.some(h => h.x === s.x && h.z === s.z)).toBe(true);
    const parked = cars(high);
    parked.forEach((a, i) => parked.slice(0, i).forEach(b => expect(carGap(a, b)).toBeGreaterThan(.2)));
    for (const { x, z } of high) for (const [u, v] of phippsDeckLamps(PHIPPS_DECK_EAST))
      expect(Math.hypot(Math.max(Math.abs(u - x) - 1.1, 0), Math.max(Math.abs(v - z) - longest / 2, 0))).toBeGreaterThan(PARKED_CLEAR_M - .1);
  });
});
