import { existsSync, readFileSync } from 'node:fs';
import { Mesh, Raycaster, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { COLONY_TREE, showHoliday } from '../city/holiday-lights';
import { GroundGrid } from './grid';
import { createDowntownTerrain } from './model';

const dir = new URL('../../public/data/scene/square-board/midtown-upper/', import.meta.url);
const staged = existsSync(new URL('context.json', dir));

it.skipIf(!staged).each(['high', 'low'] as const)('seats the Colony Square tree on the West Retail Roof on %s', quality => {
  const ctx = new Proxy({}, { get: () => () => {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const city = JSON.parse(readFileSync(new URL('context.json', dir), 'utf8'));
  const area = createDowntownTerrain(grid, city, [], { quality, bottomY: -48 });
  try {
    showHoliday(true);
    area.setSeason(358);
    area.group.updateMatrixWorld(true);

    const [x, z] = COLONY_TREE;
    const ray = new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0));
    const buildings = area.scenery.children.filter(o => o.userData.building && !o.name.startsWith('far-board'));
    const roof = ray.intersectObjects(buildings, false)[0];
    expect(roof.point.y - area.terrainAt(x, z)!).toBeGreaterThan(0.5);

    const tree = area.scenery.getObjectByName('holiday Colony Square tree') as Mesh;
    tree.geometry.computeBoundingBox();
    // The trunk extends 30 cm into its support so it has no visible gap.
    expect(tree.geometry.boundingBox!.min.y + 0.3).toBeCloseTo(roof.point.y, 2);
    expect(area.holidayNote(x, z)).toBe('Colony Square Christmas tree');
    expect(area.holidayNote(x - 240, z)).toBe('Colony Square Christmas tree');
    expect(area.holidayNote(x + 251, z)).not.toBe('Colony Square Christmas tree');

    showHoliday(false);
    area.setSeason(180);
    expect(area.scenery.getObjectByName(tree.name)).toBeUndefined();
    expect(area.holidayNote(x, z)).toBeNull();
  } finally {
    showHoliday(false);
    area.dispose();
    vi.unstubAllGlobals();
  }
});
