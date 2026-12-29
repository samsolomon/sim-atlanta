import { InstancedMesh, PerspectiveCamera, Plane, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { deckLamps, LENOX_BLOCKS, LENOX_DECKS, LENOX_RAMPS } from '../../models/landmarks/lenox-square';
import { fadeByTrip, vehicleMaterial } from '../../vignette/vehicles';
import { PARKED_CLEAR_M, PARKED_STEEPEST, type ParkedCar } from '../parked-cars';
import { lightCarGeometry, OUTLINES } from '../parked-forms';
import { lenoxCars } from './lenox-cars';
import { lenoxSpec } from './lenox-square';
import posts from './lenox-posts.test.json';
import { cost, limits, Selection } from './selection';
import { StripLandmark } from './strip-landmark';

/** From a point to a car's own turned outline. */
const gap = (c: ParkedCar, x: number, z: number) => {
  const u = x - c.x, v = z - c.z, [sin, cos] = [Math.sin(c.turn), Math.cos(c.turn)];
  return Math.hypot(Math.max(Math.abs(u * sin + v * cos) - OUTLINES[c.body].half, 0), Math.max(Math.abs(u * cos - v * sin) - OUTLINES[c.body].width, 0));
};
const deckUnder = (c: ParkedCar) => LENOX_DECKS.find(({ plan: [[a, b], , [d, e]] }) => c.x > a && c.x < d && c.z > b && c.z < e);
const planes = [0, 1, 2, 3].map(() => new Plane(new Vector3(1, 0, 0), 50000));
const eye = (distance: number, tier: 'low' | 'high') => {
  const camera = new PerspectiveCamera();
  camera.position.fromArray(lenoxSpec(tier).origin).add(new Vector3(0, distance, 0));
  return camera;
};

describe.each(['low', 'high'] as const)('Lenox parked cars, %s', tier => {
  const cars = lenoxCars(tier), roofs = cars.filter(deckUnder), lots = cars.filter(c => !deckUnder(c));
  it('stands cars on the deck tops, off the ramps and clear of the lamps', () => {
    expect(roofs.length).toBeGreaterThan(100);
    for (const c of roofs) {
      const deck = deckUnder(c)!;
      expect(c.y).toBeCloseTo(deck.top + .02, 2);
      expect(LENOX_RAMPS.some(r => c.x > r[0][0] && c.x < r[2][0] && c.z > r[0][1] && c.z < r[2][1])).toBe(false);
      for (const [u, v] of deckLamps(deck)) expect(gap(c, u, v)).toBeGreaterThan(PARKED_CLEAR_M);
    }
  });
  it('keeps every roof car wholly outside the mall blocks that rise through the decks', () => {
    for (const c of roofs) {
      const o = OUTLINES[c.body], [s, k] = [Math.abs(Math.sin(c.turn)), Math.abs(Math.cos(c.turn))];
      const u = s * o.half + k * o.width, v = k * o.half + s * o.width;
      for (const { plan, top } of LENOX_BLOCKS) {
        const us = plan.map(q => q[0]), vs = plan.map(q => q[1]);
        const clear = c.x - u > Math.max(...us) || c.x + u < Math.min(...us) || c.z - v > Math.max(...vs) || c.z + v < Math.min(...vs);
        expect(top < c.y || clear, `${c.body} at ${c.x}, ${c.z}`).toBe(true);
      }
    }
  });
  it('keeps lot cars off the buildings, the banks and the lamps and trees', () => {
    expect(lots.length).toBeGreaterThan(100);
    for (const c of lots) {
      expect(LENOX_BLOCKS.some(({ plan: [[a, b], , [d, e]] }) => c.x > a && c.x < d && c.z > b && c.z < e)).toBe(false);
      expect(Math.max(...c.rise!.map(Math.abs))).toBeLessThanOrEqual(PARKED_STEEPEST);
      // The list is rounded to a centimetre.
      for (const [x, z, r] of posts) expect(gap(c, x / 100, z / 100) - r / 100).toBeGreaterThan(PARKED_CLEAR_M - .02);
    }
  });
  it('puts no car into another', () => {
    for (const [i, a] of cars.entries()) for (const b of cars.slice(0, i)) if (Math.hypot(a.x - b.x, a.z - b.z) < 6)
      for (const [p, q] of [[a, b], [b, a]]) for (const s of [-.95, 0, .95]) for (const w of [-.9, .9]) {
        const long = s * OUTLINES[p.body].half, wide = w * OUTLINES[p.body].width;
        expect(gap(q, p.x + long * Math.sin(p.turn) + wide * Math.cos(p.turn), p.z + long * Math.cos(p.turn) - wide * Math.sin(p.turn))).toBeGreaterThan(0);
      }
  });
  it('reserves what the cars hold', () => {
    const bodies = new Set(cars.map(c => c.body)), held = lenoxSpec(tier).cars!.cost;
    let bytes = 0, triangles = 0;
    for (const body of bodies) {
      const g = lightCarGeometry(body), n = cars.filter(c => c.body === body).length;
      bytes += 2 * (Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, g.index!.array.byteLength) + n * 4 * (16 + 3 + 1));
      triangles += n * g.index!.count / 3;
    }
    console.log(tier, roofs.length, 'roof', lots.length, 'lot', { bytes, triangles, draws: bodies.size });
    expect(held.draws).toBe(bodies.size);
    expect(held.bytes).toBeGreaterThanOrEqual(bytes);
    expect(held.triangles).toBeGreaterThanOrEqual(triangles);
    expect(held.triangles).toBeLessThan(triangles * 1.05);
  });
  it('come and go with the near form, on their own ledger line', () => {
    const spec = lenoxSpec(tier), selection = new Selection(tier), landmark = new StripLandmark(spec, { value: 0 }, selection, planes);
    const drawn = () => { const found: InstancedMesh[] = []; landmark.traverse(o => { if (o instanceof InstancedMesh) found.push(o); }); return found; };
    landmark.update(eye(4000, tier));
    expect(drawn()).toHaveLength(0);
    landmark.update(eye(1000, tier));
    expect(drawn().reduce((n, m) => n + m.count, 0)).toBe(cars.length);
    expect(selection.charged('landmark/lenox-square/cars')).toBe(true);
    const { material } = drawn()[0], road = fadeByTripped();
    expect((material as typeof road).customProgramCacheKey()).toBe(road.customProgramCacheKey());
    expect(String((material as typeof road).onBeforeCompile)).toBe(String(road.onBeforeCompile));
    landmark.update(eye(2200, tier));
    expect(drawn()).toHaveLength(0);
    expect(selection.total()).toEqual(cost(0));
    landmark.dispose();
  });
  it('shows lot cars only over the detailed ground', () => {
    const rows = new Map<string, unknown>(), landmark = new StripLandmark(lenoxSpec(tier), { value: 0 }, new Selection(tier), planes, undefined, undefined, () => rows);
    const drawn = () => { let n = 0; landmark.traverse(o => { if (o instanceof InstancedMesh) n += o.count; }); return n; };
    landmark.update(eye(1000, tier));
    expect(drawn()).toBe(roofs.length);
    rows.set('0/41/27', 1);
    landmark.update(eye(1000, tier));
    const half = drawn();
    expect(half).toBeGreaterThan(roofs.length);
    rows.set('0/41/26', 1);
    landmark.update(eye(1000, tier));
    expect(half).toBeLessThan(drawn());
    expect(drawn()).toBe(cars.length);
    rows.clear();
    landmark.update(eye(1000, tier));
    expect(drawn()).toBe(roofs.length);
    landmark.dispose();
  });
  it('leaves the mall standing with empty lots when only the cars do not fit', () => {
    const spec = lenoxSpec(tier), selection = new Selection(tier), landmark = new StripLandmark(spec, { value: 0 }, selection, planes);
    selection.charge('full', cost(0, limits[tier].triangles - spec.nearCost.triangles));
    landmark.update(eye(1000, tier));
    expect(selection.charged('landmark/lenox-square')).toBe(true);
    expect(selection.charged('landmark/lenox-square/cars')).toBe(false);
    landmark.dispose();
  });
});

function fadeByTripped() {
  const m = vehicleMaterial({ value: 0 }, true);
  fadeByTrip(m);
  return m;
}
