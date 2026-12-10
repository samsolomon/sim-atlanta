import { readFileSync } from 'node:fs';
import { Mesh, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { runSync } from '../core/slice';
import { GroundGrid } from '../terrain/grid';
import { World, type VData } from '../vignette/world';
import { edgeBeltlineFinishes } from './edge-beltline';
import { districtBuilding } from './krog-district';

it.each(['high', 'low'] as const)('leaves the trail open under the EDGE footbridge on %s', quality => {
  const root = new URL('../../../pipeline/prototypes/square-board/east-s9/', import.meta.url);
  const { buildings } = JSON.parse(readFileSync(new URL('context.json', root), 'utf8')) as VData;
  const bridge = buildings.find(b => b.id === 'osm:way:737362873')!;
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', root), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', root))).buffer);
  const ground = (x: number, z: number) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M;
  const world = new World({
    bounds: { minX: 2400, maxX: 2500, minZ: 0, maxZ: 100 },
    buildings: [districtBuilding(bridge)], roads: [], rail: [],
  }, null, { terrain: 'flat', clumps: 3, lightMapMax: 1024 });
  runSync(world.buildingSteps(() => ground(2449.5, 46.65), 0, edgeBeltlineFinishes(quality === 'high', ground), quality, true));
  const mesh = world.group.children.find(child => child.userData.building) as Mesh;
  const start = new Vector3(2451.34, ground(2451.34, 45.74) + 2.5, 45.74);
  const below = new Raycaster(start, new Vector3(0, -1, 0));
  expect(below.intersectObject(mesh)).toHaveLength(0);
  const above = new Raycaster(start, new Vector3(0, 1, 0));
  expect(above.intersectObject(mesh)[0]?.distance).toBeGreaterThan(1.5);
  expect(world.farBoxes[0].y0).toBeGreaterThan(start.y);
});
