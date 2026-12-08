/**
 * Tile spike 0b (throwaway): split the five samples' baked level 0 packs into quarter packs, for
 * the route bench (docs/scaling-plan-v3.md §6 0b item 2, "whole and by quarter").
 * Run from web/: node <vite-node> ../spike/quarters.ts
 *
 * Each triangle goes to the quarter its centroid falls in (leaf frame, 400 m halves), and each
 * instance to the quarter of its origin; vertices are compacted per quarter. Facade glow ranges
 * are dropped (they index the whole draw), and each quarter keeps the leaf's whole ground and light
 * maps (25–170 KB), so quarter bytes slightly overstate a real quarter cut.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { decode, encode, type MergedDraw } from '../web/src/city/tile-spike/merge';
import { ARRAYS } from '../web/src/city/tile-spike/pack';

const ROOT = new URL('../web/public/spike/tiles/', import.meta.url).pathname;
const cfg = JSON.parse(readFileSync(new URL('./spike.json', import.meta.url), 'utf8')) as { samples: Record<string, string> };
const DIV: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };
type TA = MergedDraw['attrs'][string];
const out: Record<string, unknown> = {};

for (const tier of ['low', 'high']) for (const [name, leaf] of Object.entries(cfg.samples)) {
  const file = `r_${leaf.replace(',', '_')}.pkz`;
  const gz = readFileSync(join(ROOT, tier, 'l0', file));
  const raw = gunzipSync(gz);
  const pack = decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  const qs: MergedDraw[][] = [[], [], [], []];
  for (const d of pack.draws) {
    const m = d.spec.matrix, s = d.spec.attrs.position, a = d.attrs.position, div = s.norm ? DIV[s.type] ?? 1 : 1;
    const nv = a.length / s.size;
    const wx = (i: number) => { const x = a[i * s.size] / div, y = a[i * s.size + 1] / div, z = s.size > 2 ? a[i * s.size + 2] / div : 0; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[2] * x + m[6] * y + m[10] * z + m[14]]; };
    const qOf = (x: number, z: number) => (x >= 400 ? 1 : 0) + (z >= 400 ? 2 : 0);
    const spec = { ...d.spec, glow: undefined, quarters: undefined };
    if (d.inst) {
      // Split instances by origin; the base geometry goes whole to every quarter that has any.
      const n = d.spec.inst!.count, lists: number[][] = [[], [], [], []];
      for (let k = 0; k < n; k++) { const im = d.inst.matrix; const lx = im[k * 16 + 12], ly = im[k * 16 + 13], lz = im[k * 16 + 14];
        const x = m[0] * lx + m[4] * ly + m[8] * lz + m[12], z = m[2] * lx + m[6] * ly + m[10] * lz + m[14]; lists[qOf(x, z)].push(k); }
      lists.forEach((ks, q) => {
        if (!ks.length) return;
        const mat = new Float32Array(ks.length * 16), col = d.inst!.color ? new Float32Array(ks.length * 3) : undefined;
        ks.forEach((k, o) => { mat.set(d.inst!.matrix.subarray(k * 16, k * 16 + 16), o * 16); if (col) col.set(d.inst!.color!.subarray(k * 3, k * 3 + 3), o * 3); });
        const attrs: Record<string, TA> = {}; for (const [k2, v] of Object.entries(d.attrs)) attrs[k2] = v.slice() as TA;
        qs[q].push({ spec: { ...spec, inst: { ...d.spec.inst!, count: ks.length } }, attrs, index: d.index?.slice() as TA | undefined, inst: { matrix: mat, color: col }, quarters: [] });
      });
      continue;
    }
    const tri = (t: number) => d.index ? [d.index[t * 3], d.index[t * 3 + 1], d.index[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];
    const nt = (d.index ? d.index.length : nv) / 3;
    const tris: number[][] = [[], [], [], []];
    for (let t = 0; t < nt; t++) { const v = tri(t); let cx = 0, cz = 0; for (const i of v) { const [x, z] = wx(i); cx += x / 3; cz += z / 3; } tris[qOf(cx, cz)].push(t); }
    tris.forEach((ts, q) => {
      if (!ts.length) return;
      const remap = new Map<number, number>(), order: number[] = [];
      const I: number[] = [];
      for (const t of ts) for (const i of tri(t)) { let r = remap.get(i); if (r === undefined) { r = order.length; remap.set(i, r); order.push(i); } I.push(r); }
      const attrs: Record<string, TA> = {};
      for (const [k, v] of Object.entries(d.attrs)) {
        const sz = d.spec.attrs[k].size, C = ARRAYS[d.spec.attrs[k].type] as unknown as new (n: number) => TA;
        const o = new C(order.length * sz); order.forEach((i, n) => { for (let c = 0; c < sz; c++) o[n * sz + c] = v[i * sz + c]; }); attrs[k] = o;
      }
      const idx = order.length > 65535 ? new Uint32Array(I) : new Uint16Array(I);
      qs[q].push({ spec: { ...spec, index: { type: idx instanceof Uint32Array ? 'Uint32' : 'Uint16', blob: { off: 0, len: 0 } }, tris: ts.length }, attrs, index: idx, quarters: [] });
    });
  }
  const dir = join(ROOT, tier, 'l0q'); mkdirSync(dir, { recursive: true });
  const rec: { url: string; gz: number; raw: number; tris: number; draws: number }[] = [];
  qs.forEach((draws, q) => {
    const bytes = encode(`r:${leaf}:q${q}`, 0, tier as 'low' | 'high', draws, pack.header.y,
      pack.map && pack.header.map ? { bytes: pack.map, mime: pack.header.map.mime, px: pack.header.map.px } : undefined,
      pack.lm && pack.header.lm ? { bytes: pack.lm, mime: pack.header.lm.mime, px: pack.header.lm.px } : undefined);
    const z = gzipSync(bytes, { level: 9 });
    const f = file.replace('.pkz', `_q${q}.pkz`);
    writeFileSync(join(dir, f), z);
    rec.push({ url: `/spike/tiles/${tier}/l0q/${f}`, gz: z.byteLength, raw: bytes.byteLength, tris: draws.reduce((s, d) => s + d.spec.tris, 0), draws: draws.length });
  });
  out[`${tier}:${name}`] = { leaf, whole: { url: `/spike/tiles/${tier}/l0/${file}`, gz: gz.byteLength, raw: raw.byteLength, tris: pack.draws.reduce((s, d) => s + d.spec.tris, 0), draws: pack.draws.length }, quarters: rec };
  console.log(tier, name, leaf, 'whole', (gz.byteLength / 1048576).toFixed(2), 'MB; quarters', rec.map(r => (r.gz / 1048576).toFixed(2)).join(' '));
}
writeFileSync(join(ROOT, 'bench.json'), JSON.stringify(out, null, 1));
