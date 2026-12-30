import { InstancedMesh, PerspectiveCamera, Plane, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { deckLamps, LENOX_BLOCKS, LENOX_DECKS, LENOX_RAMPS } from '../../models/landmarks/lenox-square';
import { fadeByTrip, vehicleMaterial } from '../../vignette/vehicles';
import { bodySize, carGap, lightShapes, PARKED_CLEAR_M, PARKED_STEEPEST, parkedGeometry, siteShapes, standIn, type ParkedCar } from '../parked-cars';
import { lenoxCars, lenoxLot, type LenoxLot } from './lenox-cars';
import saved from './lenox-cars.json';
import { lenoxSpec } from './lenox-square';
import posts from './lenox-posts.test.json';
import { cost, limits, Selection } from './selection';
import { StripLandmark } from './strip-landmark';

/** From a point to a car's own turned outline. */
const gap = (c: ParkedCar, x: number, z: number) => {
  const u = x - c.x, v = z - c.z, [sin, cos] = [Math.sin(c.turn), Math.cos(c.turn)];
  return Math.hypot(Math.max(Math.abs(u * sin + v * cos) - bodySize(c.body).half, 0), Math.max(Math.abs(u * cos - v * sin) - bodySize(c.body).width, 0));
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
      const o = bodySize(c.body), [s, k] = [Math.abs(Math.sin(c.turn)), Math.abs(Math.cos(c.turn))];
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
      // City z of every corner: the car waits for the one ground tile it stands on.
      const { origin, turn } = lenoxSpec(tier), half = Math.hypot(bodySize(c.body).half, bodySize(c.body).width);
      const z = origin[2] - Math.sin(turn) * c.x + Math.cos(turn) * c.z;
      expect(c.row === '0/41/26' ? z + half : -z + half, `${c.body} at ${c.x}, ${c.z}`).toBeLessThan(c.row === '0/41/26' ? -10500 : 10500);
      // The list is rounded to a centimetre.
      for (const [x, z, r] of posts) expect(gap(c, x / 100, z / 100) - r / 100).toBeGreaterThan(PARKED_CLEAR_M - .02);
    }
  });
  it('has room in every saved stall for any car the catalogue may deal there', () => {
    // If this fails after a catalogue change, run web/scripts/tiles/park-lenox.mjs again.
    const all = (saved[tier] as LenoxLot[]).flatMap((lot, part) => {
      const { stalls, number, seed } = lenoxLot(tier, lot, part);
      return stalls.map(stall => ({ stall, roof: !lot.row, cars: lightShapes().filter(b => 2 * bodySize(b).half <= stall.longest!).map(b => standIn(stall, number(stall), seed, b)) }));
    });
    expect(all.every(({ cars: c }) => c.length > 0)).toBe(true);
    let worst = Infinity;
    for (const [i, a] of all.entries()) for (const b of all.slice(0, i)) if (Math.abs(a.stall.y - b.stall.y) < 3 && Math.hypot(a.stall.x - b.stall.x, a.stall.z - b.stall.z) < 8)
      for (const c of a.cars) for (const o of b.cars) worst = Math.min(worst, carGap(c, o));
    expect(worst).toBeGreaterThan(.03);
    for (const { roof, cars: mine } of all) if (roof) for (const c of mine) for (const { plan, top } of LENOX_BLOCKS) {
      const o = bodySize(c.body), [s, k] = [Math.abs(Math.sin(c.turn)), Math.abs(Math.cos(c.turn))], u = s * o.half + k * o.width, v = k * o.half + s * o.width;
      const us = plan.map(q => q[0]), vs = plan.map(q => q[1]);
      expect(top < c.y || c.x - u > Math.max(...us) || c.x + u < Math.min(...us) || c.z - v > Math.max(...vs) || c.z + v < Math.min(...vs), `${c.body} at ${c.x}, ${c.z}`).toBe(true);
    }
  });
  it('deals each lot in its own order, with no pattern down a row', () => {
    const lots = (saved[tier] as LenoxLot[]).map((lot, part) => lenoxLot(tier, lot, part));
    let from = 0;
    const dealt = lots.map(({ stalls }) => cars.slice(from, from += stalls.length));
    expect(from).toBe(cars.length);
    for (const [i, mine] of dealt.entries()) {
      const names = mine.map(c => c.body);
      for (const [j, other] of dealt.entries()) if (j < i) {
        const n = Math.min(names.length, other.length), same = other.slice(0, n).filter((c, k) => c.body === names[k]).length / n;
        expect(same, `lots ${j} and ${i}`).toBeLessThan(.75);
        if (tier === 'high') expect(new Set(lots[i].shapes)).not.toEqual(new Set(lots[j].shapes));
      }
      // A strict deal of three shapes comes round every few cars.
      if (names.length > 40) for (let step = 1; step < 9; step++) expect(names.slice(step).filter((b, k) => b === names[k]).length / (names.length - step), `every ${step}`).toBeLessThan(.65);
    }
  });
  it('keeps rare cars rare', () => {
    // In a lot without the common SUV, the Wrangler once took that whole share: 17% of the mall.
    for (const body of ['offroadSuv', 'electricHatch', 'electricSuv']) expect(cars.filter(c => c.body === body).length / cars.length, body).toBeLessThan(.12);
  });
  it('draws the shapes its place on the strip gives it', () => {
    expect([...new Set(cars.map(c => c.body))].sort()).toEqual(siteShapes(tier, 1).sort());
  });
  it('keeps every two cars apart, mirrors included', () => {
    // The generator keeps 5 cm; the list is rounded to a centimetre.
    for (const [i, a] of cars.entries()) for (const b of cars.slice(0, i))
      if (Math.abs(a.y - b.y) < 3 && Math.hypot(a.x - b.x, a.z - b.z) < 7) expect(carGap(a, b), `${a.x}, ${a.z} and ${b.x}, ${b.z}`).toBeGreaterThan(.03);
  });
  it('reserves what the cars hold', () => {
    const bodies = new Set(cars.map(c => c.body)), held = lenoxSpec(tier).cars!.cost;
    let bytes = 0, triangles = 0;
    for (const body of bodies) {
      const g = parkedGeometry(body), n = cars.filter(c => c.body === body).length;
      bytes += 2 * (Object.values(g.attributes).reduce((sum, a) => sum + a.array.byteLength, g.index!.array.byteLength) + n * 4 * (16 + 3 + 1));
      triangles += n * g.index!.count / 3;
    }
    console.log(tier, roofs.length, 'roof', lots.length, 'lot', { bytes, triangles, draws: bodies.size });
    expect(held.draws).toBe(bodies.size);
    expect(held.bytes).toBeGreaterThanOrEqual(bytes);
    expect(held.triangles).toBeGreaterThanOrEqual(triangles);
    expect(held.triangles).toBeLessThan(triangles * 1.1);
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
