import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { CUT_SITES, siteCutYields } from './bank-breaklines';
import { ribbons, sectionAt } from './connector-corridor';
import { patchCity, patchDir } from './ground-patch.node';

// Release 25 regression (#769, 2026-11-30): at the 150 m orbit the cut sites lifted and creased the
// at-grade Connector lanes (painted on the ground) and stood walls metres high on the banks.
const staged = Object.keys(CUT_SITES).every(a => existsSync(new URL('ground.json', patchDir(a))));
describe.skipIf(!staged).each(Object.keys(CUT_SITES))('the cut sites in %s', area => {
  const dir = patchDir(area);
  const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const ground = (x: number, z: number) => { const h = grid.sample(x, z); return h === null ? null : h - m.vertical.sceneZeroNavd88M; };
  const yields = siteCutYields(area, ground, m.bounds, m.stepM, patchCity(area));
  const plain = new GroundSurface(grid, 'high'), cut = new GroundSurface(grid, 'high');
  cut.carve(yields);

  it('never move the ground under an at-grade Connector lane', () => {
    expect(yields.length).toBeGreaterThan(0);
    const moved: string[] = [];
    for (const r of ribbons) if (r.kind === 'ground') for (let s = 0; s <= r.line.length; s += 1) {
      const row = sectionAt(r, s);
      for (const f of [0.02, 0.25, 0.5, 0.75, 0.98]) {
        const x = row.inner[0] + (row.outer[0] - row.inner[0]) * f, z = row.inner[1] + (row.outer[1] - row.inner[1]) * f;
        const a = plain.sampleScene(x, z), b = cut.sampleScene(x, z);
        if (a !== null && b !== null && Math.abs(b - a) > 0.06) moved.push(`${r.key} ${x.toFixed(1)},${z.toFixed(1)} ${(b - a).toFixed(2)}`);
      }
    }
    expect(moved.slice(0, 5)).toEqual([]);
  });

  it('stand no skirt over half a metre', () => {
    const p = cut.geometry.getAttribute('position'), idx = cut.geometry.index!, tall: string[] = [];
    for (let t = 0; t < idx.count / 3; t++) {
      const P = [0, 1, 2].map(k => { const i = idx.getX(3 * t + k); return [p.getX(i), p.getY(i), p.getZ(i)]; });
      // A skirt: a vertical edge (two corners at one point in plan) with its third corner elsewhere.
      for (const [i, j, o] of [[0, 1, 2], [1, 2, 0], [0, 2, 1]])
        if (Math.hypot(P[i][0] - P[j][0], P[i][2] - P[j][2]) < 1e-4 && Math.hypot(P[o][0] - P[i][0], P[o][2] - P[i][2]) > 0.01 && Math.abs(P[i][1] - P[j][1]) > 0.55)
          tall.push(`${P[i][0].toFixed(1)},${P[i][2].toFixed(1)} ${Math.abs(P[i][1] - P[j][1]).toFixed(2)} m`);
    }
    expect(tall.slice(0, 5)).toEqual([]);
  });
});
