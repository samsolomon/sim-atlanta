import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { segDist } from '../vignette/geom';
import { northConnectorTransport } from '../square-board/connector-ground';
import { southConnectorTransport } from '../square-board/south-connector-decks';
import { inConnectorLanes } from './connector-paint';
import { GroundGrid } from './grid';
import { junctionPortals } from './junction-decks';
import { streetPortals } from './street-bridges';
import { GroundSurface } from './surface';
import type { TerrainCity } from './transport-data';
import { ABUTMENT_DROP_M, bridgeApproaches, type Portal } from './bridge-approaches';

const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
// A 12 m deck end at z = 0, 10 m above scene zero, approached toward +z. The ground starts
// `drop` metres under the deck and climbs to meet it 20 m back.
const build = (drop: number, abutment?: boolean) => {
  const portal: Portal = { edge: [[-6, 0, 10], [6, 0, 10]], direction: [0, 1], curbs: [0.2, 0.8], abutment };
  return bridgeApproaches([portal], 0, (_x, z) => 10 - drop * Math.max(0, 1 - Math.max(0, z) / 20), bounds);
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

const src = new URL('../../../pipeline/prototypes/', import.meta.url);
const staged = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);
const json = (url: URL) => JSON.parse(readFileSync(url, 'utf8'));

for (const name of ['downtown', 'north-band', 'south-band']) {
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
    for (const portal of [...streetPortals(city), ...junctionPortals(city)]) {
      // Each portal on its own, without the flag and with it: the difference is its abutment.
      const walls = (abutment: boolean) => points(bridgeApproaches([{ ...portal, abutment }], zero, bare, city.bounds).walls);
      const [a] = portal.edge, [dx, dz] = portal.direction;
      const face = walls(true).filter((p) => Math.abs((p[0] - a[0]) * dx + (p[2] - a[1]) * dz) < 0.5);
      if (face.length <= walls(false).filter((p) => Math.abs((p[0] - a[0]) * dx + (p[2] - a[1]) * dz) < 0.5).length) continue;
      ends++;
      for (let i = 0; i + 2 < face.length; i += 3)
        for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]]) {
          const [x, , z] = [0, 1, 2].map((k) => face[i][k] * u + face[i + 1][k] * v + face[i + 2][k] * w);
          const onTrack = tracks.some((r) => r.pts.slice(1).some((q, j) => segDist(x, z, r.pts[j], q) < 1.5));
          if (inConnectorLanes(x, z) || onTrack) blocked.push(x.toFixed(1) + ',' + z.toFixed(1));
        }
    }
    expect(ends).toBeGreaterThan(0);
    expect([...new Set(blocked)]).toEqual([]);
  });
}
