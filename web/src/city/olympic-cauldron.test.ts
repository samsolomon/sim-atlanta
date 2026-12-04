import { expect, it } from 'vitest';
import { Box3, type Mesh, type MeshLambertMaterial } from 'three';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import { boxesFromObject } from './far-board';
import { massesOf } from './placeholder.node';
import { cauldronBridgeId, createOlympicCauldron, olympicCauldronId } from './olympic-cauldron';

const grid = new GroundGrid(
  {
    version: 1, rows: 2, cols: 2, stepM: 600,
    bounds: { minX: 0, maxX: 600, minZ: 1100, maxZ: 1700 },
    encoding: 'signed int16 little-endian',
    vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 300 },
    scaleM: 0.1, offsetM: 0, noData: -32768, sha256: '',
  },
  new Int16Array(4).fill(3107).buffer,
);
const building = (id: string) => ({ id, h: 46.6, floors: null, cls: 'yes', rings: [[[316, 1355], [333, 1355], [333, 1372]]] }) as unknown as VBuilding;
const site = [building(olympicCauldronId), building(cauldronBridgeId), building('osm:way:1')];

const triangles = (meshes: Mesh[]) => meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0);

it('replaces both mapped boxes with the measured tower and bridge, within its budget', () => {
  for (const [quality, cap] of [['low', 5000], ['high', 8000]] as const) {
    const model = createOlympicCauldron(site, grid, quality)!;
    expect(model.buildings.map((b) => b.id)).toEqual(['osm:way:1']);
    model.group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model.group);
    const ground = 310.7 - 300;
    // The cauldron's tip at the lidar's 38.4 m; the bridge reaching east of the avenue.
    expect(box.max.y - ground).toBeCloseTo(38.4, 0);
    expect(box.max.x).toBeGreaterThan(371);
    expect(box.max.x).toBeLessThan(374);
    expect(triangles(model.group.children as Mesh[])).toBeLessThan(cap);
    expect(model.group.children).toHaveLength(4);
  }
});

it('stands nothing in Capitol Avenue below the bridge', () => {
  const model = createOlympicCauldron(site, grid, 'high')!;
  for (const mesh of model.group.children as Mesh[]) {
    const p = mesh.geometry.attributes.position;
    // Whole triangles, so a wall with both ends outside the corridor still counts.
    for (let i = 0; i < p.count; i += 3) {
      const xs = [p.getX(i), p.getX(i + 1), p.getX(i + 2)];
      if (Math.max(...xs) <= 337 || Math.min(...xs) >= 368) continue;
      expect(Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) - 310.7).toBeGreaterThan(8);
    }
  }
});

it('lights only the cauldron bowl at night', () => {
  const model = createOlympicCauldron(site, grid, 'high')!;
  const glow = () => (model.group.children as Mesh[]).map((m) => {
    const mat = m.material as MeshLambertMaterial;
    return mat.emissive.getHex() ? mat.emissiveIntensity : 0;
  });
  model.setNight(0);
  expect(glow()).toEqual([0, 0, 0, 0]);
  model.setNight(1);
  const lit = (model.group.children as Mesh[]).filter((_, i) => glow()[i] > 0);
  expect(lit.map((m) => m.name)).toEqual(['Cauldron']);
  // Nothing below the top deck is in it.
  expect(new Box3().setFromObject(lit[0]).min.y).toBeGreaterThan(310.7 - 300 + 33);
});

it('does nothing on a board without the tower', () => {
  expect(createOlympicCauldron([building('osm:way:1')], grid)).toBeNull();
});

it('keeps the raised bridge in the white placeholder, which stands on other meshes', () => {
  const model = createOlympicCauldron(site, grid, 'low')!;
  const boxes = boxesFromObject(model.group, model.group, 3, true);
  // Flat ground under the bake's masses, in the group's own (NAVD88) heights.
  const area = { farBoxes: [], terrainAt: () => 310.7 };
  const { masses, floating, truncated } = massesOf(area, [{ name: 'cauldron', boxes }]);
  expect(floating).toBe(0);
  expect(truncated).toEqual([]);
  expect(masses).toHaveLength(4);
  // The bridge, and the cauldron on top of the tower.
  expect(masses.filter((m) => m.y0 - 310.7 > 3)).toHaveLength(2);
  expect(Math.max(...masses.map((m) => m.y1)) - 310.7).toBeCloseTo(38.4, 0);
});
