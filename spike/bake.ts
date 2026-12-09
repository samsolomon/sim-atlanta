/**
 * Tile spike (throwaway): bake exported leaves into tile packs and write tiles/index.json.
 * Run: node <vite-node> spike/bake.ts   (from web/, so imports resolve)
 *
 * raw/<tier>/<form>/<i>_<j>.pack (from the page) → tiles/<tier>/<form>/<src>.pack.gz, merged by
 * material, plus forms for levels 1–5 and the index the run time reads.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { decode, encode, mergeParts, type DecodedPack, type MergedDraw } from '../web/src/city/tile-spike/merge';
import { SQUARE_LEAVES, SQUARE_OFFSET } from '../web/src/city/tile-spike/pack';
import { capForm } from './capform';
// 0b prototype: CAP=1 replaces the level 1 and 2 forms with capped prism forms (capform.ts).
const CAP = process.env.CAP === '1';
const capReport: string[] = [];
let capTpl: DecodedPack['draws'][0] | null = null;

const ROOT = new URL('../web/public/spike/', import.meta.url).pathname;
const RAW = join(ROOT, 'raw');
const OUT = join(ROOT, 'tiles');
const cfg = JSON.parse(readFileSync(new URL('./spike.json', import.meta.url), 'utf8')) as {
  samples: Record<string, string>;
  mix: [string, number][];
  forms: Record<string, string>;
  board: string[];
};

const SIGMAP = new Map<string, string>();
const SIGDIR = join(ROOT, 'sigmap');
if (existsSync(SIGDIR)) for (const f of readdirSync(SIGDIR)) for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(SIGDIR, f), 'utf8')) as Record<string, string>)) SIGMAP.set(k, v);
let sigHits = 0;
const sigMiss = new Set<string>();
const keys: string[] = [];
const keyId = new Map<string, number>();
const kid = (k: string) => { let n = keyId.get(k); if (n === undefined) { n = keys.length; keys.push(k); keyId.set(k, n); } return n; };
const mkey = (d: MergedDraw) => [d.spec.mat, d.spec.role ?? '', d.spec.street ? 's' : '', d.spec.lit ? 'l' : '', d.spec.inst ? 'i' : '', d.spec.glow ? 'g' : ''].join('#');

interface FormInfo { url: string; bytes: number; tris: number; draws: number; keys: number[]; pass: number; street: { bytes: number; tris: number; draws: number } | null; y: [number, number]; gz: number; raw: number; mapBytes: number }
const sources: Record<string, Record<string, (FormInfo | null)[]>> = {};
/** 0b: the level 1 and 2 forms, kept for pre-merging per tile. */
const kept: Record<string, Record<string, Record<number, DecodedPack>>> = {};
const report: string[] = [];

function info(id: string, draws: MergedDraw[], y: [number, number], url: string, gz: number, raw: number, mapBytes: number): FormInfo {
  const base = draws.filter(d => !d.spec.street), street = draws.filter(d => d.spec.street);
  const sum = (ds: MergedDraw[], k: 'bytes' | 'tris') => ds.reduce((s, d) => s + (k === 'bytes' ? byteSize(d) : d.spec.tris), 0);
  return {
    url, y, gz, raw, mapBytes,
    bytes: sum(draws, 'bytes'), tris: sum(draws, 'tris'), draws: base.length,
    keys: [...new Set(base.filter(d => !pass(d)).map(d => kid(mkey(d))))],
    // Draws a multi-leaf tile can't merge (instances, glow ranges, no index): one each per leaf.
    pass: base.filter(pass).length,
    street: street.length ? { bytes: sum(street, 'bytes'), tris: sum(street, 'tris'), draws: street.length } : null,
  };
}
function pass(d: MergedDraw) { return !!(d.spec.inst || d.spec.glow || !d.index); }
function byteSize(d: MergedDraw) {
  let b = d.index?.byteLength ?? 0;
  for (const a of Object.values(d.attrs)) b += a.byteLength;
  if (d.inst) b += d.inst.matrix.byteLength + (d.inst.color?.byteLength ?? 0);
  return b;
}

