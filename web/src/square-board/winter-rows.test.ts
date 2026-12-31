/**
 * The bare-tree rules (docs/trees-winter.md) on every tree City can draw: all 25 boards are built as
 * City builds them, on both tiers, and every broadleaf is measured on every day of fall and spring.
 */
import { stubGroundContext } from '../terrain/ground-canvas.node';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { loadEast } from '../city/king-memorial-board';
import { neighborhoodTrees, type NeighborhoodCanopy } from '../city/neighborhood-trees';
import { loadNorth } from '../city/sweet-auburn-board';
import { treeKind } from '../landscape/season';
import { capitolTunnelGround } from '../terrain/capitol-tunnel';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { staged } from '../terrain/step-budget';
import { largestStep } from '../testing/tree-sizes';
import { World } from '../vignette/world';
import { addSection, bounds, eastRows, joins, midtownRows, southRows, type Area, type Board, type Section } from './sections';

const data = new URL('../../public/data/', import.meta.url);
const bytes = (path: string) => Uint8Array.from(readFileSync(new URL(path, data))).buffer;
const json = (path: string) => JSON.parse(readFileSync(new URL(path, data), 'utf8'));
const ready = staged(['north-band', 'south-band', ...midtownRows, ...southRows, ...eastRows]);

it.skipIf(!ready).each(['high', 'low'] as const)('no tree on any board changes by more than 15%% in a day, and every large tree is drawn, on %s', async quality => {
  const ctx = stubGroundContext();
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  vi.stubGlobal('fetch', async (url: string) => {
    try { return new Response(bytes(url.split('/data/')[1])); } catch { return new Response(null, { status: 404 }); }
  });
  vi.stubGlobal('location', { search: '?slice=0' });
  // Each board's World, as it first dresses its trees.
  const worlds = new Set<World>(), steps = World.prototype.seasonSteps;
  const spy = vi.spyOn(World.prototype, 'seasonSteps').mockImplementation(function (this: World, day: number) { worlds.add(this); return steps.call(this, day); });
  const mounted = new Map<Board, Area>(), signal = new AbortController().signal, options = { southRows: true, eastRows: true };
  try {
    const manifest = json('scene/downtown/ground.json');
    const west = new GroundGrid(manifest, capitolTunnelGround(manifest, bytes('scene/downtown/ground.i16')));
    // Without its buildings downtown keeps every mapped crown: a few more than City draws.
    mounted.set('downtown', createDowntownTerrain(west, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, json('scene/downtown/trees.json').trees, { quality, join: joins('downtown') }));
    const king = await loadEast('/data', west, quality, -48, signal);
    mounted.set('king', king as unknown as Area);
    mounted.set('auburn', await loadNorth('/data', west, king.grid, quality, -48, signal) as unknown as Area);
    const rows: Section[] = ['north', 'south', ...midtownRows, ...southRows, ...eastRows];
    for (const id of rows) await addSection(id, mounted, quality, signal, options);
    expect(mounted.size).toBe(25);
    expect([...mounted.keys()].filter(id => !mounted.get(id))).toEqual([]);

    const boards = [...worlds].filter(w => w.trees.length);
    expect(boards.length).toBe(25);
    const worst = boards.map(largestStep).sort((a, b) => b.change - a.change);
    console.log(quality, worst.reduce((n, w) => n + w.trees, 0), 'broadleaves on', boards.length, 'boards; largest one-day change', worst[0]);
    expect(worst[0].change, JSON.stringify(worst[0])).toBeLessThanOrEqual(0.15);

    // A large tree's place never goes to a crown that is cleared, or that keeps its shape.
    let large = 0;
    for (const id of ['north-band', 'north-corner', 'south-band', 'south-corner', ...midtownRows, ...southRows, ...eastRows]) {
      const context = json(`scene/square-board/${id}/context.json`) as NeighborhoodCanopy & { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }, b = context.bounds;
      const world = boards.find(w => w.data.bounds.minX === b.minX && w.data.bounds.minZ === b.minZ && w.data.bounds.maxZ === b.maxZ && w.data.bounds.maxX === b.maxX)!;
      const at = new Map(world.trees.map(t => [`${t.x},${t.z}`, t]));
      const lost = neighborhoodTrees(context, quality).filter(([x, z]) => world.largeWhenBare!(x, z) && !at.get(`${x},${z}`)?.form?.endsWith('large'));
      expect(lost, id).toEqual([]);
      large += world.trees.filter(t => t.form?.endsWith('large') && treeKind(t.c) === 'deciduous').length;
    }
    console.log(quality, large, 'large trees');
    expect(large).toBeGreaterThan(500);
  } finally {
    spy.mockRestore();
    for (const area of mounted.values()) area.dispose();
    vi.unstubAllGlobals();
  }
}, 240_000);
