/**
 * The code fingerprint of baked ground (src/terrain/ground-bake.ts): a hash of every source on the
 * bake path, served as src/terrain/bake-code.ts to the site and to the bake runner alike. A bake
 * made by other code (a stale staged bake after an edit to tessellation, grading or normals) then
 * no longer matches, and the browser builds the ground itself.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { buildFlags } from './build-flags';

// The opening must keep its existing street bake and bundles byte for byte. Use the same
// flag-off text for both, including future edits outside the marked additions. Remove this
// temporary filter and the annotations when free movement becomes the default.
function cameraSource(path: string) {
  if (buildFlags.__CITY_FREE_CAMERA__ || !/\/src\/city\/(city|square-mosaic)\.ts$/.test(path)) return;
  return readFileSync(path, 'utf8')
    .replace(/^ *\/\/ #region free-camera\n[\s\S]*?^ *\/\/ #endregion free-camera\n/gm, '')
    .replace(/^.* \/\/ @free-camera\n/gm, '');
}

const repo = join(import.meta.dirname, '..');
/** Sources on the bake path: the whole terrain module (surface, tessellation, yields, normals,
 * the bake itself), the grading and landing it imports from the pipeline, the underpass floor
 * patches, and the Brookwood grid. Tests are left out. */
export const ROOTS = ['web/src/terrain', 'pipeline/prototypes/highway-four-ground', 'pipeline/prototypes/connector-footprint/underpass-floors.json',
  // The corridor's ways (connector-corridor.ts imports them): a ways-only change moves decks and carves.
  'pipeline/prototypes/connector-footprint/ways.json', 'web/src/city/brookwood.ts'];

function files(path: string): string[] {
  const full = join(repo, path);
  try {
    return readdirSync(full, { withFileTypes: true }).flatMap(e => files(join(path, e.name)));
  } catch {
    return /\.test\.ts$/.test(path) || !/\.(ts|json)$/.test(path) ? [] : [full];
  }
}

/** sha256 over the sources' repo paths and contents, in path order (first 16 hex digits). */
export function groundBakeCode(roots = ROOTS, base = repo) {
  const h = createHash('sha256');
  if (process.env.CITY_ATLANTIC_DECK !== '0') h.update('atlantic-deck-on');
  const list = roots.flatMap(r => files(relative(repo, join(base, r)))).sort();
  for (const f of list) { h.update(relative(base, f)); h.update('\0'); h.update(cameraSource(f) ?? readFileSync(f)); h.update('\0'); }
  return h.digest('hex').slice(0, 16);
}

/**
 * Baked downtown streets (city/downtown-bake.ts) come out of City's whole downtown build: the
 * landmarks feed its ground and roads. So every site source counts (tests left out), with the
 * pipeline inputs above. A release re-bakes (`pnpm data` runs data:bake); between, a stale bake only
 * means the streets build in the browser again.
 */
export const TRANSPORT_ROOTS = ['web/src', ...ROOTS.filter(r => !r.startsWith('web/src')),
  // applyRampDecks splits city.roads before baked walkways refer to it by index.
  'pipeline/prototypes/connector-footprint/ramp-decks.json'];
export const transportBakeCode = () => groundBakeCode(TRANSPORT_ROOTS);

/** Serves src/terrain/bake-code.ts and src/city/downtown-bake-code.ts as the current fingerprints. */
export function groundBakeCodePlugin(): Plugin {
  return {
    name: 'ground-bake-code',
    load: id => {
      const path = id.replace(/\\/g, '/');
      if (path.endsWith('/src/terrain/bake-code.ts')) return `export default ${JSON.stringify(groundBakeCode())};`;
      if (path.endsWith('/src/city/downtown-bake-code.ts')) return `export default ${JSON.stringify(transportBakeCode())};`;
      return cameraSource(path);
    },
    // The dev server loads each fingerprint once: a source edit must drop them, or a bake made before
    // the edit would still match and replay what the edit changed.
    configureServer(server) {
      server.watcher.on('change', file => {
        const f = file.replace(/\\/g, '/');
        if (/\.test\.ts$/.test(f) || !/\.(ts|json)$/.test(f)) return;
        for (const mod of server.moduleGraph.idToModuleMap.values()) {
          const id = mod.id?.replace(/\\/g, '/') ?? '';
          if (id.endsWith('/src/terrain/bake-code.ts') || id.endsWith('/src/city/downtown-bake-code.ts')) server.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}