function writePack(tier: string, form: string, src: string, level: number, draws: MergedDraw[], pack: DecodedPack) {
  const bytes = encode(src, level, tier as 'low' | 'high', draws, pack.header.y,
    pack.map && pack.header.map ? { bytes: pack.map, mime: pack.header.map.mime, px: pack.header.map.px } : undefined,
    pack.lm && pack.header.lm ? { bytes: pack.lm, mime: pack.header.lm.mime, px: pack.header.lm.px } : undefined, pack.maps);
  const gz = gzipSync(bytes, { level: 9 });
  const dir = join(OUT, tier, form);
  mkdirSync(dir, { recursive: true });
  const name = `${src.replace(/[^\w]/g, '_')}.pkz`;
  writeFileSync(join(dir, name), gz);
  return { url: `/spike/tiles/${tier}/${form}/${name}`, gz: gz.byteLength, raw: bytes.byteLength, mapBytes: (pack.map?.byteLength ?? 0) + (pack.lm?.byteLength ?? 0) + (pack.maps ?? []).reduce((t, m) => t + m.bytes.byteLength, 0) };
}

/** Coarser forms from the far export (§6 step 2): the ground as an n × n grid over the leaf, and
 * only the building and canopy masses at least `minH` tall (connected pieces of the far mesh). */
