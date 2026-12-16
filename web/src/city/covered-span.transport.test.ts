import { existsSync, readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import type { TerrainCity } from '../terrain/transport-data';
import { createSurfaceTransport } from '../terrain/transport';
import { withoutTram } from './streetcar';
import { coveredPlans, fitRecesses, mouthHeight, withCoveredRail } from './covered-span';
import { visibleSections } from './freight';
import type { FreightTreadPoint } from '../terrain/transport';
import { lostDeck } from '../terrain/lost-deck';
import { slab } from '../terrain/slab';

// Match the historical comparison in City (?slab=off&deck=on).
slab.on = false;
lostDeck.on = true;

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
  // Fitted to the staged buildings as City fits them: the Gulch garage cuts both its recesses to 1 m,
  // and The CTR's two ends differ (3 m and 8 m).
  fitRecesses(plans, city.buildings);
  const covered = withCoveredRail(surface, plans).terrainTransport!.rail.filter(r => r.drawEnds !== undefined);
  const csx = covered.filter(r => r.freightS);
  // Joined exactly as CityFreight joins them (chainage within 3 cm and position within 0.3 m), the
  // train runs from outside each mouth into its own recess (to the last 2 m station in it), and
  // never through the middle of the span.
  const into = (treads: FreightTreadPoint[][]) => csx.map(r => {
    const [a, b] = r.freightS!, [d0, d1] = r.drawEnds as readonly [number, number], dir = Math.sign(b - a);
    const sec = visibleSections(treads).map(t => [t[0].s, t[t.length - 1].s]);
    const reaches = (from: number, inward: number, depth: number) => sec.some(([lo, hi]) =>
      inward > 0 ? lo <= from - 5 && hi >= from + Math.max(0, depth - 2.5) : hi >= from + 5 && lo <= from - Math.max(0, depth - 2.5));
    return reaches(a, dir, d0) && reaches(b, -dir, d1);
  });
  const under = (treads: FreightTreadPoint[][]) => csx.map(r => {
    const mid = (r.freightS![0] + r.freightS![1]) / 2;
    return visibleSections(treads).some(t => t[0].s < mid && t[t.length - 1].s > mid);
  });
  expect(csx).toHaveLength(4);
  expect(csx.some(r => (r.drawEnds as readonly number[])[0] !== (r.drawEnds as readonly number[])[1])).toBe(true);
  const withCovered = createSurfaceTransport(withCoveredRail(surface, plans), grid, area.groundAt);
  expect(into(withCovered.freightTreads)).toEqual([true, true, true, true]);
  expect(under(withCovered.freightTreads)).toEqual([false, false, false, false]);
  // The hidden-vehicles ghosts (freight.ts) take every gap between drawn sections for a cover and
  // place its cars along the covered run there: each gap lies on one run's freight distances, within
  // 3 m of its mouths (City, with its lost-deck ground, stops up to 2 m short of some).
  const sections = visibleSections(withCovered.freightTreads);
  const gaps = sections.slice(1).map((b, i) => [sections[i][sections[i].length - 1].s, b[0].s]);
  expect(gaps.filter(([lo, hi]) => !csx.some(r => lo >= Math.min(...r.freightS!) - 3 && hi <= Math.max(...r.freightS!) + 3))).toEqual([]);
  expect(gaps.length).toBeGreaterThan(0);
  // No track is drawn under a lid: freight mesh triangles stay off each covered run's middle.
  const mesh = withCovered.group.getObjectByName('Freight track') as unknown as { geometry: { getAttribute(n: string): { count: number; getX(i: number): number; getZ(i: number): number } } };
  const pos = mesh.geometry.getAttribute('position');
  const middles = covered.flatMap(r => {
    // Points every 4 m along the run, keeping those more than drawEnds + 3 m from both ends.
    const pts: { x: number; z: number; s: number }[] = [];
    let at = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], l = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < l; t += 4) pts.push({ x: ax + (bx - ax) * t / l, z: az + (bz - az) * t / l, s: at + t });
      at += l;
    }
    const keep = Math.max(...[r.drawEnds ?? 0].flat()) + 2;
    return pts.filter(p => p.s > keep && p.s < at - keep);
  });
  let buried = 0;
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    if (middles.some(p => Math.hypot(p.x - cx, p.z - cz) < 1.5)) buried++;
  }
  expect(middles.length).toBeGreaterThan(100);
  expect(buried).toBe(0);
  // Every recess shows track, the Gulch garage's 1 m ones too: freight triangles inside each
  // portal's first metre beyond the mouth.
  for (const r of covered.filter(c => c.freightS)) for (const [end, next] of [[r.pts[0], r.pts[1]], [r.pts[r.pts.length - 1], r.pts[r.pts.length - 2]]]) {
    const l = Math.hypot(next[0] - end[0], next[1] - end[1]), ux = (next[0] - end[0]) / l, uz = (next[1] - end[1]) / l;
    let hit = false;
    for (let i = 0; i < pos.count && !hit; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const along = (cx - end[0]) * ux + (cz - end[1]) * uz, across = Math.abs(-(cx - end[0]) * uz + (cz - end[1]) * ux);
      if (along > 0.1 && along < 1 && across < 2.5) hit = true;
    }
    expect(hit, `track into the recess at ${end}`).toBe(true);
  }
  // Without the covered runs the train stops dead at each mouth.
  const without = createSurfaceTransport(surface, grid, area.groundAt);
  // Where a recess is deep enough to show it, the train stops dead at the mouth without them (the
  // Gulch garage's 1 m recesses show nothing either way).
  const deep = csx.map(r => Math.min(...(r.drawEnds as readonly number[])) >= 3);
  expect(deep.filter(Boolean).length).toBeGreaterThanOrEqual(2);
  expect(into(without.freightTreads).filter((_, i) => deep[i])).toEqual(deep.filter(Boolean).map(() => false));
  withCovered.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
  without.group.traverse(o => (o as { geometry?: { dispose(): void } }).geometry?.dispose());
}, 120_000);
