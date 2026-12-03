import { describe, expect, it } from 'vitest';
import survey from '../../../pipeline/prototypes/connector-footprint/street-bridges.json';
import { segDist } from '../vignette/geom';
import { bridgeApproaches } from './bridge-approaches';
import { PAINT_INSET_M, streetPortals } from './street-bridges';
import type { TerrainCity } from './transport-data';

describe('street approach paint at the deck row', () => {
  it('is set back over one Low ground texel (about 1.38 m)', () => {
    expect(PAINT_INSET_M).toBeGreaterThan(1.38);
  });

  // Every surveyed deck on its own flat board, level with its first row.
  for (const deck of survey) {
    it(`${deck.name}: samples 1.5 m back along the approach on the row, straight down elsewhere`, () => {
      const xs = deck.rows.flatMap((r) => [r[0], r[3]]), zs = deck.rows.flatMap((r) => [r[1], r[4]]);
      const bounds = { minX: Math.min(...xs) - 150, maxX: Math.max(...xs) + 150, minZ: Math.min(...zs) - 150, maxZ: Math.max(...zs) + 150 };
      const city = {
        bounds,
        terrainTransport: { roads: deck.roads.map((pts) => ({ kind: 'bridge', cls: 'secondary', pts })), rail: [] },
      } as unknown as TerrainCity;
      const portals = streetPortals(city);
      expect(portals).toHaveLength(2);
      const { geometry } = bridgeApproaches(portals, deck.rows[0][2], () => 0, bounds);
      const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
      const onRow = [0, 0];
      let away = 0;
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), z = position.getZ(i);
        const px = bounds.minX + uv.getX(i) * (bounds.maxX - bounds.minX), pz = bounds.maxZ - uv.getY(i) * (bounds.maxZ - bounds.minZ);
        const end = portals.findIndex(({ edge: [a, b] }) => segDist(x, z, [a[0], a[1]], [b[0], b[1]]) < 0.02);
        if (end >= 0) {
          expect(px - x).toBeCloseTo(portals[end].direction[0] * 1.5, 1);
          expect(pz - z).toBeCloseTo(portals[end].direction[1] * 1.5, 1);
          onRow[end]++;
        } else {
          expect(Math.hypot(px - x, pz - z)).toBeLessThan(0.05);
          away++;
        }
      }
      expect(onRow[0]).toBeGreaterThan(0);
      expect(onRow[1]).toBeGreaterThan(0);
      expect(away).toBeGreaterThan(0);
    });
  }
});
