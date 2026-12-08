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
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode } from '../web/src/city/tile-spike/merge';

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

for (const tier of ['low', 'high']) {
  for (const [lf, ef] of [['l0', 'e0'], ['l1', 'e1']]) {
    for (let j = 32; j <= 36; j++) for (const i of [40, 41, 42]) {
      const leaf = `${i}_${j}`;
      const e = join(RAW, tier, ef, `${leaf}.pack`), l = join(RAW, tier, lf, `${leaf}.pack`);
      if (!existsSync(e)) { console.log(tier, lf, leaf, 'no east export'); continue; }
      const he = halves(e);
      const hl = existsSync(l) ? halves(l) : null;
      let use = i > 40;
      if (i === 40) use = !!hl && he.west >= 0.9 * hl.west && he.ground > 0;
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
