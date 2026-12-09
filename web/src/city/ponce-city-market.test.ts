import { expect, it, vi } from 'vitest';
import { Color, Mesh, Raycaster, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { createPonceCityMarket, ponceCityMarketId, ponceCityMarketRoofAboveM, ponceShippingRoomId } from './ponce-city-market';
import { letterQuads, PCM_LAWN, PCM_SIGN } from './ponce-city-market-roof';
import { PCM_TOWER_M } from './ponce-city-market-tower';
import { outsideRings } from './skin-kit';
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
  const main = top(2341, -2111), wing = top(2310, -2060), east = top(2430, -2030), tower = top(2405, -2135);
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
  const sign = model.group.getObjectByName('pcm-sign') as Mesh<import('three').BufferGeometry, import('three').MeshLambertMaterial>;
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

it('lights most windows, more of the south front than the Ponce front', () => {
  const model = createPonceCityMarket([site], site, grid)!;
  const [body, lamps] = model.group.children as Mesh[];
  const sign = model.group.getObjectByName('pcm-sign') as Mesh;
  sign.geometry.computeBoundingBox();
  const roof = sign.geometry.boundingBox!.min.y - PCM_SIGN.aboveRoof;
  // Upper window vertices on one wall line, over the courtyard's width (model frame: x is u, z is v).
  // Only the panes' own colours count: the sills, mullions and piers share the wall line.
  const glass = ['#5c6c75', '#66767f', '#51626b'].map(hex => new Color(hex));
  const on = (mesh: Mesh, v: number) => {
    const at = mesh.geometry.getAttribute('position'), colour = mesh.geometry.getAttribute('color');
    let n = 0;
    for (let i = 0; i < at.count; i++)
      if (Math.abs(at.getZ(i) - v) < 0.4 && at.getX(i) > -70 && at.getX(i) < -10 && at.getY(i) < roof - 2 && at.getY(i) > roof - 30 &&
        glass.some(c => Math.abs(c.r - colour.getX(i)) + Math.abs(c.g - colour.getY(i)) + Math.abs(c.b - colour.getZ(i)) < 0.006)) n++;
    return n;
  };
  const share = (v: number) => on(lamps, v) / (on(lamps, v) + on(body, v));
  expect(share(2.45)).toBeGreaterThan(0.4);
  expect(share(45.5)).toBeGreaterThan(share(2.45));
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

const both = () => {
  const shipping = context.buildings.find((b: { id: string }) => b.id === ponceShippingRoomId);
  const model = createPonceCityMarket([site, shipping], site, grid)!;
  model.group.updateMatrixWorld(true);
  return { model, rings: [site.rings[0], shipping.rings[0]] };
};
const points = (mesh: Mesh) => {
  const at = mesh.geometry.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
};

it('lights every glow mesh at night, each in its own colour, and none by day', () => {
  const { model } = both();
  const names = ['pcm-sign', 'pcm-bulbs', 'pcm-red', 'pcm-blue', 'pcm-tent', 'pcm-flood', 'pcm-wash'];
  const meshes = names.map(n => model.group.getObjectByName(n) as Mesh<import('three').BufferGeometry, import('three').MeshLambertMaterial>);
  for (const m of meshes) {
    expect(m.geometry.getAttribute('position').count).toBeGreaterThan(0);
    expect(m.material.emissiveIntensity).toBe(0);
  }
  model.setNight(1);
  for (const m of meshes.slice(0, 5)) expect(m.material.emissiveIntensity).toBeGreaterThan(0.5);
  // The tower's uplight is a wash: its brick and stone stay under half the lit windows.
  const glow = (m: (typeof meshes)[number]) => (m.material.emissive.r + m.material.emissive.g + m.material.emissive.b) * m.material.emissiveIntensity;
  const windows = model.group.children[1] as (typeof meshes)[number];
  for (const m of meshes.slice(5)) {
    expect(glow(m)).toBeGreaterThan(0);
    expect(glow(m)).toBeLessThan(0.5 * glow(windows));
  }
  // The brick stays under release 36's 0.16, and the hip roof is washed, not lit like a window.
  expect(glow(meshes[5])).toBeLessThan(0.12);
  const hit = new Raycaster(new Vector3(2405, 200, -2135), new Vector3(0, -1, 0)).intersectObjects(model.group.children, false)[0];
  expect(hit.object.name).toBe('pcm-wash');
  // Thin shapes in open air need to outshine the ink pass.
  for (const i of [0, 4]) {
    expect(meshes[i].material.emissiveIntensity).toBeGreaterThan(2);
    expect(meshes[i].material.emissiveIntensity).toBeLessThan(2.6);
  }
  // The wash is the windows' warm white, turned far down.
  expect(new Set(meshes.slice(0, 6).map(m => m.material.emissive.getHexString())).size).toBe(6);
});

it('tops the tower with a flagpole well above the hipped roof, inside a tent of strings', () => {
  const { model } = both();
  const body = model.group.children[0] as Mesh;
  const lights = model.group.children[1] as Mesh;
  const roof = new Raycaster(new Vector3(2405, 200, -2135), new Vector3(0, -1, 0)).intersectObjects([body, model.group.getObjectByName('pcm-wash')!], false)[0].point.y;
  // At this height the only geometry on the tower's axis is the pole itself.
  const pole = new Raycaster(new Vector3(2399, roof + 5, -2134.6), new Vector3(1, 0, 0));
  expect(pole.intersectObject(lights, false)).not.toHaveLength(0);
  const top = Math.max(...points(lights).map(p => p.y));
  expect(top - roof).toBeGreaterThan(PCM_TOWER_M.pole - PCM_TOWER_M.apex - 2);
  const strings = Math.max(...points(model.group.getObjectByName('pcm-tent') as Mesh).map(p => p.y));
  expect(strings - roof).toBeGreaterThan(8);
  expect(strings).toBeLessThan(top);
});

it('keeps everything far from a mapped wall low, over the lawn', () => {
  const { model, rings } = both();
  let far = 0;
  for (const mesh of model.group.children as Mesh[]) for (const p of points(mesh)) {
    if (outsideRings(rings, p.x, p.z) <= 11) continue;
    far++;
    const above = p.y - grid.sample(p.x, p.z)! + grid.manifest.vertical.sceneZeroNavd88M;
    expect(above).toBeLessThan(0.8);
    expect(above).toBeGreaterThan(-0.4);
  }
  expect(far).toBeGreaterThan(0);
  expect(PCM_LAWN.u1 - PCM_LAWN.u0).toBeGreaterThan(10);
});

// The row's build is what mounts it: this fails if the dispatch line in terrain/model.ts is lost.
it('is mounted by the row build', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }) }) });
  const area = createDowntownTerrain(grid, { ...context, buildings: [site], roads: [], rail: [] }, [], { quality: 'low', batchLandmarks: false });
  expect(area.scenery.getObjectByName('Ponce City Market')).toBeTruthy();
  area.dispose();
  vi.unstubAllGlobals();
});
