/**
 * Write the cut sites' ground patches (terrain/ground-patch.node.ts). Run by `pnpm data:grade`, after
 * the stage scripts (it reads the staged ground and context).
 */
import { it } from 'vitest';
import { writePatches } from '../src/terrain/ground-patch.node';

it('writes ground patches', () => {
  for (const r of writePatches()) console.log(`ground patch ${r.area} ${r.quality}: ${r.yields} yields, ${r.blocks} blocks, ${(r.bytes / 1024).toFixed(1)} KiB gzipped`);
});
