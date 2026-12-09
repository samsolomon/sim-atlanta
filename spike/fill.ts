/**
 * Tile spike 0b (throwaway): fill the parts of real leaves that today's board and the east rows never
 * built, so the part one and K sweep stills have no harness holes outside today's footprint.
 * Run from web/ after splice.ts: node <vite-node> ../spike/fill.ts [--apply]
 *
 * - Gaps are found from the level 0 ground (8 × 8 cells of 100 m). Leaves with fewer than 8 empty cells
 *   are left alone (ponds and similar, which are real).
 * - Today's gaps: leaf row j 41 south of z 1100 (where the board ends), column 40 east of x 1800 at
 *   j 37–41 (east rows S6–S11, which straddle leaf rows, were never exported), and column 42 east of
 *   x 3500 at j 32–36 (where the east rows end).
 * - Each gap takes the content of the leaf's pattern sample (the same seeded choice the bake makes for a
 *   sample leaf there), clipped to the gap: triangles that touch the gap, instances inside it, and the
 *   sample's maps clipped to the gap rectangles, painted after the leaf's own maps.
 * - Levels 0 and 1; levels 2–5 of a filled leaf then come from its filled level 1.
 * Idempotent: a filled leaf has no gaps left. Without --apply it only reports.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode, encode, type DecodedPack, type MergedDraw } from '../web/src/city/tile-spike/merge';
import { ARRAYS } from '../web/src/city/tile-spike/pack';

const RAW = new URL('../web/public/spike/raw/', import.meta.url).pathname;
const CFG = JSON.parse(readFileSync(new URL('./spike.json', import.meta.url), 'utf8')) as { samples: Record<string, string>; mix: [string, number][] };
const apply = process.argv.includes('--apply');
const DIV: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };
const N = 8, CELL = 800 / N, MIN_CELLS = 8;
type Rect = [number, number, number, number];
type TA = MergedDraw['attrs'][string];

const load = (f: string) => { const b = readFileSync(f); return decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const posFn = (d: DecodedPack['draws'][number]) => {
  const s = d.spec.attrs.position, a = d.attrs.position, m = d.spec.matrix, div = s.norm ? DIV[s.type] ?? 1 : 1;
  return (i: number): [number, number] => { const px = a[i * s.size] / div, py = a[i * s.size + 1] / div, pz = s.size > 2 ? a[i * s.size + 2] / div : 0; return [m[0] * px + m[4] * py + m[8] * pz + m[12], m[2] * px + m[6] * py + m[10] * pz + m[14]]; };
};
const triCount = (d: DecodedPack['draws'][number]) => (d.index ? d.index.length : d.attrs.position.length / d.spec.attrs.position.size) / 3;
const triVerts = (d: DecodedPack['draws'][number], t: number) => d.index ? [d.index[t * 3], d.index[t * 3 + 1], d.index[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];

/** Which 100 m cells of a leaf pack have no ground (every one of 3 × 3 sample points outside all ground triangles). */
function emptyCells(p: DecodedPack): boolean[] {
  const pts: [number, number][] = [];
  for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) for (const a of [0.2, 0.5, 0.8]) for (const c of [0.2, 0.5, 0.8]) pts.push([(cx + a) * CELL, (cz + c) * CELL]);
  const hit = new Uint8Array(pts.length);
  for (const d of p.draws) {
    if (d.spec.role !== 'ground') continue;
    const xz = posFn(d);
    for (let t = 0; t < triCount(d); t++) {
      const [A, B, C] = triVerts(d, t).map(xz);
      const x0 = Math.min(A[0], B[0], C[0]), x1 = Math.max(A[0], B[0], C[0]), z0 = Math.min(A[1], B[1], C[1]), z1 = Math.max(A[1], B[1], C[1]);
      const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (Math.abs(den) < 1e-9) continue;
      for (let k = 0; k < pts.length; k++) {
        if (hit[k]) continue;
        const [x, z] = pts[k];
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const l1 = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (z - C[1])) / den;
        const l2 = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (z - C[1])) / den;
        if (l1 >= -1e-6 && l2 >= -1e-6 && 1 - l1 - l2 >= -1e-6) hit[k] = 1;
      }
    }
  }
  const out: boolean[] = [];
  for (let c = 0; c < N * N; c++) { let any = false; for (let q = 0; q < 9; q++) if (hit[c * 9 + q]) any = true; out.push(!any); }
  return out;
}

