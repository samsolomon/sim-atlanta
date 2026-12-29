import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { RoadCar } from '../vignette/road-catalogue';

// One car more than the real catalogue, added the way anyone would: a single entry, with no measured outline.
vi.mock('../vignette/road-catalogue', async original => {
  const real = await original<typeof import('../vignette/road-catalogue')>();
  return { ...real, ROAD_CARS: { ...real.ROAD_CARS, newcomer: { kind: 'pickup', build: real.ROAD_CARS.minivan.build, size: { length: 5.2 }, paints: { teal: { name: 'Teal', hex: '#2a7f86' } } } } };
});
import { ROAD_CARS } from '../vignette/road-catalogue';
import { bodySize, KIND_SHARES, parkCars, parkedGeometry, type Stall } from './parked-cars';
import { lightGeometry, OUTLINES, outlineOf } from './parked-forms';
import { lowBody, strays } from './parked-measure';
import { outlinesFile, outlinesPath } from './parked-outlines';

const cars: Record<string, RoadCar> = ROAD_CARS;
const row = (n: number, more: Partial<Stall> = {}): Stall[] => Array.from({ length: n }, (_, i) => ({ x: i * 2.7, y: 0, z: 0, dx: 0, dz: 1, depth: 4.9, nose: .15, ...more }));
const lot = (stalls: Stall[], seed = 34) => parkCars(stalls, { share: 1, full: true, seed, tier: 'baked' });
const count = (list: ReturnType<typeof lot>) => list.reduce((n, c) => n.set(c.body, (n.get(c.body) ?? 0) + 1), new Map<string, number>());

describe('dealing from the catalogue', () => {
  it('parks a new car from its one entry, as its road body until it is measured', () => {
    const mine = lot(row(16)).filter(c => (c.body as string) === 'newcomer');
    expect(mine.length).toBeGreaterThan(0);
    expect(mine[0].paint).toBe('#2a7f86');
    const kinds = new Set(parkedGeometry(mine[0].body).getAttribute('aKind').array);
    for (const lit of [1, 2, 5]) expect(kinds).not.toContain(lit);
  });
  it('parks every car that fits, and no truck', () => {
    const seen = count(lot(row(400, { depth: 5.8 })));
    expect([...seen.keys()].sort()).toEqual(Object.keys(cars).filter(id => KIND_SHARES[cars[id].kind]).sort());
  });
  it('keeps the kinds at their shares, however many cars a kind has', () => {
    const seen = count(lot(row(2000, { depth: 5.8 })));
    for (const [kind, share] of Object.entries(KIND_SHARES)) {
      const n = [...seen].reduce((sum, [id, k]) => sum + (cars[id].kind === kind ? k : 0), 0);
      expect(n / 2000, kind).toBeCloseTo(share, 2);
    }
  });
  it('fits the cars to the stall: the F-150 not on a 4.9 m one, nothing long against a wall', () => {
    const roof = count(lot(row(400)));
    expect(roof.has('fullSizeSuv')).toBe(true);
    expect(roof.has('pickup')).toBe(false);
    expect(count(lot(row(400, { depth: 5.5 }))).has('pickup')).toBe(true);
    for (const car of lot(row(400, { tail: 0 }))) {
      const half = bodySize(car.body).half;
      expect(half - car.z).toBeLessThanOrEqual(2.45 + 1e-9);
      expect(half + car.z).toBeLessThanOrEqual(2.6 + 1e-9);
    }
  });
});

it('holds the outlines the road models have now', () => {
  // After a change to a road model or the catalogue: pnpm data:cars.
  const saved = JSON.parse(readFileSync(outlinesPath, 'utf8')), { newcomer, ...now } = JSON.parse(outlinesFile().text);
  expect(newcomer).toBeDefined();
  expect(saved).toEqual(now);
});

describe.each(Object.keys(cars).filter(id => id !== 'newcomer' && !(id in OUTLINES) && outlineOf(id)))('measured %s', id => {
  it('stands in for its road model at 100 to 150 triangles', () => {
    const outline = outlineOf(id)!, light = lightGeometry(outline);
    expect(strays(outline, lowBody(cars[id]))).toEqual([]);
    expect(light.index!.count / 3).toBeGreaterThanOrEqual(100);
    expect(light.index!.count / 3).toBeLessThanOrEqual(150);
  });
});

it.each(Object.keys(cars).filter(id => outlineOf(id)?.grille))('keeps the grille of %s clear of its lamps', id => {
  const { ends, head: [low, high, run], grille } = outlineOf(id)!, [lo, hi, wide] = grille!;
  expect(wide <= ends[1] - .045 - run || lo >= high || hi <= low).toBe(true);
});

it.each(Object.keys(cars).filter(id => outlineOf(id)?.bed))('leaves no step along the cab of %s', id => {
  // Every top corner on the shoulder line lies on it, from the bed to the windscreen.
  const o = outlineOf(id)!, rear = -o.half + o.corner[0], p = lightGeometry(o).getAttribute('position');
  let seen = 0;
  for (let i = 0; i < p.count; i++) {
    const [x, y, at] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (Math.abs(Math.abs(x) - o.width + .035) > 1e-3 || at < rear || at > o.cabin[3] + 1e-3 || y < 1) continue;
    expect(y).toBeCloseTo(o.top[1] + (o.top[2] - o.top[1]) * (at - rear) / (o.cabin[3] - rear), 2);
    seen++;
  }
  expect(seen).toBeGreaterThan(4);
});

it('refuses a body that does not match its road model', () => {
  expect(strays(OUTLINES.sedan, lowBody(cars.minivan)).length).toBeGreaterThan(3);
});
