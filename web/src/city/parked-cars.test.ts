import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { Builder } from '../vignette/geom';
import { carStats } from '../vignette/car-parts';
import { vehicleMaterial } from '../vignette/vehicles';
import { appendLightCar, nearParkedGeometry, PARKED_MIX, parkCars, ParkedCars, type Stall } from './parked-cars';
import { lightCarGeometry, OUTLINES, type LightBody } from './parked-forms';

const ids = Object.keys(OUTLINES) as LightBody[];
const probe = (g: BufferGeometry) => {
  const mesh = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster(), kind = g.getAttribute('aKind');
  return (from: number[], dir: number[]) => {
    ray.set(new Vector3(...from), new Vector3(...dir));
    const hit = ray.intersectObject(mesh)[0];
    return hit && { point: hit.point, kind: kind.getX(hit.face!.a) };
  };
};

describe.each(ids)('light %s', id => {
  const light = lightCarGeometry(id), road = nearParkedGeometry(id, 'low');
  it('keeps to 150 triangles and the road cars’ attributes', () => {
    expect(carStats(light).triangles).toBeGreaterThanOrEqual(100);
    expect(carStats(light).triangles).toBeLessThanOrEqual(150);
    expect(carStats(light).bytes).toBeLessThan(9000);
    expect(Object.keys(light.attributes).sort()).toEqual(['aKind', 'color', 'normal', 'position']);
  });
  it('has the road model’s outline from the side', () => {
    const [a, b] = [probe(light), probe(road)], half = OUTLINES[id].half;
    const off: string[] = [];
    // Wings and the outside spare are simplified on the off-roader, so it is measured inside them.
    for (let z = -half + .30; z < half - .30; z += .11) {
      if (id === 'offroadSuv' && Math.abs(z) > 1.8) continue;
      const [m, n] = [a([.02, 5, z], [0, -1, 0])!.point.y, b([.02, 5, z], [0, -1, 0])!.point.y];
      if (Math.abs(m - n) > .10) off.push(`${z.toFixed(2)}: ${m.toFixed(2)} for ${n.toFixed(2)}`);
    }
    expect(off).toEqual([]);
    for (const g of [light, road]) g.computeBoundingBox();
    expect(Math.abs(light.boundingBox!.max.z - road.boundingBox!.max.z)).toBeLessThan(.10);
    expect(Math.abs(light.boundingBox!.min.z - road.boundingBox!.min.z)).toBeLessThan(.10);
    expect(light.boundingBox!.min.y).toBeGreaterThan(-.002);
    expect(light.boundingBox!.min.y).toBeLessThan(.02);
    // Beside the middle of the wheelbase, at door height.
    expect(Math.abs(a([4, .85, .1], [-1, 0, 0])!.point.x - b([4, .85, .1], [-1, 0, 0])!.point.x)).toBeLessThan(.06);
  });
  it('shows glass from the front, the back and both sides, and no hole from above', () => {
    const see = probe(light), { cabin, roof, top, half } = OUTLINES[id];
    const y = (top[2] + roof) / 2, mid = (cabin[1] + cabin[2]) / 2 + .3;
    expect(see([0, y, 6], [0, 0, -1])!.kind).toBe(3);
    expect(see([0, y, -6], [0, 0, 1])!.kind).toBe(3);
    for (const s of [-1, 1]) expect(see([s * 4, y, mid], [-s, 0, 0])!.kind).toBe(3);
    for (let z = -half + .05; z < half - .05; z += .07) for (const x of [-.55, -.2, .2, .55]) expect(see([x, 5, z], [0, -1, 0])?.point.y ?? 0, `${x} ${z}`).toBeGreaterThan(.55);
  });
});

it('turns every lamp off, in the light forms and the road models', () => {
  for (const id of ids) for (const g of [lightCarGeometry(id), nearParkedGeometry(id, 'low'), nearParkedGeometry(id, 'high')])
    // The shader's glow terms cover kinds 1, 2 and 5 (vehicles.ts).
    for (const kind of [1, 2, 5]) expect(new Set(g.getAttribute('aKind').array)).not.toContain(kind);
});

