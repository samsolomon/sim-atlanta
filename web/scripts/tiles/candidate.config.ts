import { defineConfig } from 'vite';
import base from '../../vite.config';
import { stripTiming } from './timing';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

// Embed the pin and its verified mask for pre-City Map carries. The scene
// reads both indices again through the bounded v1 reader.

export default defineConfig(env => {
  const config = base(env);
  const root = process.env.CITY_STRIP_ROOT!;
  const pin = JSON.parse(readFileSync(join(root,'pin.json'),'utf8'));
  if (!/^[a-f0-9]{64}$/.test(pin.strip.hash)) throw Error('Invalid strip pin');
  const index = readFileSync(join(root,'strip/v1',pin.strip.hash+'.json'));
  if (createHash('sha256').update(index).digest('hex') !== pin.strip.hash) throw Error('Wrong camera index');
  const { mask } = JSON.parse(index.toString());
  const rollup = config.build!.rollupOptions!;
  return {
    ...config,
    define: { ...config.define, __CITY_STRIP__: true, __CITY_STRIP_PIN__: JSON.stringify(pin), __CITY_STRIP_MASK__: JSON.stringify(mask), __CITY_STRIP_TEST__: env.mode === 'camera-test' },
    plugins: [...config.plugins!, stripTiming()],
    // A separate runtime entry splits City's normal startup chunks. Only the
    // standalone smoke harness needs those exports.
    build: env.mode === 'production' ? config.build : { ...config.build, rollupOptions: {
      ...rollup, preserveEntrySignatures: 'strict' as const,
      input: { ...rollup.input as Record<string,string>,
        ...(env.mode === 'runtime-test' ? { strip: 'src/city/tiles/runtime.ts' } : {}),
        ...(env.mode === 'camera-test' ? { probe: 'scripts/tiles/standby.mjs' } : {}) },
    }},
  };
});
