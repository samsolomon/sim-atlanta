import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { runSync } from '../core/slice';
import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import { figureKit, KIND } from './figure-kit';
import { FigureBuilder } from './figure-looks';
import { PARK_CAP, parkDensity, ParkPeople, parkPose, parkRouteSteps, type ParkRoute } from './park-people';
import { StreetFigures } from './street-figures';

const ring: P2[] = [[0, 0], [600, 0], [600, 600], [0, 600]];
const road = (cls: string, pts: P2[], more: Partial<TerrainCity['roads'][number]> = {}) =>
  ({ cls, sub: null, name: null, bridge: false, tunnel: false, pts, ...more });
const board = (roads: TerrainCity['roads']): TerrainCity => ({
  bounds: { minX: -100, maxX: 700, minZ: -100, maxZ: 700 }, buildings: [],
  ground: [{ kind: 'park', sub: null, name: 'Piedmont Park', rings: [ring] }], roads,
} as unknown as TerrainCity);
const routesOf = (roads: TerrainCity['roads'], low = false) => runSync(parkRouteSteps(board(roads), () => 3, low));
// Thirty parallel paths: far more people than either cap.
const crowded = Array.from({ length: 30 }, (_, i) => road('footway', [[20, 20 + i * 19], [580, 20 + i * 19]]));

const clear = { dark: 0, rain: 0, snow: 0, fog: 0 };
const saturday = Date.parse('2026-04-18T14:00:00-04:00');

function shown(people: ParkPeople, ms: number, distance = 1500) {
  const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 20000);
  camera.position.set(300, distance * .7, 300 + distance * .7);
  camera.lookAt(300, 0, 300);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const out = new Map<object, string>();
  people.refresh(ms);
  people.emit(ms / 1000, camera.position, frustum, 900 / (2 * Math.tan(THREE.MathUtils.degToRad(11))),
    (person, p) => out.set(person, `${p.x.toFixed(2)},${p.z.toFixed(2)}`));
  return out;
}

describe('park routes', () => {
  it('keeps to paths inside the park, off sidewalks, crossings, steps and bridges', () => {
    const inside: P2[] = [[100, 100], [300, 100]];
    for (const bad of [road('footway', inside, { sub: 'sidewalk' }), road('footway', inside, { sub: 'crossing' }),
      road('steps', inside), road('footway', inside, { bridge: true }), road('footway', [[700, 100], [900, 100]])])
      expect(routesOf([bad])).toHaveLength(0);
    const [route] = routesOf([road('footway', [[500, 100], [700, 100]])]);
    for (let i = 0; i < route.points.length; i += 3) expect(route.points[i]).toBeLessThanOrEqual(600);
    expect(route.points[1]).toBe(3);
  });

  it('joins ways that meet, and cuts long walks at 300 m', () => {
    const joined = routesOf([road('footway', [[50, 50], [150, 50]]), road('footway', [[150, 50], [250, 52]])]);
    expect(joined).toHaveLength(1);
    expect(joined[0].along.at(-1)).toBeCloseTo(200, 0);
    for (const r of routesOf([road('footway', [[0.5, 80], [599, 80]])])) expect(r.along.at(-1)).toBeLessThanOrEqual(304);
  });

  it('puts bikes on cycleways and Piedmont’s pedestrian ways only', () => {
    const kinds = (cls: string) => new Set(routesOf(crowded.map(r => ({ ...r, cls })))
      .flatMap(r => r.people.map(p => p.kind)));
    expect(kinds('footway').has(KIND.cyclist)).toBe(false);
    expect(kinds('pedestrian').has(KIND.cyclist)).toBe(true);
    expect(kinds('cycleway').has(KIND.cyclist)).toBe(true);
  });

  it('puts no bikes on the pedestrian ways of a park without that estimate', () => {
    const city = board(crowded.map(r => ({ ...r, cls: 'pedestrian' })));
    city.ground![0].name = 'Centennial Olympic Park';
    const people = runSync(parkRouteSteps(city, () => 3, false)).flatMap(r => r.people);
    expect(people.length).toBeGreaterThan(0);
    expect(people.some(p => p.kind === KIND.cyclist)).toBe(false);
  });

  it('stops at a street drawn from the terrain transport', () => {
    const city = board([road('footway', [[100, 100], [300, 100]])]);
    city.terrainTransport = { version: 1, rail: [], roads: [{ kind: 'ground', cls: 'residential', pts: [[200, 50], [200, 150]] }] } as unknown as TerrainCity['terrainTransport'];
    const routes = runSync(parkRouteSteps(city, () => 3, false));
    expect(routes).toHaveLength(2);
  });

  it('walks round a loop without turning back', () => {
    const [loop] = routesOf([road('footway', [[100, 100], [140, 100], [140, 140], [100, 140], [100, 100]])]);
    expect(loop.loop).toBe(true);
  });
});

