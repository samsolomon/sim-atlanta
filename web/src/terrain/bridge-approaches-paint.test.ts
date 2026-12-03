import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { southConnectorTransport } from '../square-board/south-connector-decks';
import { segDist } from '../vignette/geom';
import { bridgeApproaches } from './bridge-approaches';
import { GroundGrid } from './grid';
import { PAINT_INSET_M, streetPortals } from './street-bridges';
import { GroundSurface } from './surface';

const dir = new URL('../../../pipeline/prototypes/square-board/south-band/', import.meta.url);
const json = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));

describe('street approach paint at the deck row', () => {
  const grid = new GroundGrid(json('ground.json'), Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const city = southConnectorTransport(json('context.json'));
  const terrain = new GroundSurface(grid, 'high');
  const portals = streetPortals(city);
  const { geometry } = bridgeApproaches(portals, grid.manifest.vertical.sceneZeroNavd88M, (x, z) => terrain.sampleScene(x, z), city.bounds, city.roads);
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  const { minX, maxX, minZ, maxZ } = city.bounds;

  it('samples the ground map back from the row, never on it, and straight down elsewhere', () => {
    expect(portals.length).toBeGreaterThan(0);
    let onRow = 0, away = 0;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), z = position.getZ(i);
      const px = minX + uv.getX(i) * (maxX - minX), pz = maxZ - uv.getY(i) * (maxZ - minZ);
      const shift = Math.hypot(px - x, pz - z);
      const row = portals.find(({ edge: [a, b] }) => segDist(x, z, [a[0], a[1]], [b[0], b[1]]) < 0.02);
      if (row) {
        expect(shift).toBeCloseTo(PAINT_INSET_M, 1);
        expect(px - x).toBeCloseTo(row.direction[0] * PAINT_INSET_M, 1);
        expect(pz - z).toBeCloseTo(row.direction[1] * PAINT_INSET_M, 1);
        onRow++;
      } else {
        expect(shift).toBeLessThan(0.05);
        away++;
      }
    }
    expect(onRow).toBeGreaterThan(0);
    expect(away).toBeGreaterThan(onRow);
  });
});
