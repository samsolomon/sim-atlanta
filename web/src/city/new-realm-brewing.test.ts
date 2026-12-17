import { GroundGrid } from "../terrain/grid";
import { GroundSurface } from "../terrain/surface";
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Builder, pointInRing, type P2 } from '../vignette/geom';
import { World, type VBuilding } from '../vignette/world';
import { Mesh, Raycaster, Vector3 } from "three";
import { breweryBuildings, breweryFinish, breweryId, breweryPorch, warehouseId } from './new-realm-brewing';

const file = new URL('../../../pipeline/prototypes/square-board/east-s7/context.json', import.meta.url);
const buildings: VBuilding[] = JSON.parse(readFileSync(file, 'utf8')).buildings;
const byId = (rows: VBuilding[], id: string) => rows.find(b => b.id === id)!;
const area = (ring: P2[]) => Math.abs(ring.reduce((s, [x, z], i) => {
  const [a, b] = ring[(i + 1) % ring.length];
  return s + x * b - z * a;
}, 0)) / 2;

it('cuts only the intersection with the brewery from the warehouse mass on S7', () => {
  const source = byId(buildings, warehouseId);
  const result = breweryBuildings(buildings);
  const warehouse = byId(result, warehouseId);
  const mass = warehouse.parts![0];
  expect(warehouse.rings).toBe(source.rings);
  expect(area(source.rings[0]) - area(mass.rings[0])).toBeCloseTo(396.51348, 4);
  expect(mass.h).toBe(source.h);
  expect(pointInRing(2740, -1682, mass.rings[0])).toBe(false);
  expect(pointInRing(2740, -1682, byId(result, breweryId).rings[0])).toBe(true);
  const shared = mass.rings[0].findIndex(([x, z]) => x === 2777.26 && z === -1620.76);
  expect(mass.rings[0][(shared + 1) % mass.rings[0].length]).toEqual([2811.71, -1650.39]);
  expect(byId(result, 'osm:way:211747265')).toBe(byId(buildings, 'osm:way:211747265'));
  expect(source.parts).toBeUndefined();
});

it('reaches the recessed lit doors through the factory frontage in the existing building draw', () => {
  const pair = buildings.filter(b => [warehouseId, breweryId].includes(b.id));
  const world = new World({
    bounds: { minX: 2700, maxX: 2900, minZ: -1750, maxZ: -1600 },
    buildings: breweryBuildings(pair), roads: [], rail: [], ground: [],
  }, null, { terrain: 'flat', clumps: 1, lightMapMax: 256 });
  world.buildBuildings(() => -34, 8, b => b.id === breweryId ? breweryFinish : undefined);
  const mesh = world.group.children[0] as Mesh;
  const across = new Vector3(9.47, 0, 11.53).normalize();
  const inward = new Vector3(across.z, 0, -across.x);
  const eye = new Vector3(2725.23, -30, -1679.23).addScaledVector(across, 1.45).addScaledVector(inward, -2);
  const hit = new Raycaster(eye, inward).intersectObject(mesh)[0];
  expect(hit.distance).toBeCloseTo(4.04, 2);
  const styles = mesh.geometry.getAttribute('aStyle');
  expect(styles.getX(hit.face!.a)).toBe(-2);
  const canopy = new Raycaster(eye.clone().setY(-15), new Vector3(0, -1, 0)).intersectObject(mesh)[0];
  expect(styles.getX(canopy.face!.a)).toBe(-1);
  expect(mesh.geometry.getAttribute('aBase').getX(canopy.face!.a)).toBe(0);
  const deck = new Vector3(2725.23, -15, -1679.23).addScaledVector(across, 7.2).addScaledVector(inward, 4.3);
  const fromAbove = new Raycaster(deck, new Vector3(0, -1, 0)).intersectObject(mesh)[0];
  expect(styles.getX(fromAbove.face!.a)).toBe(-3);
});

it.each(['low', 'high'] as const)('keeps the %s terrain below both outer doorways', quality => {
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', file), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', file))).buffer);
  const mesh = new GroundSurface(grid, quality);
  const [left, right, , rear] = breweryPorch.ring;
  mesh.carve([breweryPorch]);
  for (const u of [.02, .2, .5, .8, .98]) {
    for (const v of [.05, .45, .95]) {
      const x = left[0] + u * (right[0] - left[0]) + v * (rear[0] - left[0]);
      const z = left[1] + u * (right[1] - left[1]) + v * (rear[1] - left[1]);
      expect(mesh.sampleScene(x, z)!).toBeLessThan(-32.55);
    }
  }
  mesh.geometry.dispose();
});

it('keeps the raised garden east of the mapped trail and lights the open terrace on three rows', () => {
  const building = byId(buildings, breweryId);
  const shell = new Builder(), lights = new Builder(), wash = new Builder();
  breweryFinish.drawRing!(shell, building.rings[0], false, -34, -26, lights, wash);
  const roads: { name: string; pts: P2[] }[] = JSON.parse(readFileSync(file, 'utf8')).roads;
  const trail = roads.filter(r => r.name === 'Atlanta Beltline Eastside Trail').flatMap(r =>
    r.pts.slice(1).map((b, i) => [r.pts[i], b]));
  expect(trail.length).toBeGreaterThan(0);
  // Compare the easting of each vertex with the trail segment at its northing.
  const all = [...shell.pos, ...lights.pos, ...wash.pos];
  for (let i = 0; i < all.length; i += 3) {
    const x = all[i], z = all[i + 2];
    const crossing = trail.find(([[, a], [, b]]) => z >= Math.min(a, b) && z < Math.max(a, b));
    expect(crossing).toBeDefined();
    const [[ax, az], [bx, bz]] = crossing!;
    expect(x - (ax + (bx - ax) * (z - az) / (bz - az))).toBeGreaterThan(3);
  }
  const litRows = new Set<number>();
  const len = Math.hypot(9.47, 11.53);
  for (let i = 0; i < wash.pos.length; i += 3) {
    const x = wash.pos[i] - 2725.23, z = wash.pos[i + 2] + 1679.23;
    const u = (9.47 * x + 11.53 * z) / len, v = (11.53 * x - 9.47 * z) / len;
    if (u > 4 && u < 10 && wash.pos[i + 1] > -23.2) {
      for (const row of [-2, 5.7, 14.4]) if (Math.abs(v - row) < .3) litRows.add(row);
    }
  }
  expect([...litRows].sort((a,b) => a-b)).toEqual([-2, 5.7, 14.4]);
});
