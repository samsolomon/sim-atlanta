import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { checkR16, inputs, manifest, r16Hash, r16Peak, verifiedR16 } from '../../../scripts/tiles/r16-proof';
import { dataRoot } from '../../terrain/ground-bake.node';
import { lowR16Peak } from './r16-bake.node';

it.skipIf(!existsSync(new URL('scene/square-board/r16/context.json',dataRoot)) && process.env.PIPELINE_TESTS !== 'strict')(
  'recomputes Low R16 across both validations, far forms, canopy modes and days',async()=>{
    const peak = await lowR16Peak();
    expect(peak).toEqual(r16Peak);
    expect(peak.bytes).toBeLessThanOrEqual(50*2**20);
    expect(peak.draws).toBeLessThanOrEqual(110);
  },120000);

it.runIf(process.env.PIPELINE_TESTS === 'strict')('verifies the staged Low R16 proof for release', () => {
  expect(checkR16(dataRoot, true)).toBe(true);
});

it('rejects missing, stale or edited row measurements',()=>{
  const root = pathToFileURL(mkdtempSync(tmpdir()+'/r16-proof-')+'/');
  try {
    for (const name of inputs) {
      const file = new URL(name,root);
      mkdirSync(new URL('.',file),{recursive:true});
      writeFileSync(file,'{}');
    }
    const hash = r16Hash(root);
    const stage = (bytes:number) => writeFileSync(new URL(manifest,root),JSON.stringify({hash,...r16Peak,bytes}));
    expect(verifiedR16(root)).toBe(false);
    stage(r16Peak.bytes-1);
    expect(verifiedR16(root)).toBe(false);
    stage(r16Peak.bytes);
    expect(verifiedR16(root)).toBe(true);
    writeFileSync(new URL('scene/square-board/brookwood-station/ground.i16',root),'changed');
    expect(verifiedR16(root)).toBe(false);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
