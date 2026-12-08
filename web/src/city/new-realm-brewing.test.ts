import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pointInRing, type P2 } from '../vignette/geom';
import { World, type VBuilding } from '../vignette/world';
import { Mesh, Raycaster, Vector3 } from "three";
import { breweryBuildings, breweryFinish, breweryId, warehouseId } from './new-realm-brewing';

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
  expect(mesh.geometry.getAttribute('aStyle').getX(hit.face!.a)).toBe(-2);
});
