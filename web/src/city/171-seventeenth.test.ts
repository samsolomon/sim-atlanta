import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import type { P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { createSeventeenthTower, seventeenthTowerId } from './171-seventeenth';

// The staged brookwood-south rings of osm:way:269542125 and its three parts.
const ring: P2[] = [[-237.16, -4167.98], [-236.6, -4204.01], [-212.97, -4203.64], [-196.51, -4203.39], [-183.34, -4203.12], [-178.27, -4203.06], [-171.67, -4203], [-171.84, -4192.44], [-166.17, -4192.35], [-166.4, -4177.84], [-172.06, -4177.92], [-172.24, -4166.97], [-213.53, -4167.61]];
const part = (id: string, plan: P2[], h: number) => ({ id, rings: [plan], h, tier: 'reported' as const });
const site: VBuilding = {
  id: seventeenthTowerId, h: 89, floors: 21, rings: [ring],
  parts: [
    part('osm:way:1562299337', [[-236.6, -4204.01], [-212.97, -4203.64], [-213.53, -4167.61], [-237.16, -4167.98]], 89),
    part('osm:way:1562299338', [[-200.91, -4192.9], [-171.84, -4192.44], [-166.17, -4192.35], [-166.4, -4177.84], [-172.06, -4177.92], [-201.14, -4178.38]], 106),
    part('osm:way:1562299339', [[-212.97, -4203.64], [-213.53, -4167.61], [-172.24, -4166.97], [-172.06, -4177.92], [-171.84, -4192.44], [-171.67, -4203], [-178.27, -4203.06], [-183.34, -4203.12], [-196.51, -4203.39]], 98),
  ],
};
// The ground the tower straddles: the bridge landing to the west, Fowler Street to the east.
const cols = 25, rows = 17, stepM = 5, minX = -260, minZ = -4230;
const heights = Int16Array.from({ length: cols * rows }, (_, i) => minX + (i % cols) * stepM < -200 ? 2763 : 2624);
const grid = new GroundGrid(
  {
    version: 1, rows, cols, stepM,
    bounds: { minX, maxX: minX + (cols - 1) * stepM, minZ, maxZ: minZ + (rows - 1) * stepM },
    encoding: 'signed int16 little-endian',
    vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 323.8 },
    scaleM: 0.1, offsetM: 0, noData: -32768, sha256: '',
  },
  heights.buffer,
);

it.each([
  ['the staged building', site, 276.25],
  // A fitted floor (set apart from the landing here, so ignoring it shows) moves the podium, never
  // the roofs, whatever part heights come with it.
  ['a fitted building', { ...site, floorY: 270 - 323.8, parts: site.parts!.map(p => ({ ...p, h: p.h - 1 })) }, 270],
])('stands the podium of %s on its floor and its roofs at their lidar heights', (_, building, floor) => {
  const result = createSeventeenthTower([building], building, grid)!;
  result.group.updateMatrixWorld(true);
  const roof = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0)).intersectObject(result.group, true)[0].point.y + 323.8;
  expect(roof(-225, -4185)).toBeCloseTo(365.4, 1); // west wing
  expect(roof(-205, -4171)).toBeCloseTo(374.4, 1); // shaft shoulder
  expect(roof(-188, -4185)).toBeCloseTo(382.4, 1); // lightwell crown
  const foot = new Box3().setFromObject(result.group).min.y + 323.8;
  expect(foot).toBeCloseTo(262.4 - .35, 2);
  // The stone podium's top, a window row just above the floor, and windows down the Fowler side.
  const heights: number[] = [];
  result.group.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const position = o.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) heights.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).y + 323.8);
  });
  expect(heights.some(y => Math.abs(y - (floor + 16.5)) < .01)).toBe(true);
  expect(heights.some(y => y > floor + .5 && y < floor + 1.5)).toBe(true);
  // Fowler Street is at 262.4: the lowest glazing is within one storey or so of it, above ground.
  const glazing = Math.min(...heights.filter(y => y > foot + .1));
  expect(glazing).toBeGreaterThan(262.4);
  expect(glazing).toBeLessThan(262.4 + 5.5);
});
