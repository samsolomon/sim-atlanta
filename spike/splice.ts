/**
 * Tile spike 0b (throwaway): bring the east-row export (forms e0/e1) into the leaf forms the bake reads.
 * Run from web/: node <vite-node> ../spike/splice.ts [--apply]
 *
 * - East rows S1–S5 only (leaf rows j 32–36, which they fill exactly; City keeps one east row resident,
 *   and S6–S11 straddle leaf rows). Columns 41–42 (x 2200–3800): the export replaces the samples.
 * - Column 40 (x 1400–2200) straddles x 1800, where the east rows meet today's board. The east session
 *   streams the board rows near its camera too, so its pack can hold both halves: it replaces the
 *   board export only where its west half has at least 90% of the board export's west-half triangles.
 * - Levels 2–5 for every leaf in columns 40–42, R16's row (j 32, which the far export never built) and
 *   41,35 come from the new level 1 pack (the bake coarsens levels 3–5; level 2 is level 1 without glow).
 * Without --apply it only reports. Originals: the scratchpad's raw-v0.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode, encode, type DecodedPack, type MergedDraw } from '../web/src/city/tile-spike/merge';
import { ARRAYS } from '../web/src/city/tile-spike/pack';

const RAW = new URL('../web/public/spike/raw/', import.meta.url).pathname;
const apply = process.argv.includes('--apply');
const DIV: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };

/** Non-ground triangles west and east of local x 400, and ground triangles, in a leaf pack. */
function halves(file: string) {
  const b = readFileSync(file); const p = decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  let west = 0, east = 0, ground = 0;
  for (const d of p.draws) {
    if (d.spec.role === 'ground') { ground += d.spec.tris; continue; }
    const s = d.spec.attrs.position, a = d.attrs.position, m = d.spec.matrix, div = s.norm ? DIV[s.type] ?? 1 : 1;
    const x = (i: number) => { const px = a[i * s.size] / div, py = a[i * s.size + 1] / div, pz = s.size > 2 ? a[i * s.size + 2] / div : 0; return m[0] * px + m[4] * py + m[8] * pz + m[12]; };
    if (d.inst) { for (let k = 0; k < d.spec.inst!.count; k++) { const im = d.inst.matrix; const lx = im[k * 16 + 12], ly = im[k * 16 + 13], lz = im[k * 16 + 14]; const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12]; if (wx < 400) west += d.spec.tris; else east += d.spec.tris; } continue; }
    const nt = (d.index ? d.index.length : a.length / s.size) / 3;
    for (let t = 0; t < nt; t++) { const v = d.index ? [d.index[t * 3], d.index[t * 3 + 1], d.index[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2]; const cx = (x(v[0]) + x(v[1]) + x(v[2])) / 3; if (cx < 400) west++; else east++; }
  }
  return { west, east, ground, map: !!p.map };
}


