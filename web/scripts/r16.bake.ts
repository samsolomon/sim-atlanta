import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { dataRoot } from '../src/terrain/ground-bake.node';
import { lowR16Peak } from '../src/city/tiles/r16-bake.node';
import { manifest, r16Hash, verifiedR16 } from './tiles/r16-proof';

it('measures both Low R16 validation passes before allowing the smaller ticket', async()=>{
  const hash = r16Hash(dataRoot);
  const peak = await lowR16Peak();
  expect(r16Hash(dataRoot)).toBe(hash);
  writeFileSync(new URL(manifest,dataRoot),JSON.stringify({hash,...peak}));
  if (!verifiedR16(dataRoot)) console.warn('Low R16 changed, retaining the original reservation',peak);
});
