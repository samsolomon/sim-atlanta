import { describe, expect, it } from 'vitest';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { Builder } from '../vignette/geom';
import { carStats } from '../vignette/car-parts';
import { ROAD_CARS, type RoadCar } from '../vignette/road-catalogue';
import { vehicleMaterial } from '../vignette/vehicles';
import { appendLightCar, parks, bodySize, carGap, isRed, lightShapes, settle, siteShapes, PARKED_REACH_M, parkCars, parkedGeometry, parkedMatrix, ParkedCars, type ParkedCar, type Stall } from './parked-cars';
import { nearParkedGeometry } from './parked-near';
import { lightCarGeometry, outlineOf, OUTLINES, type LightBody } from './parked-forms';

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
  const options = { share: .4, entrances: [[0, 60]] as [number, number][], seed: 3, shapes: siteShapes('high', 1) };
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
    const far = parkCars(lot, { share: .4, seed: 3, shapes: siteShapes('high', 1) }), taken = new Set(far.map(c => `${Math.round(c.x / 2.7)} ${Math.round(c.z / 17)}`));
    const beside = [...taken].filter(key => { const [x, z] = key.split(' ').map(Number); return taken.has(`${x + 1} ${z}`); }).length;
    expect(beside / taken.size).toBeGreaterThan(.48);
  });
  it('never parks a car longer than its stall, or matches a neighbour in shape and paint', () => {
    expect(parkCars(lot.map(s => ({ ...s, depth: 4.7 })), options).every(c => 2 * bodySize(c.body).half <= 5.15)).toBe(true);
    for (let i = 1; i < cars.length; i++) if (Math.abs(cars[i].x - cars[i - 1].x) < 3.2) expect(`${cars[i].body}${cars[i].paint}`).not.toBe(`${cars[i - 1].body}${cars[i - 1].paint}`);
    expect(cars.every(c => /^#[0-9a-f]{6}$/i.test(c.paint))).toBe(true);
  });
  it('draws each car once, in one mesh a shape, and swaps the close ones', () => {
    for (const tier of ['low', 'high'] as const) {
      const mine = parkCars(lot, { ...options, shapes: siteShapes(tier, 1) }), group = new ParkedCars(mine, vehicleMaterial({ value: 0 }, true), { closer: 60, geometry: body => nearParkedGeometry(body, tier) });
      const shown = () => group.children.filter(m => m.visible) as unknown as { count: number; name: string }[];
      expect(shown().length).toBeLessThanOrEqual({ low: 3, high: 10 }[tier]);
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
    expect((g.index?.count ?? g.getAttribute('position').count) / 3).toBe(carStats(parkedGeometry(cars[0].body)).triangles);
    g.computeBoundingBox();
    const mid = g.boundingBox!.getCenter(new Vector3());
    expect(Math.hypot(mid.x - cars[0].x, mid.z - cars[0].z)).toBeLessThan(.3);
  });
});

describe('a full lot', () => {
  it.each(['low', 'high'] as const)('keeps cars parked back to back apart, %s', tier => {
    const stalls: Stall[] = [];
    for (let i = 0; i < 600; i++) for (const s of [0, 1]) stalls.push({ x: i * 2.7, y: 0, z: s * 5.5, dx: 0, dz: s ? -1 : 1, depth: 5.5 });
    const cars = parkCars(stalls, { share: 1, seed: 11, shapes: siteShapes(tier, 1) });
    const front = cars.filter(c => c.z < 2.75), back = cars.filter(c => c.z >= 2.75);
    expect(front.length + back.length).toBeGreaterThan(1000);
    // Turning a car by the most the kit allows (0.025 rad) moves a bumper corner by under 3 cm.
    expect(Math.max(...front.map(c => c.z + bodySize(c.body).half))).toBeLessThanOrEqual(2.7 + 1e-6);
    expect(Math.min(...back.map(c => c.z - bodySize(c.body).half))).toBeGreaterThanOrEqual(2.8 - 1e-6);
  });
  it('leaves a few cars in a lot far from the door', () => {
    const lot = (x0: number): Stall[] => Array.from({ length: 400 }, (_, i) => ({ x: x0 + (i % 20) * 2.7, y: 0, z: Math.floor(i / 20) * 8.5, dx: 0, dz: 1, depth: 5.5 }));
    const cars = parkCars([...lot(0), ...lot(600)], { share: .2, entrances: [[20, -10]], seed: 5, shapes: siteShapes('high', 1) });
    const far = cars.filter(c => c.x > 300).length;
    expect(far).toBeGreaterThan(5);
    expect(far).toBeLessThan(cars.length / 3);
  });
});

describe('a believable lot', () => {
  // Fifty rows of 80 stalls, back to back in pairs across 6 m aisles.
  const rows: Stall[] = [];
  for (let r = 0; r < 50; r++) for (let i = 0; i < 80; i++) rows.push({ x: i * 2.7, y: 0, z: Math.floor(r / 2) * 17 + (r % 2 ? 5.5 : 0), dx: 0, dz: r % 2 ? -1 : 1, depth: 5.5 });
  it.each(['low', 'high'] as const)('paints about one car in twelve red, and never two close together, %s', tier => {
    const cars = parkCars(rows, { share: .8, seed: 11, shapes: siteShapes(tier, 1) }), reds = cars.filter(c => isRed(c.paint));
    expect(reds.length / cars.length).toBeGreaterThan(1 / 18);
    expect(reds.length / cars.length).toBeLessThan(1 / 11);
    // The rule measures from stall centres; a car stands at most about half a metre off its own.
    for (const a of reds) for (const b of reds) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(6);
  });
  it('leaves single gaps in a full row and stands some cars nose out', () => {
    const cars = parkCars(rows, { share: 1, seed: 11, shapes: siteShapes('high', 1) }), row = new Set(cars.filter(c => c.z < 2.75).map(c => Math.round(c.x / 2.7)));
    const gaps = Array.from({ length: 80 }, (_, i) => i).filter(i => !row.has(i));
    expect(gaps.length).toBeGreaterThan(2);
    expect(gaps.length).toBeLessThan(16);
    expect(gaps.some(i => gaps.includes(i + 1))).toBe(false);
    const out = cars.filter(c => Math.floor((c.z + 3) / 5.5) % 2 === 0 && c.z < 2.75 && Math.cos(c.turn) < 0).length / cars.filter(c => c.z < 2.75).length;
    expect(out).toBeGreaterThan(.15);
    expect(out).toBeLessThan(.45);
  });
  it.each(['low', 'high'] as const)('keeps every car 2 m clear of lamps and trees, %s', tier => {
    const posts = Array.from({ length: 40 }, (_, i) => [i * 5.3, (i % 9) * 17 + 1.2, .5] as [number, number, number]);
    // From the post's edge to the car's own turned outline.
    const gap = (c: ParkedCar) => Math.min(...posts.map(([x, z, r]) => {
      const u = x - c.x, v = z - c.z, [sin, cos] = [Math.sin(c.turn), Math.cos(c.turn)];
      const long = Math.abs(u * sin + v * cos) - bodySize(c.body).half, wide = Math.abs(u * cos - v * sin) - bodySize(c.body).width;
      return Math.hypot(Math.max(long, 0), Math.max(wide, 0)) - r;
    }));
    const near = (avoid?: typeof posts) => parkCars(rows, { share: 1, seed: 11, shapes: siteShapes(tier, 1), avoid }).filter(c => gap(c) < 2).length;
    expect(near()).toBeGreaterThan(60);
    expect(near(posts)).toBe(0);
  });
  it('stands all four wheels on a slope', () => {
    const ground = (x: number, z: number) => 3 + .06 * x - .04 * z;
    for (const car of parkCars(rows.slice(0, 200).map(s => settle(s, ground)!), { share: .9, seed: 11, shapes: siteShapes('high', 1) })) {
      const m = parkedMatrix(car);
      expect(m.determinant()).toBeCloseTo(1, 6);
      for (const long of [-1.45, 1.45]) for (const wide of [-.8, .8]) {
        const wheel = new Vector3(wide, 0, long).applyMatrix4(m);
        expect(Math.abs(wheel.y - ground(wheel.x, wheel.z))).toBeLessThan(.01);
      }
    }
  });
  it('leaves a stall on a bank empty', () => {
    const lot = rows.slice(0, 200), mid = lot.map(s => s.x).sort((a, b) => a - b)[100];
    const on = (ground: (x: number) => number) => parkCars(lot.flatMap(s => settle(s, ground) ?? []), { share: 1, full: true, seed: 11, shapes: siteShapes('high', 1) });
    const flat = on(() => 3), bank = on(x => 3 + Math.max(0, x - mid) * .6);
    const low = (cars: typeof flat) => cars.filter(c => c.x < mid - 2).length;
    expect(low(flat)).toBeGreaterThan(20);
    expect(low(bank)).toBe(low(flat));
    expect(bank.filter(c => c.x > mid + 2)).toEqual([]);
  });
  it('measures the gap between whole cars, at any angle', () => {
    const car = (x: number, z: number, turn = 0): ParkedCar => ({ body: 'sedan', paint: '#ffffff', x, y: 0, z, turn });
    const box = new Vector3(), g = lightCarGeometry('sedan');
    g.computeBoundingBox();
    g.boundingBox!.getSize(box);
    expect(carGap(car(0, 0), car(box.x + .2, 0))).toBeCloseTo(.2, 2);
    expect(carGap(car(0, 0), car(0, box.z + .2, Math.PI))).toBeCloseTo(.2, 2);
    // Noses crossing in an X: no corner of either lies in the other.
    expect(carGap(car(0, 0, Math.PI / 4), car(0, .1, -Math.PI / 4))).toBeLessThan(-1);
    // A corner just inside a neighbour's side.
    expect(carGap(car(0, 0), car(box.x / 2 + box.z / 2 - .05, 0, Math.PI / 2))).toBeCloseTo(-.05, 2);
  });
  it('draws nothing past the reach', () => {
    const group = new ParkedCars(parkCars(rows, { share: .3, seed: 11, shapes: siteShapes('high', 1) }), vehicleMaterial({ value: 0 }, true));
    group.place(new Vector3(0, PARKED_REACH_M + 10, 0));
    expect(group.children.some(m => m.visible)).toBe(false);
    group.place(new Vector3(0, 900, 0));
    expect(group.children.every(m => m.visible)).toBe(true);
    group.dispose();
  });
});

it('fills every stall it is given, except one by a post', () => {
  const stalls: Stall[] = Array.from({ length: 40 }, (_, i) => ({ x: i * 2.7, y: 0, z: 0, dx: 0, dz: 1, depth: 4.9 }));
  const full = (avoid?: [number, number, number][]) => parkCars(stalls, { share: 1, full: true, seed: 34, shapes: siteShapes('high', 1), avoid });
  expect(full()).toHaveLength(40);
  const cars = full([[stalls[20].x, 0, .2]]);
  expect(cars.some(c => Math.abs(c.x - stalls[20].x) < 1)).toBe(false);
  expect(cars.length).toBeGreaterThanOrEqual(37);
});

describe('the shapes a site draws', () => {
  it.each([['low', 3], ['high', 10]] as const)('%s keeps to its draws, and neighbours differ', (tier, most) => {
    const sites = Array.from({ length: 12 }, (_, i) => siteShapes(tier, i));
    for (const [i, shapes] of sites.entries()) {
      expect(new Set(shapes).size).toBe(shapes.length);
      expect(shapes).toHaveLength(most);
      expect(shapes.filter(id => !outlineOf(id))).toEqual([]);
      if (i) expect(new Set(shapes)).not.toEqual(new Set(sites[i - 1]));
    }
  });
  it('gives every car with a light body a turn somewhere', () => {
    const shown = new Set(Array.from({ length: 12 }, (_, i) => siteShapes('high', i)).flat());
    expect(lightShapes().filter(id => !shown.has(id))).toEqual([]);
    const low = new Set(Array.from({ length: 12 }, (_, i) => siteShapes('low', i)).flat()), cars: Record<string, RoadCar> = ROAD_CARS;
    expect(lightShapes().filter(id => (cars[id].weight ?? 1) > .5 && !low.has(id))).toEqual([]);
  });
});

it('round-trips every baked rooftop body without changing a vertex, colour, kind or index', async () => {
  const { roofBody, encodeRoofBody, decodeRoofBody } = await import('./roof-body');
  for (const id of parks) {
    const mesh = parkedGeometry(id);
    expect(decodeRoofBody(encodeRoofBody(mesh))).toEqual(roofBody(mesh));
    mesh.dispose();
  }
});

it('packs a lot body to the same mesh it would build, over the roof template\'s own arrays', async () => {
  const { roofBody, encodeRoofBody, decodeRoofBody, packedMesh } = await import('./roof-body');
  for (const id of lightShapes()) {
    const built = parkedGeometry(id), packed = encodeRoofBody(built, true), arrays = decodeRoofBody(packed), mesh = packedMesh(arrays, packed.normal!);
    expect(encodeRoofBody(built)).not.toHaveProperty('normal');
    expect(Object.keys(mesh.attributes).sort()).toEqual(Object.keys(built.attributes).sort());
    for (const [name, a] of Object.entries(built.attributes)) {
      const b = mesh.getAttribute(name);
      expect([b.itemSize, b.normalized, b.array], `${id} ${name}`).toEqual([a.itemSize, a.normalized, a.array]);
    }
    expect(mesh.index!.array).toEqual(built.index!.array);
    expect(roofBody(mesh).position).toBe(arrays.position);
    built.dispose();
    mesh.dispose();
  }
});
