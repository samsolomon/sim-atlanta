import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { dataRoot } from '../src/terrain/ground-bake.node';
import { lowR16Peak } from '../src/city/tiles/r16-bake.node';
import { checkR16, manifest, r16Hash } from './tiles/r16-proof';

it('measures both Low R16 validation passes before allowing the smaller ticket', async()=>{
  const hash = r16Hash(dataRoot);
  const peak = await lowR16Peak();
  expect(r16Hash(dataRoot)).toBe(hash);
  writeFileSync(new URL(manifest,dataRoot),JSON.stringify({hash,...peak}));
  checkR16(dataRoot, process.env.PIPELINE_TESTS === 'strict');
});
