import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { boardBankYields } from './bank-breaklines';
import { patchStats, type GroundYield } from './surface-build';
import { decodePatch, encodePatch } from './ground-patch';

// A local carve rebuilds only the blocks its yields reach; it must draw exactly what a full rebuild
// draws: block by block, the same triangles in the same order, with the same normals.
const dir = new URL('../../../pipeline/prototypes/square-board/north-corner/', import.meta.url);
const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
const zero = m.vertical.sceneZeroNavd88M;
const banks = boardBankYields((x, z) => { const h = grid.sample(x, z); return h === null ? null : h - zero; }, m.bounds, m.stepM);
// A second, overlapping carve: a level pad across part of the bank and the street beside it.
const pad: GroundYield = { ring: [[1150, -712], [1170, -712], [1170, -692], [1150, -692]], floor: (_x, _z, y) => Math.min(y ?? -22, -23) };

function triangles(s: GroundSurface) {
  const g = s.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), idx = g.index!;
  const starts = (s as unknown as { starts: Uint32Array }).starts, out: { pos: number[]; nor: number[] }[][] = [];
  for (let k = 0; k + 1 < starts.length; k++) {
    const block: { pos: number[]; nor: number[] }[] = [];
    for (let t = starts[k]; t < starts[k + 1]; t += 3) {
      const vs = [0, 1, 2].map(j => idx.getX(t + j));
      block.push({ pos: vs.flatMap(v => [p.getX(v), p.getY(v), p.getZ(v)]), nor: vs.flatMap(v => [n.getX(v), n.getY(v), n.getZ(v)]) });
    }
    out.push(block);
  }
  return out;
}

describe('local carve', () => {
  afterEach(() => { GroundSurface.fullCarves = false; });
  for (const quality of ['low', 'high'] as const) it(`draws what a full rebuild draws, carve after carve (${quality})`, () => {
    expect(banks.length).toBeGreaterThan(10);
    const local = new GroundSurface(grid, quality);
    GroundSurface.fullCarves = true;
    const full = new GroundSurface(grid, quality);
    for (const step of [banks, [pad]]) {
      GroundSurface.fullCarves = false; local.carve(step);
      GroundSurface.fullCarves = true; full.carve(step);
      const a = triangles(local), b = triangles(full);
      expect(a.length).toBe(b.length);
      let compared = 0, worstP = 0, worstN = 0;
      const counts: string[] = [];
      for (let k = 0; k < a.length; k++) {
        if (a[k].length !== b[k].length) { counts.push(`block ${k}: ${a[k].length} vs ${b[k].length}`); continue; }
        for (let t = 0; t < a[k].length; t++, compared++) for (let j = 0; j < 9; j++) {
          worstP = Math.max(worstP, Math.abs(a[k][t].pos[j] - b[k][t].pos[j]));
          worstN = Math.max(worstN, Math.abs(a[k][t].nor[j] - b[k][t].nor[j]));
        }
      }
      expect(counts.slice(0, 5)).toEqual([]);
      // It was a local carve: re-cutting carved blocks leaves their old cut vertices in its arrays.
      if (step !== banks) expect(local.geometry.getAttribute('position').count).toBeGreaterThan(full.geometry.getAttribute('position').count);
      expect(compared).toBeGreaterThan(1000);
      expect(worstP).toBeLessThan(1e-4);
      expect(worstN).toBeLessThan(1e-4);
      // The two agree on what placement reads too.
      let worstS = 0;
      for (let x = 1100; x < 1220; x += 3.7) for (let z = -780; z < -600; z += 4.1) {
        const p = local.sampleScene(x, z), q = full.sampleScene(x, z);
        worstS = Math.max(worstS, p === null || q === null ? (p === q ? 0 : Infinity) : Math.abs(p - q));
      }
      expect(worstS).toBeLessThan(1e-4);
    }
  }, 60_000);

  for (const quality of ['low', 'high'] as const) it(`takes a pipeline patch as built: the same surface as clipping (${quality})`, () => {
    const clipped = new GroundSurface(grid, quality);
    clipped.carve(banks);
    const bytes = encodePatch(new GroundSurface(grid, quality).capturePatch(banks), banks);
    const patch = decodePatch(bytes, banks)!;
    expect(patch).not.toBeNull();
    // A patch made for other yields is refused whole.
    expect(decodePatch(bytes, banks.slice(1))).toBeNull();
    const before = { ...patchStats };
    const patched = new GroundSurface(grid, quality);
    patched.carve(banks, patch);
    expect(patchStats.adopted - before.adopted).toBe(patch.blocks.size);
    expect(patchStats.fallbacks - before.fallbacks).toBe(0);
    const a = triangles(patched), b = triangles(clipped);
    let worstP = 0, worstN = 0, compared = 0;
    const counts: string[] = [];
    for (let k = 0; k < a.length; k++) {
      if (a[k].length !== b[k].length) { counts.push(`block ${k}: ${a[k].length} vs ${b[k].length}`); continue; }
      for (let t = 0; t < a[k].length; t++, compared++) for (let j = 0; j < 9; j++) {
        worstP = Math.max(worstP, Math.abs(a[k][t].pos[j] - b[k][t].pos[j]));
        const dn = Math.abs(a[k][t].nor[j] - b[k][t].nor[j]);
        worstN = Math.max(worstN, dn);
      }
    }
    expect(counts.slice(0, 5)).toEqual([]);
    expect(compared).toBeGreaterThan(1000);
    expect(worstP).toBeLessThan(1e-4);
    expect(worstN).toBeLessThan(1e-4);
    console.log('patch bytes', quality, bytes.length, 'blocks', patch.blocks.size);
  }, 60_000);
});
