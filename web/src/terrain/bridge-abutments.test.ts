import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { segDist } from '../vignette/geom';
import { northConnectorTransport } from '../square-board/connector-ground';
import { southConnectorTransport } from '../square-board/south-connector-decks';
import { inConnectorLanes } from './connector-paint';
import { ribbons } from './connector-corridor';
import { applyRampDecks, ONTO_STREET } from './ramp-decks';
import { GroundGrid } from './grid';
import { junctionPortals } from './junction-decks';
import { streetPortals } from './street-bridges';
import { GroundSurface } from './surface';
import type { TerrainCity } from './transport-data';
import { ABUTMENT_DROP_M, bridgeApproaches, type Portal } from './bridge-approaches';

const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
// A 12 m deck end at z = 0, 10 m above scene zero, approached toward +z. The ground starts
// `drop` metres under the deck and climbs to meet it 20 m back.
const build = (drop: number, abutment?: boolean, roads: TerrainCity['roads'] = []) => {
  const portal: Portal = { edge: [[-6, 0, 10], [6, 0, 10]], direction: [0, 1], curbs: [0.2, 0.8], abutment };
  return bridgeApproaches([portal], 0, (_x, z) => 10 - drop * Math.max(0, 1 - Math.max(0, z) / 20), bounds, roads);
};
const points = (walls: ReturnType<typeof build>['walls']) => {
  const p = walls.getAttribute('position');
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
};
/** Wall area standing across the deck end itself (every corner within 0.5 m of its row). */
const faceArea = (walls: ReturnType<typeof build>['walls']) => {
  const v = points(walls);
  let area = 0;
  for (let i = 0; i < v.length; i += 3) {
    const [a, b, c] = v.slice(i, i + 3);
    if ([a, b, c].some((p) => Math.abs(p[2]) > 0.5)) continue;
    const u = b.map((n, k) => n - a[k]), w = c.map((n, k) => n - a[k]);
    area += Math.abs(u[0] * w[1] - u[1] * w[0]) / 2;
  }
  return area;
};

it('closes a high surveyed deck end from the deck to the ground', () => {
  const { walls } = build(11, true);
  // At least the 12 m x 11 m opening; the pilasters add to it.
  expect(faceArea(walls)).toBeGreaterThan(12 * 11);
  const low = Math.min(...points(walls).filter((p) => Math.abs(p[2]) < 0.5).map((p) => p[1]));
  expect(low).toBeLessThan(-1);
});

it('leaves low ends and inferred landings open', () => {
  expect(faceArea(build(ABUTMENT_DROP_M - 1, true).walls)).toBeLessThan(1);
  expect(faceArea(build(11).walls)).toBeLessThan(1);
});

it('breaks the coping where a street joins across the edge', () => {
  // The coping alone stands proud of the side walls at x = ±6.
  const proud = (walls: ReturnType<typeof build>['walls'], side: number) =>
    points(walls).filter((p) => p[0] * side > 6.1 && p[2] > 7.9 && p[2] < 12.1).length;
  const street = { cls: 'residential', pts: [[-20, 10], [0, 10]] } as TerrainCity['roads'][number];
  const { walls } = build(11, true, [street]);
  expect(proud(build(11, true).walls, -1)).toBeGreaterThan(0);
  expect(proud(walls, -1)).toBe(0);
  expect(proud(walls, 1)).toBeGreaterThan(0);
});

it('checks the full street width across an index cell boundary', () => {
  // The left edge is at x = 1, the street ends in the next cell at x = -1.
  const portal: Portal = { edge: [[1, 0, 10], [13, 0, 10]], direction: [0, 1], curbs: [0.2, 0.8], abutment: true };
  const leftLip = (roads: TerrainCity['roads']) => {
    const bare = (_x: number, z: number) => 10 - 11 * Math.max(0, 1 - Math.max(0, z) / 20);
    const { walls } = bridgeApproaches([portal], 0, bare, bounds, roads);
    return points(walls).filter(([x, , z]) => x < 0.9 && z > 7.9 && z < 12.1);
  };
  const street = { cls: 'residential', pts: [[-20, 10], [-1, 10]] } as TerrainCity['roads'][number];
  expect(leftLip([]).length).toBeGreaterThan(0);
  expect(leftLip([street])).toHaveLength(0);
});

const src = new URL('../../../pipeline/prototypes/', import.meta.url);
const staged = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);
const json = (url: URL) => JSON.parse(readFileSync(url, 'utf8'));

// Ramps that arrive on an approach pass over its face, not under it.
const arriving = new Set(ribbons.filter((r) => ONTO_STREET.includes(r.id)));

for (const name of ['downtown', 'north-band', 'south-band'] as const) {
  it.skipIf(name === 'downtown' && !existsSync(staged))('stands no abutment across a Connector lane or a track on ' + name, () => {
    const dir = new URL(name === 'downtown' ? 'downtown-ground/' : 'square-board/' + name + '/', src);
    const grid = new GroundGrid(json(new URL('ground.json', dir)), Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
    const city: TerrainCity = name === 'downtown' ? json(staged)
      : (name === 'north-band' ? northConnectorTransport : southConnectorTransport)(json(new URL('context.json', dir)));
    const terrain = new GroundSurface(grid, 'high'), zero = grid.manifest.vertical.sceneZeroNavd88M;
    const bare = (x: number, z: number) => terrain.sampleScene(x, z);
    const tracks = (city.terrainTransport?.rail ?? []).filter((r) => r.kind === 'ground');
    const blocked: string[] = [];
    let ends = 0;
    // The portals as surveyed, flags and all: unflagged they would close nothing.
    for (const portal of [...streetPortals(city), ...junctionPortals(city)]) {
      const [a, b] = portal.edge, length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Distance from the deck end's own line, which a skewed deck turns off the approach.
      const off = (p: number[]) => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[2] - a[1]) * (b[0] - a[0])) / length;
      const all = points(bridgeApproaches([portal], zero, bare, city.bounds).walls);
      const face = [];
      for (let i = 0; i + 2 < all.length; i += 3)
        if (all.slice(i, i + 3).every((p) => off(p) < 0.6)) face.push(all.slice(i, i + 3));
      if (!face.length) continue;
      ends++;
      for (const triangle of face)
        // A grid over the whole triangle, at most about 0.5 m apart along a face panel.
        for (let u = 0; u <= 8; u++)
          for (let v = 0; u + v <= 8; v++) {
            const [x, , z] = [0, 1, 2].map((k) => (triangle[0][k] * u + triangle[1][k] * v + triangle[2][k] * (8 - u - v)) / 8);
            const onTrack = tracks.some((r) => r.pts.slice(1).some((q, j) => segDist(x, z, r.pts[j], q) < 1.5));
            if (inConnectorLanes(x, z, 0, arriving) || onTrack) blocked.push(x.toFixed(1) + ',' + z.toFixed(1));
          }
    }
    // Every high surveyed end on this board gets its abutment.
    expect(ends).toBe({ downtown: 13, 'north-band': 3, 'south-band': 1 }[name]);
    expect([...new Set(blocked)]).toEqual([]);
  });
}
