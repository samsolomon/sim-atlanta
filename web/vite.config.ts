/// <reference types="vitest/config" />
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import { groundBakeCodePlugin, transportBakeCode } from './ground-bake-code';
import { checkStripOff } from './strip-bundle';
import { lightCarGeometry, OUTLINES, type LightBody } from './src/city/parked-forms';
import { encodeRoofBody } from './src/city/roof-body';
import { buildFlags } from './build-flags';

// In dev, /api/* goes to the Cloudflare Worker running under wrangler dev.
export default defineConfig(({ command }) => {
  const input: Record<string, string> = { main: 'index.html', vignette: 'vignette.html', models: 'models.html', about: 'about.html' };
  if (existsSync(new URL('./public/data/scene/square-board/north-band/ground.json', import.meta.url))) {
    input.squareBoard = 'square-board.html';
  }
  if (existsSync(new URL('./public/art/layers.json', import.meta.url))) {
    input.artmap = 'artmap.html';
  } else if (command === 'build') {
    console.warn('Building without /artmap.html. Deploying this build removes any previously hosted art map. To include it, copy the Studio bake to web/public/art/ before building.');
  }
  return {
    // Generate from the same kit as the Lab. Dev builds live so edits still hot reload.
    define: { ...buildFlags, __ROOF_BODIES__: command === 'build'
      ? JSON.stringify(Object.fromEntries((Object.keys(OUTLINES) as LightBody[]).map(id =>
          [id, encodeRoofBody(lightCarGeometry(id))])))
      : 'undefined' },
    publicDir: process.env.CITY_PERF_PUBLIC ?? 'public',
    // Rust still bakes the legacy meshes locally. City and East Portal only consume the
    // profile manifest; don't copy unused binary meshes into the deployed static assets.
    plugins: [process.env.CHECK_STRIP_OFF === '1' && checkStripOff(buildFlags.__ATLANTIC_DECK__), groundBakeCodePlugin(), (() => {
      // The resolved output directory: test:perf builds into its own --outDir, not web/dist.
      let outDir = resolve('dist');
      return {
        name: 'omit-retired-scene-meshes',
        apply: 'build' as const,
        configResolved(config: { root: string; build: { outDir: string } }) { outDir = resolve(config.root, config.build.outDir); },
        closeBundle() {
          for (const file of ['buildings.bin', 'roads.bin', 'track.bin']) {
            rmSync(resolve(outDir, 'data/scene/downtown', file), { force: true });
          }
          // Baked downtown streets (src/city/downtown-bake.ts) ship: say so when one is missing or
          // made by other code, since the phone then builds the streets itself (a slow start-up).
          for (const tier of ['low', 'high']) {
            const file = resolve(outDir, `data/scene/downtown/transport-bake-${tier}.bin.gz`);
            if (!existsSync(file)) { console.warn(`No baked downtown streets for ${tier}: run pnpm data:bake before a release build.`); continue; }
            const raw = gunzipSync(readFileSync(file)), length = raw.readUInt32LE(8);
            const code = (JSON.parse(raw.subarray(12, 12 + length).toString('utf8')) as { code?: string }).code;
            if (code !== transportBakeCode()) console.warn(`Baked downtown streets (${tier}) are stale for this code: run pnpm data:bake before a release build, or the page builds them itself.`);
          }
          // Baked ground is parked (terrain/ground-bake.ts bakeOn): pnpm data:bake still stages
          // the files for tests and ?bake=1 in dev, but visitors no longer download them.
          const rows = resolve(outDir, 'data/scene/square-board');
          const isDir = (p: string) => existsSync(p) && statSync(p).isDirectory();
          if (isDir(rows)) for (const row of readdirSync(rows)) {
            if (!isDir(resolve(rows, row))) continue; // a stray file (.DS_Store)
            for (const file of readdirSync(resolve(rows, row))) {
              if (/^ground-bake-.*\.bin(\.gz)?$/.test(file)) rmSync(resolve(rows, row, file), { force: true });
            }
          }
        },
      };
    })()],
    server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
    // Several agents run the suite at once on the shared Studio (load averages of 40+). Vitest's
    // default of one thread per core then starves its own worker RPC ("Timeout calling
    // onTaskUpdate") even though every test passes. Forked workers, capped, finish cleanly;
    // VITEST_MAX_WORKERS changes the cap.
    test: {
      pool: 'forks', maxWorkers: Number(process.env.VITEST_MAX_WORKERS) || 4,
      setupFiles: ['./test-setup.ts'],
      // CI runs these exact files in a separate Vitest invocation with its own fork pool.
      ...(process.env.VITEST_SEPARATE_FILES ? {
        exclude: [...configDefaults.exclude, ...process.env.VITEST_SEPARATE_FILES.split(' ')],
      } : {}),
      // Slower machines (CI) raise the per-test limit; unset, Vitest's 5 s stands.
      ...(process.env.VITEST_TEST_TIMEOUT ? { testTimeout: Number(process.env.VITEST_TEST_TIMEOUT) } : {}),
    },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1200,
      rollupOptions: { input },
    },
  };
});
