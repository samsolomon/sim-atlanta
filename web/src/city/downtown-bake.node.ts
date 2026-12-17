/**
 * Node side of baked downtown streets (city/downtown-bake.ts): runs City's own downtown build
 * (createCity, every stage up to the streets) with a stubbed page, for `pnpm data:bake` and the
 * parity tests. Not imported by the site.
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dataRoot, stubPage } from '../terrain/ground-bake.node';
import type { createDowntownTerrain } from '../terrain/model';
import type { Traveller } from './walkways';
import type { SurfaceTransport } from '../terrain/transport';
import type { TransportRun } from '../terrain/transport-data';
import { encodeDowntownBake, transportBakeFile, type DowntownBake } from './downtown-bake';

type Quality = 'low' | 'high';
export interface BuiltDowntown { terrain: ReturnType<typeof createDowntownTerrain>; transport: SurfaceTransport; roads: readonly TransportRun[]; travellers: Traveller[] }
const STOP = 'downtown-bake: built';

/**
 * Build downtown as City does, in Node, and hand its ground and streets to `use` (before they are
 * disposed). `record` bakes the streets; `files` (path under /data/ → bytes) are served first, so a
 * bake handed in is fetched and replayed. Returns what `use` returned.
 */
export async function buildDowntown<T>(quality: Quality, use: (built: BuiltDowntown) => T,
  o: { record?: (bake: DowntownBake) => void; files?: Map<string, Uint8Array> } = {}): Promise<T> {
  const restore = stubPage(o.files);
  const g = globalThis as Record<string, unknown>;
  const saved = Object.fromEntries(['location', 'document', 'window', 'Path2D', 'OffscreenCanvas', 'Image', 'matchMedia', 'localStorage', 'requestAnimationFrame'].map(k => [k, g[k]]));
  // Anything a canvas painter or a DOM read asks for: a callable, constructible no-op (textures are
  // painted blank; nothing the streets draw reads them back).
  const any: object = new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any, apply: () => any, construct: () => any });
  // The site's default build: no URL flags.
  g.location = { search: '', href: 'http://bake/', pathname: '/' };
  Object.assign(g, { Path2D: any, OffscreenCanvas: any, Image: any, document: any, window: globalThis,
    matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    requestAnimationFrame: (f: (t: number) => void) => setTimeout(() => f(performance.now()), 16) });
  let out: { value: T } | null = null;
  try {
    const rf = JSON.parse(readFileSync(new URL('ga/routes.json', dataRoot), 'utf8'));
    const { createCity } = await import('./city');
    try {
      await createCity({ appendChild() {}, style: {} } as unknown as HTMLElement, rf, quality, {
        trains: () => [], clockMs: () => Date.parse('2026-11-20T19:00:00Z'), recordDowntownBake: o.record,
        boardHook: built => { out = { value: use(built) }; throw Error(STOP); },
      });
    } catch (error) { if ((error as Error).message !== STOP) throw error; }
  } finally {
    restore();
    Object.assign(g, saved);
  }
  if (!out) throw Error('downtown-bake: City never reached its streets');
  return (out as { value: T }).value;
}

/** Bake one tier: the bake and its file (gzipped, as shipped at transportBakeFile). */
export async function bakeDowntown(quality: Quality): Promise<{ bake: DowntownBake; file: Uint8Array; path: string }> {
  let bake: DowntownBake | null = null;
  await buildDowntown(quality, () => null, { record: b => { bake = b; } });
  if (!bake) throw Error('downtown-bake: nothing recorded');
  return { bake, file: gzipSync(encodeDowntownBake(bake), { level: 9 }), path: transportBakeFile(quality) };
}
