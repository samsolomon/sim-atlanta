import { describe, expect, it } from 'vitest';
import { InstancedMesh, PerspectiveCamera, Plane, Vector3 } from 'three';
import { PHIPPS_DECK, phippsDeckLamps, phippsWalls } from '../../models/landmarks/phipps-plaza';
import { ROAD_CARS } from '../../vignette/road-catalogue';
import { bodySize, carGap, PARKED_CLEAR_M, PARKED_STEEPEST, parkedGeometry, type ParkedCar, type Stall } from '../parked-cars';
import { PHIPPS_DECK_EAST, phippsCityGround, phippsSpec } from './phipps';
import { edgeGap, phippsLotCars, PHIPPS_ROOF_CARS, phippsRoofStalls, phippsTaken } from './phipps-cars';
import posts from './phipps-posts.test.json';
import { cost, Selection } from './selection';
import { StripLandmark } from './strip-landmark';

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

const tiers = ['low', 'high'] as const;
describe.each(tiers)('Phipps surface-lot cars, %s', tier => {
  const parked = phippsLotCars(tier);
  it('keeps every car off the walls, the banks, the lamps and the trees, and near the ground', () => {
    expect(parked.length).toBeGreaterThan(tier === 'low' ? 25 : 60);
    for (const c of parked) {
      const { half, width } = bodySize(c.body), [sin, cos] = [Math.sin(c.turn), Math.cos(c.turn)];
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const ring of phippsWalls(PHIPPS_DECK_EAST))
        expect(edgeGap(c.x + a * half * sin + b * width * cos, c.z + a * half * cos - b * width * sin, ring), `${c.x}, ${c.z}`).toBeGreaterThan(.5);
      for (const [x, z, r] of posts) {
        const u = x / 100 - c.x, v = z / 100 - c.z;
        expect(Math.hypot(Math.max(Math.abs(u * sin + v * cos) - half, 0), Math.max(Math.abs(u * cos - v * sin) - width, 0)) - r / 100).toBeGreaterThan(PARKED_CLEAR_M - .02);
      }
      expect(Math.max(...c.rise!.map(Math.abs))).toBeLessThanOrEqual(PARKED_STEEPEST);
      expect(c.row).toBe('0/41/26');
      // phippsCityGround is a 30 m sample of the same ground, so it is only a rough check.
      if (Math.abs(c.x) < 200 && Math.abs(c.z) < 150) expect(Math.abs(c.y - phippsCityGround(c.x, c.z)), `${c.x}, ${c.z}`).toBeLessThan(3);
    }
  });
  it('keeps every two cars apart', () => {
    parked.forEach((a, i) => parked.slice(0, i).forEach(b => expect(carGap(a, b)).toBeGreaterThan(.03)));
  });
  it('reserves what the cars hold', () => {
    const bodies = new Set(parked.map(c => c.body)), held = phippsSpec(tier).cars!.cost;
    let bytes = 0, triangles = 0;
    for (const body of bodies) {
      const g = parkedGeometry(body), n = parked.filter(c => c.body === body).length;
      bytes += 2 * (Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, g.index!.array.byteLength) + n * 4 * (16 + 3 + 1));
      triangles += n * g.index!.count / 3;
    }
    console.info(tier, parked.length, 'lot cars', { bytes, triangles, draws: bodies.size });
    expect(held.draws).toBe(bodies.size);
    expect(held.bytes).toBeGreaterThanOrEqual(bytes);
    expect(held.triangles).toBeGreaterThanOrEqual(triangles);
    expect(held.triangles).toBeLessThan(triangles * 1.06);
  });
  it('shows them with the near form, over the detailed ground alone', () => {
    const spec = phippsSpec(tier), rows = new Map<string, unknown>(), selection = new Selection(tier), camera = new PerspectiveCamera();
    const planes = [0, 1, 2, 3].map(() => new Plane(new Vector3(1, 0, 0), 50000));
    const mall = new StripLandmark(spec, { value: 0 }, selection, planes, undefined, undefined, () => rows);
    const drawn = (away: number) => {
      camera.position.fromArray(spec.origin).add(new Vector3(0, away, 0));
      mall.update(camera);
      let n = 0;
      mall.traverse(o => { if (o instanceof InstancedMesh) n += o.count; });
      return n;
    };
    expect(drawn(1000)).toBe(0);
    rows.set('0/41/26', 1);
    expect(drawn(4000)).toBe(0);
    expect(drawn(1000)).toBe(parked.length);
    expect(drawn(2200)).toBe(0);
    expect(selection.total()).toEqual(cost(0));
    mall.dispose();
  });
});