describe('the Eastside Trail', () => {
  const name = 'Atlanta Beltline Eastside Trail';
  const span: P2[] = [[2493.02, -2180.19], [2499.75, -2148.04]];
  const ways = [road('cycleway', [[2434, -2480], span[0]], { name }), road('cycleway', span, { name: 'Atlanta BeltLine Eastside Trail', bridge: true }),
    road('cycleway', [span[1], [2520, -2050]], { name })];
  const row = (id: string) => ({ name: id, bounds: { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 }, buildings: [], ground: [], roads: ways } as unknown as TerrainCity);
  const build = (id: string) => runSync(parkRouteSteps(row(id), () => -48, false));
  const heightAt = (routes: ParkRoute[], z: number) => routes.flatMap(r => Array.from({ length: r.points.length / 3 }, (_, i) => [r.points[i * 3 + 1], r.points[i * 3 + 2]]))
    .reduce((best, p) => Math.abs(p[1] - z) < Math.abs(best[1] - z) ? p : best, [0, Infinity])[0];

  it('is walked and ridden outside any park, uncut, and over Ponce de Leon on its deck', () => {
    const routes = build('east-s6');
    expect(routes).toHaveLength(1);
    expect(routes[0].along.at(-1)).toBeGreaterThan(400);
    expect(heightAt(routes, -2164)).toBeCloseTo(-41.9, 0);
    expect(heightAt(routes, -2300)).toBe(-48);
    expect(routes[0].people.some(p => p.kind === KIND.cyclist)).toBe(true);
  });

  it('is far busier than a park path, on both tiers', () => {
    const metresEach = (routes: ParkRoute[]) => routes.reduce((m, r) => m + r.along.at(-1)!, 0)
      / routes.reduce((n, r) => n + r.people.length, 0);
    for (const [low, trail, park] of [[false, 8, 20], [true, 16, 40]] as const) {
      expect(metresEach(runSync(parkRouteSteps(row('east-s6'), () => -48, low)))).toBeCloseTo(trail, 0);
      expect(metresEach(routesOf(crowded, low))).toBeCloseTo(park, -.5);
    }
  });

  it('crosses a street at grade', () => {
    const city = row('east-s6');
    city.roads = [...city.roads, road('residential', [[2400, -2300], [2550, -2300]])];
    expect(runSync(parkRouteSteps(city, () => -48, false))).toHaveLength(1);
  });

  it('stops at a building, on a deck too', () => {
    const city = row('east-s6');
    city.buildings = [{ rings: [[[2485, -2170], [2510, -2170], [2510, -2158], [2485, -2158]]] }] as unknown as TerrainCity['buildings'];
    expect(runSync(parkRouteSteps(city, () => -48, false))).toHaveLength(2);
  });

  it('leaves a bridge with no drawn deck empty', () => {
    const routes = build('east-s5');
    expect(routes).toHaveLength(2);
    expect(heightAt(routes, -2164)).toBe(-48);
  });
});

