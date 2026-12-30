/**
 * Node side of baked ground (terrain/ground-bake.ts): mounts Midtown rows as a page does, with
 * fetch served from web/public/data, for the bake script (`pnpm data:bake`) and the parity tests.
 * Not imported by the site.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import groundBakeCode from './bake-code';
import { brookwoodGrid } from '../city/brookwood';
import { addSection, bounds, joins, midtownRows, type Area, type Board, type MidtownRow } from '../square-board/sections';
import { GroundGrid } from './grid';
import { createDowntownTerrain } from './model';
import type { TerrainQuality } from './surface';
import { BakeRecorder, encodeBake, type BakedGround } from './ground-bake';

declare const __ATLANTIC_DECK__: boolean;

export const dataRoot = process.env.CITY_PERF_PUBLIC
  ? pathToFileURL(process.env.CITY_PERF_PUBLIC + '/data/')
  : new URL('../../public/data/', import.meta.url);
const bytes = (u: URL) => Uint8Array.from(readFileSync(u)).buffer;

/**
 * Stub what a Node mount needs from a page: a canvas (ground maps paint into a no-op context),
 * fetch over web/public/data with `files` (path under /data/ → bytes) served first and no bake
 * read from disk, and an unsliced build. Returns the restore function.
 */
export function stubPage(files: Map<string, Uint8Array> = new Map()) {
  const g = globalThis as unknown as Record<string, unknown>;
  const saved = { document: g.document, fetch: g.fetch, location: g.location };
  const ctx: object = new Proxy(function () {}, {
    get: (_, key) => key === 'globalAlpha' ? 1 : ctx,
    apply: () => ctx,
  });
  g.document = { createElement: () => ({ getContext: () => ctx }) };
  // Handing in bake files opts the page in (?bake=1): baked ground is off by default.
  g.location = { search: files.size ? '?slice=0&bake=1' : '?slice=0' };
  g.fetch = async (url: string) => {
    const path = url.includes('/data/') ? url.split('/data/')[1] : url.replace(/^\//, '');
    const own = files.get(path);
    if (own) return new Response(own.slice().buffer);
    // Only bakes handed in are served: one on disk may be stale or absent.
    if (path.includes('/ground-bake-') || path.includes('/transport-bake-')) return new Response(null, { status: 404 });
    try { return new Response(bytes(new URL(path, dataRoot))); } catch { return new Response(null, { status: 404 }); }
  };
  return () => { Object.assign(g, saved); };
}

/**
 * Mount downtown, the north patches and the Midtown rows up to `row`, as City does, and return
 * them (dispose each when done). `record` records the named rows' ground.
 */
export async function mountRows(quality: TerrainQuality, row: MidtownRow, record?: Map<Board, BakeRecorder>) {
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('scene/downtown/ground.json', dataRoot), 'utf8')), bytes(new URL('scene/downtown/ground.i16', dataRoot)));
  const downtown = createDowntownTerrain(grid, { bounds: bounds.downtown, roads: [], rail: [], buildings: [] }, [], { quality, join: joins('downtown') });
  const mounted = new Map<Board, Area>([['downtown', downtown]]);
  const signal = new AbortController().signal;
  try {
    for (const id of ['north', ...midtownRows.slice(0, midtownRows.indexOf(row) + 1)] as const)
      // As City does, with the Brookwood grid module loaded.
      await addSection(id, mounted, quality, signal, { record: board => record?.get(board), brookwood: async (m, b) => brookwoodGrid(m, b) });
  } catch (error) { for (const a of mounted.values()) a.dispose(); throw error; }
  return mounted;
}

/** Bake one row's ground: mount it recording, and encode the surface its mount leaves. */
export async function bakeRow(quality: TerrainQuality, row: MidtownRow, tapes: 'smaller' | 'always' = 'smaller'): Promise<{ baked: BakedGround; file: Uint8Array }> {
  const recorder = new BakeRecorder();
  const mounted = await mountRows(quality, row, new Map([[row, recorder]]));
  try {
    // A new, internally consistent grid can pass the checksum yet miss the
    // surveyed deck. The Brookwood South bake mounts both halves in City order.
    if (__ATLANTIC_DECK__ && row === 'brookwood-south') {
      for (const id of ['midtown-upper', 'brookwood-south'] as const) {
        const board = mounted.get(id)?.board;
        if (!board?.getObjectByName('Atlantic parking surface') || !board.getObjectByName('Atlantic parking frame'))
          throw Error(`Missing Atlantic Station deck in ${id} (${quality}). Check the staged ground.json SHA-256 and building IDs against atlantic-deck.ts before baking.`);
      }
    }
    const manifest = JSON.parse(readFileSync(new URL(`scene/square-board/${row}/ground.json`, dataRoot), 'utf8'));
    const baked = recorder.bake({ id: row, quality, gridSha256: manifest.sha256, code: groundBakeCode }, tapes);
    return { baked, file: gzipSync(encodeBake(baked), { level: 9 }) };
  } finally { for (const a of mounted.values()) a.dispose(); }
}
