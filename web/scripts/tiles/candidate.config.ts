import { paintProof } from '../../src/city/tiles/lane-paint';
import { defineConfig } from 'vite';
import base from '../../vite.config';
import { lightShapes, parkedGeometry, parks } from '../../src/city/parked-cars';
import { encodeRoofBody } from '../../src/city/roof-body';
import { checkR16 } from './r16-proof';
import { verifiedBound } from './s1-proof';
import { stripTiming } from './timing';
import { requireWalls } from './walls';

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

// Embed the pin and its verified mask for pre-City Map carries. The scene
// reads both indices again through the bounded v2 reader.

export default defineConfig(env => {
  requireWalls(env.mode);
  const config = base(env);
  const r16 = checkR16(pathToFileURL(resolve(config.publicDir, 'data') + '/'),
    env.command === 'build' && env.mode === 'production');
  const root = process.env.CITY_STRIP_ROOT!;
  const source = JSON.parse(readFileSync(join(root,'pin.json'),'utf8'));
  const overlay = process.env.CITY_STRIP_ROAD === '1';
  const pin = overlay ? JSON.parse(readFileSync(join(root,'road-pin.json'),'utf8')) : source;
  if (overlay && (pin.baseStrip !== source.strip.hash || JSON.stringify(pin.look) !== JSON.stringify(source.look)))
    throw Error('Wrong strip road overlay');
  if (pin.schema !== 2 || !/^[a-f0-9]{64}$/.test(pin.strip.hash)) throw Error('Invalid strip pin');
  const index = readFileSync(join(root,'strip/v1',pin.strip.hash+'.json'));
  if (createHash('sha256').update(index).digest('hex') !== pin.strip.hash) throw Error('Wrong camera index');
  const { mask, schema, road, lowRoad } = JSON.parse(index.toString());
  if (schema !== pin.schema || index.length !== pin.strip.bytes) throw Error('Wrong strip contract');
  let paint = null;
  if (process.env.CITY_STRIP_LANE_PAINT === '1') {
    const spec = lowRoad ?? road;
    if (!overlay || env.mode!=='camera-test' || !spec || spec.ext!=='bin' || !/^[a-f0-9]{64}$/.test(spec.hash))
      throw Error('Lane paint needs a camera-test road packet');
    const raw = readFileSync(join(root,'strip/v1',spec.hash+'.bin'));
    if (raw.length!==spec.bytes || createHash('sha256').update(raw).digest('hex')!==spec.hash)
      throw Error('Wrong lane paint packet');
    paint = paintProof(spec,Uint8Array.from(raw).buffer);
  }
  // Strip lots draw the packed bodies as instances, which need the normals that visitor builds leave out.
  const light = new Set(lightShapes());
  const bodies = env.command === 'build' ? JSON.stringify(Object.fromEntries(parks.map(id => [id, encodeRoofBody(parkedGeometry(id), light.has(id))]))) : 'undefined';
  const rollup = config.build!.rollupOptions!;
  return {
    ...config,
    define: { ...config.define, __ROOF_BODIES__: bodies, __LOW_PAINT_PROOF__: JSON.stringify(paint), __R16_VERIFIED__: r16,
      __S1_BOUND__: verifiedBound(new URL('../../public/data/', import.meta.url)), __CITY_STRIP__: true, __CITY_STRIP_PIN__: JSON.stringify(pin), __CITY_STRIP_MASK__: JSON.stringify(mask), __CITY_STRIP_TEST__: env.mode === 'camera-test' },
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