const COARSE: Record<number, { n: number; minH: number; minArea: number }> = { 11: { n: 32, minH: 1e9, minArea: 1e18 }, 12: { n: 16, minH: 1e9, minArea: 1e18 }, 3: { n: 8, minH: 14, minArea: 1500 }, 4: { n: 4, minH: 30, minArea: 6000 }, 5: { n: 2, minH: 60, minArea: 1e12 } };
const DIVS: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };
function worldPositions(d: DecodedPack['draws'][0]) {
  const a = d.attrs.position, s = d.spec.attrs.position, m = d.spec.matrix, n = a.length / s.size;
  const div = s.norm ? DIVS[s.type] ?? 1 : 1;
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Normalised integers clamp at -1 (the most negative code is past it); raw floats don't clamp.
    const lo = s.norm ? -1 : -Infinity;
    const x = Math.max(a[i * s.size] / div, lo), y = Math.max(a[i * s.size + 1] / div, lo), z = Math.max(a[i * s.size + 2] / div, lo);
    P[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
  }
  return P;
}
function coarsen(pack: DecodedPack, level: number): DecodedPack {
  const c = COARSE[level];
  const out: DecodedPack['draws'] = [];
  const ident = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  // Ground: mean height of the ground's vertices per cell, on an (n+1)² grid of nodes.
  const ground = pack.draws.filter(d => d.spec.role === 'ground');
  if (ground.length) {
    const n = c.n, cell = 800 / n;
    const sum = new Float64Array((n + 1) * (n + 1)), cnt = new Float64Array((n + 1) * (n + 1));
    for (const d of ground) {
      const P = worldPositions(d);
      for (let i = 0; i < P.length; i += 3) {
        const gx = Math.round(P[i] / cell), gz = Math.round(P[i + 2] / cell);
        if (gx < 0 || gz < 0 || gx > n || gz > n) continue;
        sum[gz * (n + 1) + gx] += P[i + 1]; cnt[gz * (n + 1) + gx]++;
      }
    }
    const mean = pack.header.y[0];
    const pos = new Float32Array((n + 1) * (n + 1) * 3), uv = new Float32Array((n + 1) * (n + 1) * 2), nor = new Float32Array((n + 1) * (n + 1) * 3);
    for (let gz = 0; gz <= n; gz++) for (let gx = 0; gx <= n; gx++) {
      const k = gz * (n + 1) + gx;
      pos[k * 3] = gx * cell; pos[k * 3 + 1] = cnt[k] ? sum[k] / cnt[k] : mean; pos[k * 3 + 2] = gz * cell;
      uv[k * 2] = gx / n; uv[k * 2 + 1] = 1 - gz / n;
      nor[k * 3 + 1] = 1;
    }
    const idx = new Uint16Array(n * n * 6);
    let o = 0;
    for (let gz = 0; gz < n; gz++) for (let gx = 0; gx < n; gx++) { const a = gz * (n + 1) + gx, b = a + 1, cc = a + n + 1, dd = cc + 1; idx.set([a, cc, b, b, cc, dd], o); o += 6; }
    const g0 = ground[0];
    out.push({ spec: { ...g0.spec, matrix: ident, attrs: { position: { type: 'Float32', size: 3, norm: false, blob: { off: 0, len: 0 } }, normal: { type: 'Float32', size: 3, norm: false, blob: { off: 0, len: 0 } }, uv: { type: 'Float32', size: 2, norm: false, blob: { off: 0, len: 0 } } }, index: { type: 'Uint16', blob: { off: 0, len: 0 } }, tris: n * n * 2, bytes: 0 },
      attrs: { position: pos, normal: nor, uv }, index: idx });
  }
  // Masses: connected pieces by shared vertices; keep the tall or big ones.
  for (const d of pack.draws) {
    if (d.spec.role === 'ground' || d.inst || !d.index || d.spec.street) continue;
    const P = worldPositions(d);
    const nv = P.length / 3, parent = new Int32Array(nv).map((_, i) => i);
    const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const idx = d.index;
    for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]), cc = find(idx[t + 2]); parent[b] = a; parent[find(cc)] = a; }
    const box = new Map<number, number[]>();
    for (let i = 0; i < nv; i++) {
      const r = find(i);
      let bb = box.get(r);
      if (!bb) box.set(r, bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      for (let k = 0; k < 3; k++) { bb[k] = Math.min(bb[k], P[i * 3 + k]); bb[k + 3] = Math.max(bb[k + 3], P[i * 3 + k]); }
    }
    const keep = new Set<number>();
    for (const [r, bb] of box) if (bb[4] - bb[1] >= c.minH || (bb[3] - bb[0]) * (bb[5] - bb[2]) >= c.minArea) keep.add(r);
    if (!keep.size) continue;
    const tris: number[] = [];
    for (let t = 0; t < idx.length; t += 3) if (keep.has(find(idx[t]))) tris.push(idx[t], idx[t + 1], idx[t + 2]);
    const used = [...new Set(tris)].sort((a, b) => a - b), remap = new Map(used.map((v, i) => [v, i]));
    const attrs: Record<string, typeof d.attrs[string]> = {};
    for (const [k, a] of Object.entries(d.attrs)) {
      const sz = d.spec.attrs[k].size;
      const C = a.constructor as new (n: number) => typeof a;
      const sub = new C(used.length * sz);
      used.forEach((v, i) => { for (let q = 0; q < sz; q++) sub[i * sz + q] = a[v * sz + q]; });
      attrs[k] = sub;
    }
    const I = used.length > 65535 ? new Uint32Array(tris.map(v => remap.get(v)!)) : new Uint16Array(tris.map(v => remap.get(v)!));
    // Levels 3–5 drop the facade glow ranges (lit windows): a glow draw can't merge with its
    // neighbours, and a level 5 tile gathers about 1,000 leaves of them.
    out.push({ spec: { ...d.spec, glow: undefined, index: { type: I instanceof Uint32Array ? 'Uint32' : 'Uint16', blob: { off: 0, len: 0 } }, tris: I.length / 3 }, attrs, index: I });
  }
  return { ...pack, draws: out };
}

