import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import type { TerrainCity } from '../terrain/transport-data';
import { createSurfaceTransport } from '../terrain/transport';
import { withoutTram } from './streetcar';
import { coveredPlans, mouthHeight, withCoveredRail } from './covered-span';

// What City hands CityFreight: the downtown transport built with the covered runs added, as
// city.ts does (withCoveredRail). Without them the CSX route has four gaps at the deck mouths.
const dir = new URL('../../public/data/scene/downtown/', import.meta.url);
const staged = existsSync(new URL('vignette.json', dir)) && existsSync(new URL('ground.i16', dir));
afterEach(() => vi.unstubAllGlobals());

it.skipIf(!staged)('gives the illustrative freight continuous treads through every covered CSX span', () => {
  const ctx: object = new Proxy({}, { get: () => () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const city = JSON.parse(readFileSync(new URL('vignette.json', dir), 'utf8')) as TerrainCity;
  const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'low', bottomY: -48 });
  const surface = withoutTram({ ...city, buildings: [], roads: [] });
  const plans = coveredPlans(mouthHeight(grid, area.groundAt), surface.terrainTransport!.rail);
  const coverage = (treads: { s: number }[][]) => {
    const spans = treads.filter(t => t.length > 1).map(t => [Math.min(t[0].s, t[t.length - 1].s), Math.max(t[0].s, t[t.length - 1].s)]);
    // The four covered gaps on the CSX chainage (fixture spans between the drawn runs).
    return [[1615.15, 1880.04], [1452.21, 1553.85], [961.72, 1188.38], [684.43, 855.49]]
      .map(([a, b]) => spans.some(([lo, hi]) => lo <= a + 1 && hi >= b - 1));
  };
  const withCovered = createSurfaceTransport(withCoveredRail(surface, plans), grid, area.groundAt);
  expect(coverage(withCovered.freightTreads)).toEqual([true, true, true, true]);
  const without = createSurfaceTransport(surface, grid, area.groundAt);
  expect(coverage(without.freightTreads)).toEqual([false, false, false, false]);
  withCovered.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
  without.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
}, 120_000);
