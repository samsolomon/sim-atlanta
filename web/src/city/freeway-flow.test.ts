import { expect, it } from 'vitest';
import { Frustum, Matrix4, PerspectiveCamera, Plane, Vector3, type InstancedMesh } from 'three';
import { runSync } from '../core/slice';
import { bounds } from '../square-board/sections';
import type { TerrainCity } from '../terrain/transport-data';
import type { ConnectorBoard } from './connector-traffic';
import { freewayFlow, FreewayTraffic } from './freeway-flow';
import { throughFleet, type Drawn } from './tiles/freeway-traffic';

const drawn: Drawn = { viaduct: () => true, strip: () => true, west: () => true, westBoard: () => false, westHeight: () => -56 };
const steps: number[] = [], flow = (() => {
  const build = freewayFlow(runSync(throughFleet(drawn)));
  for (;;) { const t = performance.now(), step = build.next(); steps.push(performance.now() - t); if (step.done) return step.value; }
})();
type Id = keyof typeof bounds;
const board = (id: Id): ConnectorBoard => ({ city: { bounds: bounds[id], roads: [], buildings: [], rail: [] } as unknown as TerrainCity, roadHeight: (x, z) => -55 + x * .002 - z * .001 });
const all = Object.keys(bounds) as Id[], hourly = { weekday: Array(24).fill(.05), weekend: Array(24).fill(.05) };
const spans = (boards: readonly ConnectorBoard[]) => runSync(flow.on(boards.map(b => b.city.bounds)));
function layer(ids: readonly Id[]) {
  const [home, ...neighbors] = ids.map(board);
  return new FreewayTraffic({ ...home, neighbors, hourly, quality: 'high' }, flow, spans([home, ...neighbors]));
}
interface Car { x: number; y: number; z: number; ux: number; uz: number; half: number; alpha: number; colour: string; far: boolean }
/** Seen whole from 3 km up, unless a view is given. */
function cars(l: FreewayTraffic, clock: number, [view, eye]: [Frustum?, Vector3?] = [undefined, new Vector3(1000, 3000, -3000)]) {
  l.update(clock, 0, view, eye, 2315);
  const out: Car[] = [];
  for (const mesh of l.group.children as InstancedMesh[]) for (let i = 0; i < mesh.count; i++) {
    const m = mesh.instanceMatrix.array, o = i * 16, far = mesh.name.startsWith('Far'), long = mesh.name === 'Far trucks' ? 22.97 : mesh.name === 'semi' ? 22.97 : 4.8, k = Math.hypot(m[o + 8], m[o + 9], m[o + 10]);
    out.push({ x: m[o + 12], y: m[o + 13], z: m[o + 14], ux: m[o + 8] / k, uz: m[o + 10] / k, half: long * k / 2, far,
      alpha: Math.abs(mesh.geometry.getAttribute('tripOpacity').getX(i)), colour: [...mesh.instanceColor!.array.slice(i * 3, i * 3 + 3)].map(v => v.toFixed(3)).join() });
  }
  return out;
}
const at = (hour: number, s = 0) => Date.parse('2027-01-12T05:00:00Z') + hour * 3.6e6 + s * 1000;
/** Half a car's width, less 12 cm: a truck's tail may swing that far over the line where a lane bends. */
const HALF = .78;
const place = (c: Car) => `${c.x.toFixed(2)},${c.z.toFixed(2)},${c.colour}`;
const whole = layer(all);