describe('who shows', () => {
  it('follows the hour, day, season and sky', () => {
    const at = (iso: string, sky = clear) => parkDensity(Date.parse(iso), sky);
    expect(at('2026-04-18T03:00:00-04:00')).toBe(0);
    expect(at('2026-04-18T14:00:00-04:00')).toBeGreaterThan(at('2026-04-17T14:00:00-04:00'));
    expect(at('2026-04-18T14:00:00-04:00')).toBeGreaterThan(at('2027-01-16T14:00:00-05:00'));
    expect(at('2026-04-18T14:00:00-04:00', { ...clear, rain: .75 })).toBeLessThan(.4 * at('2026-04-18T14:00:00-04:00'));
    // No block of people arrives on the hour.
    expect(Math.abs(at('2026-04-17T12:00:00-04:00') - at('2026-04-17T11:59:00-04:00'))).toBeLessThan(.01);
  });

  it('is the same for the same clock, however the boards mounted', () => {
    const a = routesOf(crowded.slice(0, 5)), b = routesOf(crowded.slice(5, 10));
    const one = new ParkPeople(false), two = new ParkPeople(false);
    one.setBoard('midtown-central', a); one.setBoard('midtown-upper', b);
    two.setBoard('midtown-upper', b); two.setBoard('midtown-central', a);
    expect([...shown(one, saturday).values()]).toEqual([...shown(two, saturday).values()]);
    expect(shown(one, saturday).size).toBeGreaterThan(0);
  });

  it.each([[true, PARK_CAP.low], [false, PARK_CAP.high]])('stays under the cap (low %s)', (low, cap) => {
    const people = new ParkPeople(low);
    people.setBoard('midtown-central', routesOf([...crowded, ...crowded.map(r => ({ ...r, pts: r.pts.map(([x, z]) => [x, z + 9] as P2) }))], low));
    const n = shown(people, saturday).size;
    expect(n).toBeLessThanOrEqual(cap);
    expect(n).toBeGreaterThan(cap * .8);
  });

  it('never adds a person as the crowd thins, even over the cap', () => {
    const people = new ParkPeople(true);
    people.setBoard('midtown-central', routesOf(crowded, true));
    let before: Map<object, string> | undefined;
    for (const rain of [0, .1, .3, .6, 1]) {
      people.setSky({ ...clear, rain });
      const now = shown(people, saturday);
      if (before) for (const person of now.keys()) expect(before.has(person)).toBe(true);
      before = now;
    }
  });

  it('shows nobody from the full-board distance or in the small hours', () => {
    const people = new ParkPeople(false);
    people.setBoard('midtown-central', routesOf(crowded));
    expect(shown(people, saturday, 15000).size).toBe(0);
    expect(shown(people, Date.parse('2026-04-18T03:00:00-04:00')).size).toBe(0);
    people.removeBoard('midtown-central');
    expect(shown(people, saturday).size).toBe(0);
  });

  it('stands still for a minute at a time with reduced motion', () => {
    const people = new ParkPeople(false, true);
    people.setBoard('midtown-central', routesOf(crowded.slice(0, 5)));
    expect([...shown(people, saturday + 5000).values()]).toEqual([...shown(people, saturday + 50000).values()]);
  });

  it('keeps a walker on the route at every time', () => {
    const [r] = routesOf([road('footway', [[100, 100], [200, 100]])]) as [ParkRoute];
    const pose = { x: 0, y: 0, z: 0, angle: 0, stride: 0 };
    for (let t = 0; t < 400; t += 7) {
      parkPose(r, r.people[0], saturday / 1000 + t, pose);
      expect(pose.x).toBeGreaterThanOrEqual(99.5);
      expect(pose.x).toBeLessThanOrEqual(200.5);
      expect(Math.abs(pose.z - 100)).toBeLessThanOrEqual(.46);
    }
  });
});

describe('the kit', () => {
  const kit = figureKit();
  const part = kit.getAttribute('part');
  const of = (kind: number) => Array.from({ length: part.count }, (_, i) => i).filter(i => part.getY(i) >> kind & 1);

  it('stays within 180 triangles', () => {
    expect(kit.getAttribute('position').count / 3).toBeLessThanOrEqual(180);
  });

  // The distant walker and rider as StreetFigures drew them before they joined the kit.
  function distant(rider: boolean) {
    const b = new FigureBuilder();
    b.addGeometry(new THREE.CylinderGeometry(.19, .13, .57, 4).translate(0, 1.04, 0), 'top');
    b.addGeometry(new THREE.OctahedronGeometry(.19).translate(0, 1.51, .02), 'skin');
    if (rider) {
      for (const z of [-.54, .54]) {
        b.addGeometry(new THREE.CircleGeometry(.33, 6).rotateY(Math.PI / 2).translate(0, .33, z), '#303038');
        b.addGeometry(new THREE.CircleGeometry(.33, 6).rotateY(-Math.PI / 2).translate(0, .33, z), '#303038');
      }
      b.box(.20, .22, 1.05, 0, .57, 0, 'frame');
    } else b.addGeometry(new THREE.CylinderGeometry(.14, .105, .76, 4).translate(0, .38, 0), 'trousers');
    return b.geometry();
  }
  it.each([[KIND.farWalker, false], [KIND.farRider, true]])('draws distant kind %s with the old triangles, in order', (kind, rider) => {
    const old = distant(rider);
    for (const name of ['position', 'normal', 'color', 'uv']) {
      const a = kit.getAttribute(name), size = a.itemSize;
      const values = of(kind).flatMap(i => Array.from({ length: size }, (_, k) => a.array[i * size + k]));
      expect(values).toEqual(Array.from(old.getAttribute(name).array));
    }
  });

  it('draws distant figures and park people in one mesh', () => {
    const parks = new ParkPeople(false);
    parks.setBoard('midtown-central', routesOf(crowded));
    const figures = new StreetFigures([], () => 0, false, undefined, parks);
    expect(figures.group.children.every(m => (m as THREE.InstancedMesh).count === 0)).toBe(true);
    const camera = new THREE.PerspectiveCamera(22, 1.6, 20, 20000);
    camera.position.set(300, 1000, 1300);
    camera.lookAt(300, 0, 300);
    figures.update(saturday, camera, 900);
    const live = figures.group.children.filter(m => (m as THREE.InstancedMesh).count > 0);
    expect(live.map(m => m.name)).toEqual(['Distant figures and park people']);
    figures.dispose();
  });
});
