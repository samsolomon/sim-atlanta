/**
 * Bake downtown's streets (city/downtown-bake.ts) into web/public/data, for both tiers. Run by
 * `pnpm data:bake` (after the rest of `pnpm data`: it builds downtown from the staged data).
 */
import { writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { it } from 'vitest';
import { bakeDowntown } from '../src/city/downtown-bake.node';
import { dataRoot } from '../src/terrain/ground-bake.node';

it('bakes downtown streets', async () => {
  for (const quality of ['low', 'high'] as const) {
    const { bake, file, path } = await bakeDowntown(quality);
    writeFileSync(new URL(path, dataRoot), file);
    console.log(`downtown streets bake ${quality}: ${(file.length / 1024).toFixed(0)} KiB gzipped as shipped (${(gunzipSync(file).length / 1024).toFixed(0)} KiB raw), ` +
      bake.transport.meshes.map(m => `${m.name} ${m.pos.length / 9} triangles`).join(', '));
  }
});
