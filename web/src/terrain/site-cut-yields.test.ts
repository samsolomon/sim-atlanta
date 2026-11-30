import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { GroundGrid } from './grid';
import { boardCutYields, CUT_SITES, siteCutYields } from './bank-breaklines';
import { patchCity, patchDir } from './ground-patch.node';
import { decodePatch } from './ground-patch';
import { yieldPrint } from './ground-bake';
import type { GroundYield } from './surface-build';

// siteCutYields works only near its sites (boot cost): the whole banks it keeps must be the board's
// own, and the staged patches must still be the ones made for its yields.
// Staged by pnpm data (data:grade); skipped without them, as the other data tests are (CI requires them).
const staged = Object.keys(CUT_SITES).every(a => ['low', 'high'].every(q => existsSync(new URL(`ground-patch-${q}.bin.gz`, patchDir(a)))));
it.skipIf(!staged)('keeps the board-wide cut yields at each site, and the staged patches accept them', () => {
  for (const [area, sites] of Object.entries(CUT_SITES)) {
    const dir = patchDir(area);
    const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
    const ground = (x: number, z: number) => { const h = grid.sample(x, z); return h === null ? null : h - m.vertical.sceneZeroNavd88M; };
    const city = patchCity(area);
    // Whole banks reaching a site, from the board-wide set and from the focused one: the same.
    const banks = (all: readonly GroundYield[]) => {
      const reach = new Set(all.filter(y => {
        const cx = y.ring.reduce((a, p) => a + p[0], 0) / y.ring.length, cz = y.ring.reduce((a, p) => a + p[1], 0) / y.ring.length;
        return sites.some(s => Math.hypot(cx - s.at[0], cz - s.at[1]) < s.reachM);
      }).map(y => y.group));
      return all.filter(y => reach.has(y.group));
    };
    const kept = banks(boardCutYields(ground, m.bounds, m.stepM, city)), focused = banks(boardCutYields(ground, m.bounds, m.stepM, city, sites));
    expect(focused.length, area).toBe(kept.length);
    expect(yieldPrint(focused), area).toBe(yieldPrint(kept));
    const yields = siteCutYields(area, ground, m.bounds, m.stepM, city);
    expect(yields.length, area).toBe(kept.length);
    for (const q of ['low', 'high'] as const)
      expect(decodePatch(new Uint8Array(gunzipSync(readFileSync(new URL(`ground-patch-${q}.bin.gz`, dir)))), yields), `${area} ${q}: staged patch is stale, run pnpm data:grade`).not.toBeNull();
  }
}, 300_000);