for (const tier of ['low', 'high']) {
  for (const [form, levelStr] of Object.entries(cfg.forms)) {
    const level = Number(levelStr);
    const dir = join(RAW, tier, form);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter(f => f.endsWith('.pack'))) {
      const leaf = f.replace('.pack', '').replace('_', ',');
      const src = `r:${leaf}`;
      const buf = readFileSync(join(dir, f));
      let pack = decode(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      // Dev signatures → compiled-GLSL signatures, the same in production builds.
      for (const d of pack.draws) { const g = SIGMAP.get(d.spec.mat); if (g) { d.spec.mat = g; sigHits++; } else sigMiss.add(d.spec.mat); }
      if (CAP && (level === 1 || level === 2)) {
        const t0 = performance.now();
        capTpl ??= pack.draws.find(d => 'aStyle' in d.spec.attrs) ?? null;
        const tpl = pack.draws.find(d => 'aStyle' in d.spec.attrs) ?? capTpl;
        const r = capForm(pack, level, coarsen(pack, 10 + level).draws, tpl);
        pack = r.pack;
        capReport.push([tier, level, leaf, `${Math.round(performance.now() - t0)} ms`, JSON.stringify(r.stats)].join('\t'));
      } else if (COARSE[level]) pack = coarsen(pack, level);
      // Level 2 is the far-box form: no window glow ranges either (they block merging).
      if (level === 2) for (const d of pack.draws) d.spec.glow = undefined;
      // Levels above 0 carry no street pack.
      if (level > 0) pack = { ...pack, draws: pack.draws.filter(d => !d.spec.street) };
      const draws = mergeParts([{ pack, dx: 0, dz: 0, quarter: 0 }], true, 7);
      const w = writePack(tier, form, src, level, draws, pack);
      if (level === 1 || level === 2) ((kept[src] ??= {})[tier] ??= {})[level] = { header: pack.header, draws, map: pack.map, lm: pack.lm, maps: pack.maps };
      const fi = info(src, draws, pack.header.y, w.url, w.gz, w.raw, w.mapBytes);
      // Mean ground height, for agents on copies.
      let gs = 0, gn = 0;
      for (const d of pack.draws) if (d.spec.role === 'ground') { const P = worldPositions(d); for (let i = 1; i < P.length; i += 3) { gs += P[i]; gn++; } }
      (fi as FormInfo & { gy?: number }).gy = gn ? Math.round(gs / gn * 10) / 10 : pack.header.y[0];
      ((sources[src] ??= {})[tier] ??= [null, null, null, null, null, null])[level] = fi;
      report.push([tier, form, leaf, `raw ${(buf.byteLength / 1048576).toFixed(2)} MB`, `merged ${(fi.bytes / 1048576).toFixed(2)} MB`, `gz ${(fi.gz / 1048576).toFixed(2)} MB`, `map ${(fi.mapBytes / 1024).toFixed(0)} KB`, `draws ${pack.draws.length}→${draws.length}`, `tris ${fi.tris}`, `street ${fi.street ? (fi.street.bytes / 1048576).toFixed(2) + ' MB' : '-'}`].join('\t'));
    }
  }
}

