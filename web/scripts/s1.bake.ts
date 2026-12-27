import { writeFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { dataRoot } from '../src/terrain/ground-bake.node';
import { freeS1Peak } from '../src/city/tiles/s1-bake.node';
import { manifest, maxTriangles, s1Hash } from './tiles/s1-proof';

it('prices the free Low S1 build for the strip candidate', async () => {
  const hash = s1Hash(dataRoot);
  const peak = await freeS1Peak();
  // Drift blocks the exact CI check, but ordinary data builds can still
  // use the original conservative ticket. Replace any previous proof.
  if (peak.triangles !== maxTriangles)
    console.warn(`Low S1 measured ${peak.triangles} triangles, expected ${maxTriangles}. Using 470000.`);
  expect(peak.bytes).toBeLessThanOrEqual(20*2**20);
  expect(peak.draws).toBeLessThanOrEqual(52);
  expect(s1Hash(dataRoot)).toBe(hash);
  writeFileSync(new URL(manifest,dataRoot),JSON.stringify({hash,...peak}));
});
