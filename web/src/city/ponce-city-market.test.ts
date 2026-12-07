import { expect, it, vi } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { createPonceCityMarket, ponceCityMarketId, ponceCityMarketRoofAboveM, ponceShippingRoomId } from './ponce-city-market';
import { letterQuads, PCM_SIGN } from './ponce-city-market-roof';
import { segDist, type P2 } from '../vignette/geom';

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
  const main = top(2341, -2111), wing = top(2310, -2060), east = top(2430, -2030), tower = top(2409, -2135);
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

it('fits the sign lettering to its published width', () => {
  const quads = letterQuads('PONCE CITY MARKET', PCM_SIGN.width, PCM_SIGN.height).flat();
  expect(Math.min(...quads.map(p => p[0]))).toBeCloseTo(0, 6);
  expect(Math.max(...quads.map(p => p[0]))).toBeCloseTo(PCM_SIGN.width, 6);
  expect(Math.max(...quads.map(p => p[1]))).toBeCloseTo(PCM_SIGN.height, 6);
});

it('stands the sign on the roof west of the tower and lights it at night in its own colour', () => {
  const model = createPonceCityMarket([site], site, grid)!;
  const sign = model.group.children.at(-1) as Mesh<import('three').BufferGeometry, import('three').MeshLambertMaterial>;
  sign.geometry.computeBoundingBox();
  const { min, max } = sign.geometry.boundingBox!;
  // Model frame: x is u along the facade, z is v toward North Avenue.
  expect(max.x - min.x).toBeCloseTo(PCM_SIGN.width, 3);
  expect(min.z).toBeCloseTo(PCM_SIGN.v, 6);
  expect(max.z).toBeCloseTo(PCM_SIGN.v, 6);
  expect(max.x).toBeLessThan(-9.4);
  expect(max.y - min.y).toBeCloseTo(PCM_SIGN.height, 3);
  expect(sign.material.emissiveIntensity).toBe(0);
  model.setNight(1);
  expect(sign.material.emissiveIntensity).toBeGreaterThan(0.5);
  expect(sign.material.emissive.r).toBeGreaterThan(sign.material.emissive.b * 4);
});

it('lights more of the south front than the Ponce front at night', () => {
  const model = createPonceCityMarket([site], site, grid)!;
  const [body, lamps, sign] = model.group.children as Mesh[];
  sign.geometry.computeBoundingBox();
  const roof = sign.geometry.boundingBox!.min.y - PCM_SIGN.aboveRoof;
  // Upper window vertices on one wall line, over the courtyard's width (model frame: x is u, z is v).
  const on = (mesh: Mesh, v: number) => {
    const at = mesh.geometry.getAttribute('position');
    let n = 0;
    for (let i = 0; i < at.count; i++)
      if (Math.abs(at.getZ(i) - v) < 0.4 && at.getX(i) > -70 && at.getX(i) < -10 && at.getY(i) < roof - 2) n++;
    return n;
  };
  const share = (v: number) => on(lamps, v) / (on(lamps, v) + on(body, v));
  expect(share(45.5)).toBeGreaterThan(share(2.45) + 0.12);
});

it('takes the courtyard shipping room over', () => {
  const shipping = context.buildings.find((b: { id: string }) => b.id === ponceShippingRoomId);
  const other = { ...shipping, id: 'neighbour' };
  expect(createPonceCityMarket([site, shipping, other], site, grid)!.buildings).toEqual([other]);
});

it('puts nothing in the rail strip beside the trail', () => {
  const trail = (context.roads as { name?: string; pts: P2[] }[]).filter(r => /eastside trail/i.test(r.name ?? ''));
  const shipping = context.buildings.find((b: { id: string }) => b.id === ponceShippingRoomId);
  const model = createPonceCityMarket([site, shipping], site, grid)!;
  model.group.updateMatrixWorld(true);
  const point = new Vector3();
  let nearest = Infinity;
  for (const mesh of model.group.children as Mesh[]) {
    const at = mesh.geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      point.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
      for (const r of trail) for (let k = 1; k < r.pts.length; k++) nearest = Math.min(nearest, segDist(point.x, point.z, r.pts[k - 1], r.pts[k]));
    }
  }
  expect(nearest).toBeGreaterThan(14.5);
});

// The row's build is what mounts it: this fails if the dispatch line in terrain/model.ts is lost.
it('is mounted by the row build', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }) }) });
  const area = createDowntownTerrain(grid, { ...context, buildings: [site], roads: [], rail: [] }, [], { quality: 'low', batchLandmarks: false });
  expect(area.scenery.getObjectByName('Ponce City Market')).toBeTruthy();
  area.dispose();
  vi.unstubAllGlobals();
});