/** The draws of a pack whose triangles (or instances) have a centroid x on one side of local 400. */
function side(p: DecodedPack, west: boolean): MergedDraw[] {
  const out: MergedDraw[] = [];
  type TA = MergedDraw['attrs'][string];
  for (const d of p.draws) {
    const s = d.spec.attrs.position, a = d.attrs.position, m = d.spec.matrix, div = s.norm ? DIV[s.type] ?? 1 : 1;
    const x = (i: number) => { const px = a[i * s.size] / div, py = a[i * s.size + 1] / div, pz = s.size > 2 ? a[i * s.size + 2] / div : 0; return m[0] * px + m[4] * py + m[8] * pz + m[12]; };
    const keep = (cx: number) => (cx < 400) === west;
    if (d.inst) {
      const ks: number[] = [];
      for (let k = 0; k < d.spec.inst!.count; k++) { const im = d.inst.matrix; const lx = im[k * 16 + 12], ly = im[k * 16 + 13], lz = im[k * 16 + 14]; if (keep(m[0] * lx + m[4] * ly + m[8] * lz + m[12])) ks.push(k); }
      if (!ks.length) continue;
      const mat = new Float32Array(ks.length * 16), col = d.inst.color ? new Float32Array(ks.length * 3) : undefined;
      ks.forEach((k, o) => { mat.set(d.inst!.matrix.subarray(k * 16, k * 16 + 16), o * 16); if (col) col.set(d.inst!.color!.subarray(k * 3, k * 3 + 3), o * 3); });
      out.push({ spec: { ...d.spec, glow: undefined, quarters: undefined, inst: { ...d.spec.inst!, count: ks.length } }, attrs: d.attrs, index: d.index, inst: { matrix: mat, color: col }, quarters: [] });
      continue;
    }
    const tri = (t: number) => d.index ? [d.index[t * 3], d.index[t * 3 + 1], d.index[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];
    const nt = (d.index ? d.index.length : a.length / s.size) / 3;
    const remap = new Map<number, number>(), order: number[] = [], I: number[] = [];
    for (let t = 0; t < nt; t++) { const v = tri(t); if (!keep((x(v[0]) + x(v[1]) + x(v[2])) / 3)) continue; for (const i of v) { let r = remap.get(i); if (r === undefined) { r = order.length; remap.set(i, r); order.push(i); } I.push(r); } }
    if (!I.length) continue;
    const attrs: Record<string, TA> = {};
    for (const [k, v] of Object.entries(d.attrs)) { const sz = d.spec.attrs[k].size, C = ARRAYS[d.spec.attrs[k].type] as unknown as new (n: number) => TA; const o = new C(order.length * sz); order.forEach((i, n) => { for (let c = 0; c < sz; c++) o[n * sz + c] = v[i * sz + c]; }); attrs[k] = o; }
    const idx = order.length > 65535 ? new Uint32Array(I) : new Uint16Array(I);
    // Glow ranges index the whole draw: kept only where nothing was cut away.
    const whole = I.length === nt * 3;
    out.push({ spec: { ...d.spec, glow: whole ? d.spec.glow : undefined, quarters: undefined, index: { type: idx instanceof Uint32Array ? 'Uint32' : 'Uint16', blob: { off: 0, len: 0 } }, tris: I.length / 3 }, attrs, index: idx, quarters: [] });
  }
  return out;
}
const load = (f: string) => { const b = readFileSync(f); return decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };

for (const tier of ['low', 'high']) {
  // R16 (leaf row 32, x < 1800): its own export. 37–39,32 whole; 40,32 spliced at x 1800 with S1's east half.
  for (const [lf, rf, ef] of [['l0', 'r0', 'e0'], ['l1', 'r1', 'e1']]) {
    for (const i of [37, 38, 39]) {
      const r = join(RAW, tier, rf, `${i}_32.pack`);
      if (!existsSync(r)) { console.log(tier, lf, `${i}_32`, 'no R16 export'); continue; }
      const h = halves(r); console.log(tier, lf, `${i}_32`, `R16 export: west ${h.west} east ${h.east} ground ${h.ground}${h.map ? '' : ' NOMAP'} → R16 export`);
      if (apply) copyFileSync(r, join(RAW, tier, lf, `${i}_32.pack`));
    }
    const r = join(RAW, tier, rf, '40_32.pack'), e = join(RAW, tier, ef, '40_32.pack');
    if (existsSync(r) && existsSync(e)) {
      const pr = load(r), pe = load(e);
      const draws = [...side(pr, true), ...side(pe, false)];
      const maps: NonNullable<DecodedPack['maps']> = [];
      for (const [p, clip] of [[pr, [0, 0, 400, 800]], [pe, [400, 0, 800, 800]]] as [DecodedPack, [number, number, number, number]][]) {
        if (p.map && p.header.map) maps.push({ bytes: p.map, mime: p.header.map.mime, px: p.header.map.px, dx: 0, dz: 0, kind: 'map', clip });
        if (p.lm && p.header.lm) maps.push({ bytes: p.lm, mime: p.header.lm.mime, px: p.header.lm.px, dx: 0, dz: 0, kind: 'lm', clip });
      }
      const y: [number, number] = [Math.min(pr.header.y[0], pe.header.y[0]), Math.max(pr.header.y[1], pe.header.y[1])];
      const bytes = encode('40,32', lf === 'l0' ? 0 : 1, tier as 'low' | 'high', draws, y, undefined, undefined, maps);
      console.log(tier, lf, '40_32 spliced at x 1800:', draws.length, 'draws,', maps.length, 'clipped maps');
      if (apply) writeFileSync(join(RAW, tier, lf, '40_32.pack'), bytes);
    } else console.log(tier, lf, '40_32: R16 or S1 export missing, not spliced');
  }
  for (const [lf, ef] of [['l0', 'e0'], ['l1', 'e1']]) {
    for (let j = 32; j <= 36; j++) for (const i of [40, 41, 42]) {
      const leaf = `${i}_${j}`;
      const e = join(RAW, tier, ef, `${leaf}.pack`), l = join(RAW, tier, lf, `${leaf}.pack`);
      if (!existsSync(e)) { console.log(tier, lf, leaf, 'no east export'); continue; }
      const he = halves(e);
      const hl = existsSync(l) ? halves(l) : null;
      let use = i > 40;
      if (i === 40) use = j !== 32 && !!hl && he.west >= 0.9 * hl.west && he.ground > 0;
      console.log(tier, lf, leaf, `east export: west ${he.west} east ${he.east} ground ${he.ground}${he.map ? '' : ' NOMAP'}`, hl ? `board export: west ${hl.west} east ${hl.east} ground ${hl.ground}` : 'board export: none', use ? '→ east export' : '→ keep');
      if (use && apply) { mkdirSync(join(RAW, tier, lf), { recursive: true }); copyFileSync(e, l); }
    }
  }
  // Coarse forms from the (new) level 1 pack.
  const coarse = new Set<string>();
  for (let j = 32; j <= 36; j++) for (const i of [40, 41, 42]) coarse.add(`${i}_${j}`);
  for (const i of [37, 38, 39]) coarse.add(`${i}_32`);
  coarse.add('41_35');
  for (const leaf of coarse) {
    const l1 = join(RAW, tier, 'l1', `${leaf}.pack`);
    if (!existsSync(l1)) { console.log(tier, leaf, 'no level 1 pack: coarse forms left as they are'); continue; }
    for (const f of ['l2', 'l3', 'l4', 'l5']) if (apply) { mkdirSync(join(RAW, tier, f), { recursive: true }); copyFileSync(l1, join(RAW, tier, f, `${leaf}.pack`)); }
    console.log(tier, leaf, apply ? 'levels 2–5 from level 1' : '(would derive levels 2–5 from level 1)');
  }
}
