import { expect, it, vi } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { createPonceCityMarket, ponceCityMarketId, ponceCityMarketRoofAboveM } from './ponce-city-market';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s6/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const context = JSON.parse(read('context.json').toString());
const site = context.buildings.find((b: { id: string }) => b.id === ponceCityMarketId);

it('replaces only its own footprint, with a level roof about nine floors up', () => {
  const other = { ...site, id: 'neighbour' };
  const model = createPonceCityMarket([other, site], site, grid)!;
  expect(model.buildings).toEqual([other]);
  model.group.updateMatrixWorld(true);
  const body = model.group.children.find(o => o instanceof Mesh && o.castShadow)!;
  const top = (x: number, z: number) => new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0)).intersectObject(body, false)[0]?.point.y;
  // Main block, the 1948 wing and the east wing share one roof; the tower stands above it.
  const main = top(2330, -2120), wing = top(2310, -2060), east = top(2430, -2030), tower = top(2409, -2135);
  expect(main).toBeDefined();
  expect(wing).toBeCloseTo(main!, 0);
  expect(east).toBeCloseTo(main!, 0);
  expect(tower! - main!).toBeGreaterThan(18);
  expect(tower! - main!).toBeLessThan(30);
  const g = main! - ponceCityMarketRoofAboveM;
  expect(g + grid.manifest.vertical.sceneZeroNavd88M).toBeGreaterThan(250);
});

it('builds the same model when the ring starts at another vertex', () => {
  const ring = site.rings[0] as [number, number][];
  const rotated = { ...site, rings: [[...ring.slice(15), ...ring.slice(0, 15)]] };
  const a = createPonceCityMarket([site], site, grid)!, b = createPonceCityMarket([rotated], rotated, grid)!;
  // Lit panes move between the body and the lamps with the face numbering; the total does not.
  const count = (m: typeof a) => m.group.children.reduce((n, c) => n + (c as Mesh).geometry.getAttribute('position').count, 0);
  expect(count(b)).toBe(count(a));
});

it('keeps the generic massing if the footprint moves', () => {
  const moved = { ...site, rings: [site.rings[0].map(([x, z]: [number, number]) => [x + 100, z])] };
  expect(createPonceCityMarket([moved], moved, grid)).toBeNull();
});

// The row's build is what mounts it: this fails if the dispatch line in terrain/model.ts is lost.
it('is mounted by the row build', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }) }) });
  const area = createDowntownTerrain(grid, { ...context, buildings: [site], roads: [], rail: [] }, [], { quality: 'low', batchLandmarks: false });
  expect(area.scenery.getObjectByName('Ponce City Market')).toBeTruthy();
  area.dispose();
  vi.unstubAllGlobals();
});