/** Empty cells as rectangles: runs along each row, merged down while the run repeats. */
function rects(empty: boolean[]): Rect[] {
  const runs: { x0: number; x1: number; z0: number; z1: number }[] = [];
  for (let cz = 0; cz < N; cz++) {
    let cx = 0;
    while (cx < N) {
      if (!empty[cz * N + cx]) { cx++; continue; }
      let e = cx; while (e < N && empty[cz * N + e]) e++;
      const prev = runs.find(r => r.x0 === cx && r.x1 === e && r.z1 === cz);
      if (prev) prev.z1 = cz + 1; else runs.push({ x0: cx, x1: e, z0: cz, z1: cz + 1 });
      cx = e;
    }
  }
  return runs.map(r => [r.x0 * CELL, r.z0 * CELL, r.x1 * CELL, r.z1 * CELL]);
}

/** The draws of a pack that touch any of the rectangles (triangles by bounds, instances by position). */
function within(p: DecodedPack, rs: Rect[]): MergedDraw[] {
  const out: MergedDraw[] = [];
  const touches = (x0: number, z0: number, x1: number, z1: number) => rs.some(r => x1 > r[0] && x0 < r[2] && z1 > r[1] && z0 < r[3]);
  for (const d of p.draws) {
    const m = d.spec.matrix;
    if (d.inst) {
      const ks: number[] = [];
      for (let k = 0; k < d.spec.inst!.count; k++) {
        const im = d.inst.matrix, lx = im[k * 16 + 12], ly = im[k * 16 + 13], lz = im[k * 16 + 14];
        const wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12], wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
        if (rs.some(r => wx >= r[0] && wx < r[2] && wz >= r[1] && wz < r[3])) ks.push(k);
      }
      if (!ks.length) continue;
      const mat = new Float32Array(ks.length * 16), col = d.inst.color ? new Float32Array(ks.length * 3) : undefined;
      ks.forEach((k, o) => { mat.set(d.inst!.matrix.subarray(k * 16, k * 16 + 16), o * 16); if (col) col.set(d.inst!.color!.subarray(k * 3, k * 3 + 3), o * 3); });
      out.push({ spec: { ...d.spec, glow: undefined, quarters: undefined, inst: { ...d.spec.inst!, count: ks.length } }, attrs: d.attrs, index: d.index, inst: { matrix: mat, color: col }, quarters: [] });
      continue;
    }
    const xz = posFn(d), nt = triCount(d);
    const remap = new Map<number, number>(), order: number[] = [], I: number[] = [];
    for (let t = 0; t < nt; t++) {
      const v = triVerts(d, t), P = v.map(xz);
      if (!touches(Math.min(P[0][0], P[1][0], P[2][0]), Math.min(P[0][1], P[1][1], P[2][1]), Math.max(P[0][0], P[1][0], P[2][0]), Math.max(P[0][1], P[1][1], P[2][1]))) continue;
      for (const i of v) { let r = remap.get(i); if (r === undefined) { r = order.length; remap.set(i, r); order.push(i); } I.push(r); }
    }
    if (!I.length) continue;
    const attrs: Record<string, TA> = {};
    for (const [k, v] of Object.entries(d.attrs)) { const sz = d.spec.attrs[k].size, C = ARRAYS[d.spec.attrs[k].type] as unknown as new (n: number) => TA; const o = new C(order.length * sz); order.forEach((i, n) => { for (let c = 0; c < sz; c++) o[n * sz + c] = v[i * sz + c]; }); attrs[k] = o; }
    const idx = order.length > 65535 ? new Uint32Array(I) : new Uint16Array(I);
    const whole = I.length === nt * 3;
    out.push({ spec: { ...d.spec, glow: whole ? d.spec.glow : undefined, quarters: undefined, index: { type: idx instanceof Uint32Array ? 'Uint32' : 'Uint16', blob: { off: 0, len: 0 } }, tris: I.length / 3 }, attrs, index: idx, quarters: [] });
  }
  return out;
}

