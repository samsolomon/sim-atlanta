/**
 * Tile spike 0b (throwaway): ground coverage per real leaf, so harness holes show offline.
 * For each leaf form (default l0, both tiers) it rasterises the ground draws' triangles (xz) onto an
 * 8 × 8 grid of 100 m cells and prints leaves where any cell has no ground, with a map of the gaps.
 * Run from web/: node <vite-node> ../spike/coverage.ts [form]
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decode } from '../web/src/city/tile-spike/merge';

const RAW = new URL('../web/public/spike/raw/', import.meta.url).pathname;
const form = process.argv[2] ?? 'l0';
const DIV: Record<string, number> = { Int16: 32767, Uint16: 65535, Int8: 127, Uint8: 255 };
const N = 8, CELL = 800 / N;

for (const tier of ['low', 'high']) {
  const dir = join(RAW, tier, form);
  if (!existsSync(dir)) { console.log(tier, form, 'missing'); continue; }
  const bad: string[] = [];
  let n = 0;
  for (const f of readdirSync(dir).sort()) {
    if (!/\.pack$/.test(f)) continue;
    n++;
    const b = readFileSync(join(dir, f));
    const p = decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    // Sample each cell at 3 × 3 points; a cell counts as covered when every point is inside a ground triangle.
    const pts: [number, number][] = [];
    for (let cz = 0; cz < N; cz++) for (let cx = 0; cx < N; cx++) for (const a of [0.2, 0.5, 0.8]) for (const c of [0.2, 0.5, 0.8]) pts.push([(cx + a) * CELL, (cz + c) * CELL]);
    const hit = new Uint8Array(pts.length);
    for (const d of p.draws) {
      if (d.spec.role !== 'ground') continue;
      const s = d.spec.attrs.position, a = d.attrs.position, m = d.spec.matrix, div = s.norm ? DIV[s.type] ?? 1 : 1;
      const xz = (i: number): [number, number] => { const px = a[i * s.size] / div, py = a[i * s.size + 1] / div, pz = s.size > 2 ? a[i * s.size + 2] / div : 0; return [m[0] * px + m[4] * py + m[8] * pz + m[12], m[2] * px + m[6] * py + m[10] * pz + m[14]]; };
      const nt = (d.index ? d.index.length : a.length / s.size) / 3;
      for (let t = 0; t < nt; t++) {
        const v = d.index ? [d.index[t * 3], d.index[t * 3 + 1], d.index[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2];
        const [A, B, C] = v.map(xz);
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
    let empty = 0; const rows: string[] = [];
    for (let cz = 0; cz < N; cz++) {
      let r = '';
      for (let cx = 0; cx < N; cx++) { let all = true; for (let q = 0; q < 9; q++) if (!hit[(cz * N + cx) * 9 + q]) all = false; r += all ? '#' : '.'; if (!all) empty++; }
      rows.push(r);
    }
    if (empty) bad.push(`${f} ${empty}/64 cells without ground: ${rows.join('|')}`);
  }
  console.log(`${tier} ${form}: ${n} leaves, ${bad.length} with gaps (cell 100 m, x → right, z ↓ per row)`);
  for (const l of bad) console.log('  ' + l);
}
