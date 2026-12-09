import { readFileSync } from 'node:fs';
import { Mesh, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Builder } from '../vignette/geom';
import { World, type VBuilding } from '../vignette/world';
import { breweryBuildings, breweryId, warehouseId } from './new-realm-brewing';
import { factoryBuildings, factoryFinish, factoryHeight, factoryId } from './telephone-factory';

const path = new URL('../../../pipeline/prototypes/square-board/east-s7/context.json', import.meta.url);
const buildings: VBuilding[] = JSON.parse(readFileSync(path, 'utf8')).buildings;

it('overrides only the four-storey block and keeps the brewery cut and its footing', () => {
  const cut = breweryBuildings(buildings);
  const rendered = factoryBuildings(cut);
  expect(rendered.filter((b, i) => b !== cut[i]).map(b => b.id)).toEqual([factoryId]);
  const warehouse = rendered.find(b => b.id === warehouseId)!;
  expect(warehouse.parts![0].rings[0].length).toBeGreaterThan(warehouse.rings[0].length);
  expect(factoryFinish(warehouseId)?.dressParts).toBe(true);
  expect(factoryFinish(breweryId)).toBeUndefined();
  expect(buildings.find(b => b.id === factoryId)?.h).toBe(9.1);
  expect(rendered.find(b => b.id === factoryId)?.h).toBe(factoryHeight);
});

it('dresses the cut warehouse part while leaving the brewery roof opening clear', () => {
  const wing = breweryBuildings(buildings).find(b => b.id === warehouseId)!;
  const bounds = { minX: 2700, maxX: 2900, minZ: -1750, maxZ: -1500 };
  const world = new World({ bounds, buildings: [wing], roads: [], rail: [] }, null,
    { terrain: 'flat', clumps: 1, lightMapMax: 64 });
  world.buildBuildings(() => 0, 3, b => factoryFinish(b.id), 'low');
  const mesh = world.group.children[0] as Mesh;
  const hit = (x: number, z: number) => new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObject(mesh)[0];
  expect(hit(2740, -1682)).toBeUndefined();
  expect(hit(2780, -1655)?.point.y).toBeCloseTo(8);
  // Solar ranks sit on the north end, inset five metres along and six back from the edge.
  const [a, b] = wing.rings[0].slice(2, 4), length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
  expect(hit(a[0] + ux * 5 + uz * 6, a[1] + uz * 5 - ux * 6)?.point.y).toBeCloseTo(8.3);
});

it('raises the entrance tower above the four-storey roof and lights a subset of flats', () => {
  const body = new Builder(), windows = new Builder();
  const ring = buildings.find(b => b.id === factoryId)!.rings[0];
  factoryFinish(factoryId)!.drawRing!(body, ring, false, 0, factoryHeight, windows);
  expect(Math.max(...body.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(19);
  expect(windows.pos.length).toBeGreaterThan(0);
  expect(windows.pos.length).toBeLessThan(body.pos.length);
  for (const edge of [1, 3]) {
    const a = ring[edge], b = ring[edge + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
    const heights: number[] = [];
    for (let i = 0; i < windows.pos.length; i += 3) {
      const x = windows.pos[i] - a[0], z = windows.pos[i + 2] - a[1];
      const along = ux * x + uz * z, outward = ux * z - uz * x;
      if (along > 0 && along < length && Math.abs(outward - .12) < .01) heights.push(windows.pos[i + 1]);
    }
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.min(...heights)).toBeGreaterThan(12.8);
  }
});

it('lights all three glass-block recesses more strongly at their heads and lights the entrance door', () => {
  const ring = buildings.find(b => b.id === factoryId)!.rings[0];
  const wash = new Builder();
  factoryFinish(factoryId)!.drawRing!(new Builder(), ring, false, 0, factoryHeight, new Builder(), wash);
  // Three tall glazing quads and the shorter central door, all in the existing wash batch.
  expect(wash.pos.length / 18).toBe(4);
  for (let i = 0; i < 3; i++) {
    const start = i * 18;
    expect(wash.pos[start + 7] - wash.pos[start + 1]).toBeGreaterThan(15);
    expect(wash.col[start + 6]).toBeGreaterThan(wash.col[start] * 2);
  }
  expect(wash.pos[3 * 18 + 7] - wash.pos[3 * 18 + 1]).toBeCloseTo(2.25);
});

it('closes all three brewery cut faces at the eight-metre deck without a generic parapet', () => {
  const wing = breweryBuildings(buildings).find(b => b.id === warehouseId)!;
  const ring = wing.parts![0].rings[0];
  const finish = factoryFinish(warehouseId)!;
  expect(finish.parapet).toBe(0);
  const body = new Builder();
  finish.drawRing!(body, ring, false, 0, 8, new Builder());
  for (const i of [4, 5, 6]) {
    const a = ring[i], b = ring[i + 1];
    const quad = [a, b, b, a, b, a].flatMap(([x, z], j) => [x, [2, 4, 5].includes(j) ? 8 : -.8, z]);
    expect(body.pos.some((_, start) => start % 18 === 0 && quad.every((v, j) => Math.abs(v - body.pos[start + j]) < 1e-7))).toBe(true);
  }
});