const lot: Stall[] = Array.from({ length: 400 }, (_, i) => ({ x: (i % 50) * 2.7, y: 12, z: Math.floor(i / 50) * 17, dx: 0, dz: i % 2 ? 1 : -1, depth: 5.5 }));
describe('parking', () => {
  const options = { share: .4, entrances: [[0, 60]] as [number, number][], seed: 3, tier: 'high' as const };
  const cars = parkCars(lot, options);
  it('takes the share asked for, the same way each time', () => {
    expect(cars).toHaveLength(160);
    expect(parkCars(lot, options)).toEqual(cars);
  });
  it('fills near the entrance first and leaves gaps far away', () => {
    const near = (from: number, to: number) => cars.filter(c => c.x >= from && c.x < to).length;
    expect(near(-1, 45)).toBeGreaterThan(1.8 * near(90, 136));
    expect(near(90, 136)).toBeGreaterThan(5);
  });
  it('clumps: a taken stall has more taken neighbours than chance gives', () => {
    const far = parkCars(lot, { share: .4, seed: 3, tier: 'high' }), taken = new Set(far.map(c => `${Math.round(c.x / 2.7)} ${Math.round(c.z / 17)}`));
    const beside = [...taken].filter(key => { const [x, z] = key.split(' ').map(Number); return taken.has(`${x + 1} ${z}`); }).length;
    expect(beside / taken.size).toBeGreaterThan(.48);
  });
  it('never parks a car longer than its stall, or matches a neighbour in shape and paint', () => {
    expect(parkCars(lot.map(s => ({ ...s, depth: 4.7 })), options).every(c => 2 * OUTLINES[c.body].half <= 5.1)).toBe(true);
    for (let i = 1; i < cars.length; i++) if (Math.abs(cars[i].x - cars[i - 1].x) < 3.2) expect(`${cars[i].body}${cars[i].paint}`).not.toBe(`${cars[i - 1].body}${cars[i - 1].paint}`);
    expect(cars.every(c => /^#[0-9a-f]{6}$/i.test(c.paint))).toBe(true);
  });
  it('draws each car once, in one mesh a shape, and swaps the close ones', () => {
    for (const tier of ['low', 'high'] as const) {
      const mine = parkCars(lot, { ...options, tier }), group = new ParkedCars(mine, vehicleMaterial({ value: 0 }, true), 60, tier);
      const shown = () => group.children.filter(m => m.visible) as unknown as { count: number; name: string }[];
      expect(shown().length).toBeLessThanOrEqual(PARKED_MIX[tier].length);
      group.place(new Vector3(0, 20, 50));
      expect(shown().reduce((n, m) => n + m.count, 0)).toBe(mine.length);
      expect(shown().some(m => m.name.endsWith('near'))).toBe(true);
      group.dispose();
    }
  });
  it('writes the same body into a building’s mesh', () => {
    const batch = new Builder();
    appendLightCar(batch, cars[0]);
    const g = batch.geometry();
    expect((g.index?.count ?? g.getAttribute('position').count) / 3).toBe(carStats(lightCarGeometry(cars[0].body)).triangles);
    g.computeBoundingBox();
    const mid = g.boundingBox!.getCenter(new Vector3());
    expect(Math.hypot(mid.x - cars[0].x, mid.z - cars[0].z)).toBeLessThan(.3);
  });
});

describe('a full lot', () => {
  it.each(['low', 'high'] as const)('keeps cars parked back to back apart, %s', tier => {
    const stalls: Stall[] = [];
    for (let i = 0; i < 600; i++) for (const s of [0, 1]) stalls.push({ x: i * 2.7, y: 0, z: s * 5.5, dx: 0, dz: s ? -1 : 1, depth: 5.5 });
    const cars = parkCars(stalls, { share: 1, seed: 11, tier });
    const front = cars.filter(c => c.z < 2.75), back = cars.filter(c => c.z >= 2.75);
    expect(front.length + back.length).toBe(1200);
    // Turning a car by the most the kit allows (0.025 rad) moves a bumper corner by under 3 cm.
    expect(Math.max(...front.map(c => c.z + OUTLINES[c.body].half))).toBeLessThanOrEqual(2.7 + 1e-6);
    expect(Math.min(...back.map(c => c.z - OUTLINES[c.body].half))).toBeGreaterThanOrEqual(2.8 - 1e-6);
  });
  it('leaves a few cars in a lot far from the door', () => {
    const lot = (x0: number): Stall[] => Array.from({ length: 400 }, (_, i) => ({ x: x0 + (i % 20) * 2.7, y: 0, z: Math.floor(i / 20) * 8.5, dx: 0, dz: 1, depth: 5.5 }));
    const cars = parkCars([...lot(0), ...lot(600)], { share: .2, entrances: [[20, -10]], seed: 5, tier: 'high' });
    const far = cars.filter(c => c.x > 300).length;
    expect(far).toBeGreaterThan(5);
    expect(far).toBeLessThan(cars.length / 3);
  });
});
