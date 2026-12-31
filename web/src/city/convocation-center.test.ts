import { stubGroundContext } from '../terrain/ground-canvas.node';
import { expect, it, vi } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { boxesFromObject } from './far-board';
import { convocationCenterId, convocationRoofM, createConvocationCenter } from './convocation-center';

const dir = new URL('../../../pipeline/prototypes/square-board/summerhill-north/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const context = JSON.parse(read('context.json').toString());
const site = context.buildings.find((b: { id: string }) => b.id === convocationCenterId);

it('replaces only its own footprint, with the roof deck just under the parapet', () => {
  const other = { ...site, id: 'neighbour' };
  const model = createConvocationCenter([other, site], site, grid)!;
  expect(model.buildings).toEqual([other]);
  model.group.updateMatrixWorld(true);
  const body = model.group.children.find(o => o instanceof Mesh && o.castShadow)!;
  const hit = new Raycaster(new Vector3(270, 100, 1260), new Vector3(0, -1, 0)).intersectObject(body, false)[0];
  expect(hit.point.y + grid.manifest.vertical.sceneZeroNavd88M).toBeCloseTo(convocationRoofM - 0.5, 1);
});

it('keeps the lamps out of the white placeholder, where their boxes would flicker on the walls', () => {
  const model = createConvocationCenter([site], site, grid)!;
  const [body, lamps] = model.group.children;
  expect(boxesFromObject(lamps, model.group, 3, true)).toEqual([]);
  expect(boxesFromObject(body, model.group, 3, true).length).toBeGreaterThan(0);
});

it('keeps the generic massing if the footprint moves', () => {
  const moved = { ...site, rings: [site.rings[0].map(([x, z]: [number, number]) => [x + 100, z])] };
  expect(createConvocationCenter([moved], moved, grid)).toBeNull();
});

// The row's build is what mounts it: this fails if the dispatch line in terrain/model.ts is lost.
it('is mounted by the row build', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: stubGroundContext }) });
  const area = createDowntownTerrain(grid, { ...context, buildings: [site], roads: [], rail: [] }, [], { quality: 'low', batchLandmarks: false });
  expect(area.scenery.getObjectByName('Georgia State Convocation Center')).toBeTruthy();
  area.dispose();
  vi.unstubAllGlobals();
});