/** All of a pack's draws, as merged draws (no clip). */
const whole = (p: DecodedPack): MergedDraw[] => p.draws.map(d => ({ spec: { ...d.spec, quarters: undefined }, attrs: d.attrs, index: d.index, inst: d.inst, quarters: [] }));

/** The leaf's maps as placements: its own placed maps if it has them, else its single map and light map. */
function placements(p: DecodedPack, clip?: Rect): NonNullable<DecodedPack['maps']> {
  if (p.maps?.length) return p.maps.map(m => clip ? { ...m, clip: m.clip ? [Math.max(m.clip[0], clip[0]), Math.max(m.clip[1], clip[1]), Math.min(m.clip[2], clip[2]), Math.min(m.clip[3], clip[3])] as Rect : clip } : m);
  const out: NonNullable<DecodedPack['maps']> = [];
  if (p.map && p.header.map) out.push({ bytes: p.map, mime: p.header.map.mime, px: p.header.map.px, dx: 0, dz: 0, kind: 'map', ...(clip ? { clip } : {}) });
  if (p.lm && p.header.lm) out.push({ bytes: p.lm, mime: p.header.lm.mime, px: p.header.lm.px, dx: 0, dz: 0, kind: 'lm', ...(clip ? { clip } : {}) });
  return out;
}

// The bake's seeded 8 × 8 sample pattern (same seed, mix and order as spike/bake.ts).
let seed = 12345;
const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const total = CFG.mix.reduce((s, [, w]) => s + w, 0);
const pattern: string[] = [];
for (let k = 0; k < 64; k++) {
  let x = rand() * total, pick = CFG.mix[0][0];
  for (const [name, w] of CFG.mix) { if ((x -= w) < 0) { pick = name; break; } }
  pattern.push(CFG.samples[pick].replace(',', '_'));
}

for (const tier of ['low', 'high']) {
  const dir0 = join(RAW, tier, 'l0');
  // Samples must be whole, or their gaps would be copied.
  for (const s of new Set(pattern)) { const e = emptyCells(load(join(dir0, `${s}.pack`))).filter(Boolean).length; if (e) console.log(tier, `sample ${s} has ${e} empty cells: pick a whole leaf in spike.json`); }
  for (const f of readdirSync(dir0).sort()) {
    if (!f.endsWith('.pack')) continue;
    const leaf = f.replace('.pack', ''), [i, j] = leaf.split('_').map(Number);
    const empty = emptyCells(load(join(dir0, f)));
    const n = empty.filter(Boolean).length;
    if (n < MIN_CELLS) continue;
    const rs = rects(empty), sample = pattern[(i % 8) * 8 + (j % 8)];
    console.log(tier, leaf, `${n}/64 empty cells in`, rs.map(r => r.join(',')).join(' + '), '← sample', sample);
    for (const lf of ['l0', 'l1']) {
      const own = load(join(RAW, tier, lf, f)), smp = load(join(RAW, tier, lf, `${sample}.pack`));
      const draws = [...whole(own), ...within(smp, rs)];
      const maps = [...placements(own), ...rs.flatMap(r => placements(smp, r))];
      const y: [number, number] = [Math.min(own.header.y[0], smp.header.y[0]), Math.max(own.header.y[1], smp.header.y[1])];
      const bytes = encode(`${i},${j}`, lf === 'l0' ? 0 : 1, tier as 'low' | 'high', draws, y, undefined, undefined, maps);
      console.log('   ', lf, `${own.draws.length} + ${draws.length - own.draws.length} draws, ${maps.length} map placements`);
      if (apply) writeFileSync(join(RAW, tier, lf, f), bytes);
    }
    if (apply) for (const c of ['l2', 'l3', 'l4', 'l5']) { mkdirSync(join(RAW, tier, c), { recursive: true }); copyFileSync(join(RAW, tier, 'l1', f), join(RAW, tier, c, f)); }
  }
}
