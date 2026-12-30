/**
 * `pnpm data:grade` (road kit 4): write each cut site's ground patch (ground-patch.ts) next to its
 * area's staged ground, for both tiers. The yields are the area's CUT_SITES, computed as the browser
 * computes them (bank-breaklines siteCutYields, with the area's transport for deck landings); the
 * surface is the staged grid at that tier. A block the browser builds differently (an opening or
 * join it has and this has not) fails its fingerprint there and is clipped instead.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { GroundGrid, type GroundManifest } from './grid';
import { GroundSurface } from './surface';
import { CUT_SITES, siteCutYields } from './bank-breaklines';
import { encodePatch, patchFile } from './ground-patch';
import type { TerrainCity } from './transport-data';
import { auburnTransport } from '../city/sweet-auburn-transport';

const data = process.env.CITY_PERF_PUBLIC
  ? pathToFileURL(process.env.CITY_PERF_PUBLIC + '/data/scene/')
  : new URL('../../public/data/scene/', import.meta.url);
export const patchDir = (area: string) => new URL(area === 'downtown' || area === 'sweet-auburn' ? `${area}/` : `square-board/${area}/`, data);

/** The area's city as its build sees it, for deck landings. */
export function patchCity(area: string): TerrainCity {
  const dir = patchDir(area);
  const ctx = JSON.parse(readFileSync(new URL(area === 'downtown' ? 'vignette.json' : 'context.json', dir), 'utf8')) as TerrainCity;
  return area === 'downtown' ? ctx : auburnTransport(ctx);
}

export function writePatches(areas: readonly string[] = Object.keys(CUT_SITES)) {
  const out: { area: string; quality: string; yields: number; blocks: number; bytes: number }[] = [];
  for (const area of areas) {
    const dir = patchDir(area);
    const m: GroundManifest = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
    const zero = m.vertical.sceneZeroNavd88M;
    const yields = siteCutYields(area, (x, z) => { const h = grid.sample(x, z); return h === null ? null : h - zero; }, m.bounds, m.stepM, patchCity(area));
    for (const quality of ['low', 'high'] as const) {
      const capture = new GroundSurface(grid, quality).capturePatch(yields);
      const file = gzipSync(encodePatch(capture, yields), { level: 9 });
      writeFileSync(new URL(patchFile(quality), dir), file);
      out.push({ area, quality, yields: yields.length, blocks: capture.size, bytes: file.length });
    }
  }
  return out;
}
