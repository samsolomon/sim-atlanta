import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { transportBakeCode } from '../../ground-bake-code';

export const manifest = 'scene/square-board/r16/ground-bake-r16-bound.bin';
export const r16Peak = { bytes:51914768, triangles:823525, draws:102 };
export const inputs = ['ga/neighborhoods.json', ...['brookwood-station','r16'].flatMap(id=>
  ['context.json','ground.json','ground.i16'].map(name=>'scene/square-board/'+id+'/'+name))];

export function r16Hash(root: URL) {
  const hash = createHash('sha256').update(transportBakeCode());
  for (const file of inputs) hash.update(file).update('\0').update(readFileSync(new URL(file,root)));
  return hash.digest('hex');
}

// Only an exact measurement of this code and these inputs unlocks 50 MiB.
export function verifiedR16(root: URL) {
  try {
    const saved = JSON.parse(readFileSync(new URL(manifest,root),'utf8'));
    return saved.hash===r16Hash(root) && saved.bytes===r16Peak.bytes &&
      saved.triangles===r16Peak.triangles && saved.draws===r16Peak.draws;
  } catch { return false; }
}