// Every leaf of the square: a real leaf where one was cut, else a sample by a seeded choice.
const leaves: Record<string, string> = {};
let seed = 12345;
const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const total = cfg.mix.reduce((s, [, w]) => s + w, 0);
const counts: Record<string, number> = {};
const pattern: string[] = [];
for (let k = 0; k < 64; k++) {
  let x = rand() * total, pick = cfg.mix[0][0];
  for (const [name, w] of cfg.mix) { if ((x -= w) < 0) { pick = name; break; } }
  pattern.push(`r:${cfg.samples[pick]}`);
}
for (let i = SQUARE_OFFSET; i < SQUARE_OFFSET + SQUARE_LEAVES; i++) for (let j = SQUARE_OFFSET; j < SQUARE_OFFSET + SQUARE_LEAVES; j++) {
  const k = `${i},${j}`;
  let src: string;
  if (sources[`r:${k}`]) src = `r:${k}`;
  else {
    // 0b: one seeded 8 × 8 block of samples, repeated on the level 3 grid, so pre-merged level 1 and 2
    // tiles repeat instead of each being its own combination.
    src = pattern[(i % 8) * 8 + (j % 8)];
    if (!sources[src]) src = 'none';
  }
  leaves[k] = src;
  counts[src.startsWith('r:') && !sources[`r:${k}`] ? 'sample:' + src : src.startsWith('r:') ? 'real' : src] = (counts[src.startsWith('r:') && !sources[`r:${k}`] ? 'sample:' + src : src.startsWith('r:') ? 'real' : src] ?? 0) + 1;
}
// 0b: pre-merged level 1 and 2 tiles, one pack per distinct combination of leaf forms, instances
// merged across leaves (levels 2–5 carry no glow already).
const tiles: Record<string, Record<string, FormInfo>> = { low: {}, high: {} };
const premerge: string[] = [];
for (const tier of ['low', 'high']) for (const level of [1, 2]) {
  const n = 1 << level, made = new Map<string, FormInfo>();
  let tileCount = 0;
  for (let ti = SQUARE_OFFSET >> level; ti <= (SQUARE_OFFSET + SQUARE_LEAVES - 1) >> level; ti++) for (let tj = SQUARE_OFFSET >> level; tj <= (SQUARE_OFFSET + SQUARE_LEAVES - 1) >> level; tj++) {
    const parts: Parameters<typeof mergeParts>[0] = [], tags: string[] = [];
    const maps: NonNullable<DecodedPack['maps']> = [];
    for (let a = ti * n; a < ti * n + n; a++) for (let b = tj * n; b < tj * n + n; b++) {
      const src = leaves[`${a},${b}`];
      const f = src && src !== 'none' ? kept[src]?.[tier]?.[level] : undefined;
      if (!f) continue;
      const dx = (a - ti * n) * 800, dz = (b - tj * n) * 800, half = n * 400;
      parts.push({ pack: f, dx, dz, quarter: (dx >= half ? 1 : 0) + (dz >= half ? 2 : 0) });
      tags.push(`${src}@${dx},${dz}`);
      if (f.maps?.length) for (const m of f.maps) maps.push({ ...m, dx: dx + m.dx, dz: dz + m.dz });
      else {
        if (f.map && f.header.map) maps.push({ bytes: f.map, mime: f.header.map.mime, px: f.header.map.px, dx, dz, kind: 'map' });
        if (f.lm && f.header.lm) maps.push({ bytes: f.lm, mime: f.header.lm.mime, px: f.header.lm.px, dx, dz, kind: 'lm' });
      }
    }
    if (!parts.length) continue;
    tileCount++;
    const tag = tags.join('|');
    let fi = made.get(tag);
    if (!fi) {
      const draws = mergeParts(parts, true, made.size + 11, n * 800, true);
      let y: [number, number] = [Infinity, -Infinity];
      for (const p of parts) y = [Math.min(y[0], p.pack.header.y[0]), Math.max(y[1], p.pack.header.y[1])];
      const name = createHash('sha1').update(tag).digest('hex').slice(0, 12);
      const bytes = encode(`m${level}:${name}`, level, tier as 'low' | 'high', draws, y, undefined, undefined, maps);
      const gz = gzipSync(bytes, { level: 9 });
      const dir = join(OUT, tier, `m${level}`); mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${name}.pkz`), gz);
      fi = info(name, draws, y, `/spike/tiles/${tier}/m${level}/${name}.pkz`, gz.byteLength, bytes.byteLength, maps.reduce((s2, m) => s2 + m.bytes.byteLength, 0));
      made.set(tag, fi);
    }
    tiles[tier][`${level}/${ti}/${tj}`] = fi;
  }
  const all = [...made.values()];
  premerge.push(`${tier} L${level}: ${tileCount} tiles, ${made.size} distinct packs, gz ${(all.reduce((s2, f) => s2 + f.gz, 0) / 1048576).toFixed(1)} MB, draws ${Math.min(...all.map(f => f.draws + (f.pass ?? 0)))}–${Math.max(...all.map(f => f.draws + (f.pass ?? 0)))}`);
}
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.json'), JSON.stringify({ v: 1, leaves, sources, keys, board: cfg.board, tiles }));
console.log(premerge.join('\n'));
writeFileSync(join(ROOT, 'bake-report.tsv'), report.join('\n') + '\n');
if (CAP) writeFileSync(join(ROOT, 'cap-report.tsv'), capReport.join('\n') + '\n');
console.log(report.join('\n'));
console.log('leaves', counts);
console.log('sigmap', SIGMAP.size, 'entries; draws rewritten', sigHits, '; signatures with no entry', sigMiss.size, [...sigMiss].slice(0, 4).map(k => k.slice(0, 90)));
