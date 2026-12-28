import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { transportBakeCode } from '../../ground-bake-code';

export const directory = 'scene/square-board/east-s1/';
// Vite removes ground-bake files from dist. Only the strip candidate
// embeds a verified number. A missing or stale bake keeps the host peak.
export const manifest = directory+'ground-bake-s1-bound.bin';
export const maxTriangles = 331095;

export function s1Hash(root: URL) {
  const h = createHash('sha256').update(transportBakeCode());
  for (const file of ['ga/neighborhoods.json', ...['context.json','ground.json','ground.i16'].map(s=>directory+s)]) {
    h.update(file).update('\0').update(readFileSync(new URL(file, root)));
  }
  return h.digest('hex');
}

export function verifiedBound(root: URL) {
  try {
    const { hash, triangles } = JSON.parse(readFileSync(new URL(manifest, root), 'utf8'));
    if (hash === s1Hash(root) && triangles === maxTriangles) return triangles;
  } catch { /* A bake is optional for local builds. */ }
  return 470000;
}
