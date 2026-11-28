import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import type { TerrainCity } from '../terrain/transport-data';
import { createSurfaceTransport } from '../terrain/transport';
import { withoutTram } from './streetcar';
import { RECESS_M, coveredPlans, mouthHeight, withCoveredRail } from './covered-span';

// What City hands CityFreight: the downtown transport built with the covered runs added, as
// city.ts does (withCoveredRail).
const dir = new URL('../../public/data/scene/downtown/', import.meta.url);
const staged = existsSync(new URL('vignette.json', dir)) && existsSync(new URL('ground.i16', dir));
afterEach(() => vi.unstubAllGlobals());

it.skipIf(!staged)('runs the illustrative freight into every covered CSX portal, and not on under the lid', () => {
  const ctx: object = new Proxy({}, { get: () => () => ctx });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8')),
    Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const city = JSON.parse(readFileSync(new URL('vignette.json', dir), 'utf8')) as TerrainCity;
  const area = createDowntownTerrain(grid, { ...city, buildings: [], roads: [], rail: [] }, [], { quality: 'low', bottomY: -48 });
  const surface = withoutTram({ ...city, buildings: [], roads: [] });
  const plans = coveredPlans(mouthHeight(grid, area.groundAt), surface.terrainTransport!.rail);
  // Joined the way CityFreight joins runs (visibleSections): ends meeting on the chainage.
  const sections = (treads: { s: number }[][]) => {
    const runs = treads.filter(t => t.length > 1)
      .map(t => [Math.min(t[0].s, t[t.length - 1].s), Math.max(t[0].s, t[t.length - 1].s)]).sort((p, q) => p[0] - q[0]);
    const out: number[][] = [];
    for (const r of runs) {
      const last = out[out.length - 1];
      if (last && r[0] - last[1] < 0.05) last[1] = Math.max(last[1], r[1]); else out.push([...r]);
    }
    return out;
  };
  // The four covered gaps on the CSX chainage (fixture spans between the drawn runs). The train
  // runs on 8 m into each portal's recess, then is clipped: no treads under the lid itself.
  const gaps = [[1615.15, 1880.04], [1452.21, 1553.85], [961.72, 1188.38], [684.43, 855.49]];
  const into = (treads: { s: number }[][]) => gaps.map(([a, b]) => {
    const sec = sections(treads);
    return sec.some(([lo, hi]) => lo <= a - 5 && hi >= a + RECESS_M - 1) && sec.some(([lo, hi]) => hi >= b + 5 && lo <= b - RECESS_M + 1);
  });
  const under = (treads: { s: number }[][]) => gaps.map(([a, b]) =>
    sections(treads).some(([lo, hi]) => lo < (a + b) / 2 && hi > (a + b) / 2));
  const withCovered = createSurfaceTransport(withCoveredRail(surface, plans), grid, area.groundAt);
  expect(into(withCovered.freightTreads)).toEqual([true, true, true, true]);
  expect(under(withCovered.freightTreads)).toEqual([false, false, false, false]);
  // Without the covered runs the train stops dead at each mouth.
  const without = createSurfaceTransport(surface, grid, area.groundAt);
  expect(into(without.freightTreads)).toEqual([false, false, false, false]);
  withCovered.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
  without.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
}, 120_000);
