import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { dataRoot } from '../../terrain/ground-bake.node';
import { freeS1Peak } from './s1-bake.node';
import { directory, manifest, maxTriangles, s1Hash, verifiedBound } from '../../../scripts/tiles/s1-proof';

it.skipIf(!existsSync(new URL(directory+'context.json',dataRoot)) && process.env.PIPELINE_TESTS !== 'strict')(
  'recomputes free Low S1 across season, canopy and far forms', async () => {
    const peak = await freeS1Peak();
    expect(peak.triangles).toBe(maxTriangles);
    expect(peak.draws).toBeLessThanOrEqual(52);
    expect(peak.bytes).toBeLessThanOrEqual(20*2**20);
  }, 30000);
it('requires a matching staged manifest',()=>{
  expect(verifiedBound(new URL('missing/',dataRoot))).toBe(470000);
});

it('rejects a changed S1 price or changed ground even with a staged proof',()=>{
  const root = pathToFileURL(mkdtempSync(tmpdir()+'/s1-proof-')+'/');
  try {
    for (const path of ['ga/',directory]) mkdirSync(new URL(path,root),{recursive:true});
    for (const file of ['ga/neighborhoods.json',directory+'ground.i16',directory+'context.json',directory+'ground.json'])
      writeFileSync(new URL(file,root),'{}');
    const hash=s1Hash(root);
    const stage=(triangles:number)=>writeFileSync(new URL(manifest,root),JSON.stringify({hash,triangles}));
    stage(maxTriangles-1);
    expect(verifiedBound(root)).toBe(470000);
    stage(maxTriangles);
    expect(verifiedBound(root)).toBe(maxTriangles);
    writeFileSync(new URL(directory+'ground.i16',root),'changed');
    expect(verifiedBound(root)).toBe(470000);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