it('builds in short steps', () => {
  expect(steps.length).toBeGreaterThan(200);
  expect([...steps].sort((a, b) => a - b)[Math.floor(steps.length * .98)]).toBeLessThan(12);
});
it('keeps every car in place when a board loads, and changes none of its paint', () => {
  const l = layer(['downtown', 'midtown-south']);
  const before = cars(l, at(17)), boards = all.map(board);
  expect(before.length).toBeGreaterThan(100);
  l.mount(boards, spans(boards));
  const after = new Map(cars(l, at(17)).map(c => [place(c), c]));
  expect(after.size).toBeGreaterThan(before.length * 1.5);
  for (const c of before) expect(after.has(place(c))).toBe(true);
});
it('never draws two cars in one place, merges and splits included', () => {
  // The boards here are flat, so roads that cross over each other meet: only cars going the same way count.
  const touching: string[] = [];
  let total = 0;
  for (const t of Array.from({ length: 48 }, (_, i) => at(5 + i % 24 * .8, i * 97))) {
    const list = cars(whole, t).filter(c => c.alpha > .5).sort((a, b) => a.x - b.x);
    total += list.length;
    for (const [i, a] of list.entries()) for (let j = i + 1; j < list.length && list[j].x - a.x < 24; j++) {
      const b = list[j], dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(a.y - b.y) > 2.5 || Math.abs(dz) > 24) continue;
      const apart = (p: Car, q: Car) => { const c = Math.abs(p.ux * q.ux + p.uz * q.uz), s = Math.abs(p.ux * q.uz - p.uz * q.ux);
        return Math.abs(dx * p.ux + dz * p.uz) > p.half + q.half * c + HALF * s || Math.abs(dx * p.uz - dz * p.ux) > HALF + q.half * s + HALF * c; };
      if (Math.abs(a.ux * b.ux + a.uz * b.uz) > .94 && !apart(a, b) && !apart(b, a)) touching.push(`${Math.round(a.x)},${Math.round(a.z)} ${a.alpha.toFixed(1)} ${b.alpha.toFixed(1)} angle ${(Math.acos(Math.min(1, Math.abs(a.ux * b.ux + a.uz * b.uz))) * 57.3).toFixed(0)}`);
    }
  }
  expect(total).toBeGreaterThan(200000);
  expect(touching).toEqual([]);
});
it('draws the same car near and far: same place, same paint', () => {
  const camera = new PerspectiveCamera(22, 1.6, 1, 20000), v = (d: number): [Frustum, Vector3] => {
    camera.position.set(62, -55 + d * .6, -2740 + d * .8); camera.lookAt(62, -55, -2740); camera.updateMatrixWorld();
    return [new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), camera.position.clone()];
  };
  const near = cars(whole, at(17), v(180)).filter(c => !c.far), far = new Map(cars(whole, at(17), v(900)).map(c => [`${c.x.toFixed(2)},${c.z.toFixed(2)}`, c]));
  expect(near.length).toBeGreaterThan(10);
  for (const c of near) { const d = far.get(`${c.x.toFixed(2)},${c.z.toFixed(2)}`); if (d) { expect(d.far).toBe(true); expect(d.colour).toBe(c.colour); } }
  expect(near.filter(c => far.has(`${c.x.toFixed(2)},${c.z.toFixed(2)}`)).length).toBeGreaterThan(near.length * .9);
});
it('seats near cars on all four wheels where the ramps have a modelled tread', () => {
  // A road that falls 6 % to the east: only a fitted plane leans a car sideways.
  const camera = new PerspectiveCamera(40, 1.6, 1, 20000), boards = all.map(id => ({ ...board(id), roadHeight: (x: number) => -55 - x * .06 })), [home, ...neighbors] = boards;
  const l = new FreewayTraffic({ ...home, neighbors, hourly, quality: 'high' }, flow, spans(boards));
  camera.position.set(-397, 60, -4817); camera.lookAt(-397, -31, -4917); camera.updateMatrixWorld();
  l.update(at(17), 0, new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), camera.position, 2315);
  let fitted = 0;
  for (const mesh of l.group.children as InstancedMesh[]) if (!mesh.name.startsWith('Far')) for (let i = 0; i < mesh.count; i++) {
    const m = mesh.instanceMatrix.array, o = i * 16;
    if (Math.abs(m[o + 4] - .06 / Math.hypot(1, .06)) < 1e-3 && Math.abs(m[o + 10]) > .5) { fitted++; expect(Math.abs(m[o + 6])).toBeLessThan(1e-3); }
  }
  expect(fitted).toBeGreaterThan(3);
});
it('keeps a semi\'s van paint from near to far', () => {
  cars(whole, at(17));
  const far = whole.group.children.find(m => m.name === 'Far trucks') as InstancedMesh, near = whole.group.children.find(m => m.name === 'semi') as InstancedMesh;
  const paint = Array.from({ length: far.count }, (_, i) => far.geometry.getAttribute('braking').getX(i));
  expect(new Set(paint)).toEqual(new Set([0, 2, 4, 6]));
  for (const mesh of [near, far]) expect(Math.max(...mesh.geometry.getAttribute('aKind').array as Float32Array)).toBe(6);
});
it('keeps headlight pools inside the board where the far strip is cut', () => {
  const added: number[] = [], l = layer(all);
  l.lights = { active: true, inRange: () => true, add: (_a: number, _b: number, _c: number, x: number) => { added.push(x); } } as unknown as typeof l.lights;
  l.poolPlanes = [new Plane(new Vector3(-1, 0, 0), 2600)];
  cars(l, at(22));
  expect(added.length).toBeGreaterThan(50);
  expect(Math.max(...added)).toBeLessThanOrEqual(2600);
});
