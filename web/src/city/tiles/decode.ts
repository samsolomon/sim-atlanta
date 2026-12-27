import { expand } from './expand';
import { bounded, json } from './packets';

function arrays(mesh: ReturnType<typeof expand>) {
  const { p, n, c, idx, walls, wallIndices, treeStart } = mesh;
  if (p.length !== n.length || p.length !== c.length || p.length % 3 || idx.length % 3 ||
      ![walls, wallIndices, treeStart].every(v => Number.isSafeInteger(v) && v >= 0) ||
      walls > treeStart || treeStart > p.length / 3 || wallIndices > idx.length || wallIndices % 3 ||
      !p.every(Number.isFinite) || !n.every(Number.isFinite) || !c.every(Number.isFinite) ||
      idx.some(i => !Number.isInteger(i) || i < 0 || i >= p.length / 3)) throw Error('Invalid tile mesh');
  return { p: new Float32Array(p), n: new Int8Array(n), c: new Uint8Array(c),
    idx: new Uint32Array(idx), ranges: Uint32Array.of(walls, wallIndices, treeStart) };
}

export interface Input { data: ArrayBuffer; raw: number; kind: 'compact' | 'upper' }
export async function decode({ data, raw, kind }: Input) {
  if (!Number.isSafeInteger(raw) || raw < 1 || raw > 25 * 2 ** 20) throw Error('Invalid tile length');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  const payload = json(await bounded(stream, raw, new AbortController().signal));
  if (kind === 'compact') {
    if (payload.schema !== 1 || payload.mode !== 'compact') throw Error('Invalid tile mode');
    return { kind, ...arrays(expand(payload.source)) } as const;
  }
  const { relief, colors, indices, skyline } = payload;
  if (!relief.length || relief.length % 3 || relief.length !== colors.length || indices.length % 3 ||
      !relief.every(Number.isFinite) || !colors.every(Number.isFinite) ||
      indices.some((i: number) => !Number.isSafeInteger(i) || i < 0 || i >= relief.length / 3))
    throw Error('Invalid upper mesh');
  return { kind, ...arrays(skyline), relief: new Float32Array(relief),
    colors: new Uint8Array(colors), indices: new Uint32Array(indices) } as const;
}
export type Decoded = Awaited<ReturnType<typeof decode>>;
