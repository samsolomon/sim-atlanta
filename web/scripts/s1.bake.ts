import { writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { dataRoot } from '../src/terrain/ground-bake.node';
import { freeS1Peak } from '../src/city/tiles/s1-bake.node';
import { manifest, maxTriangles, s1Hash } from './tiles/s1-proof';

it('prices the free Low S1 build for the strip candidate', async () => {
  const hash = s1Hash(dataRoot);
  const peak = await freeS1Peak();
  expect(peak.triangles).toBe(maxTriangles);
  expect(peak.bytes).toBeLessThanOrEqual(20*2**20);
  expect(peak.draws).toBeLessThanOrEqual(52);
  expect(s1Hash(dataRoot)).toBe(hash);
  writeFileSync(new URL(manifest,dataRoot),JSON.stringify({hash,...peak}));
});
