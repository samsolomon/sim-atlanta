import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { weldNormals } from './surface-build';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { CUT_SITES, siteCutYields } from './bank-breaklines';
import { patchCity, patchDir } from './ground-patch.node';

const unit = (a: number, b: number, c: number) => { const l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; };
const tilt = (deg: number) => unit(Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180), 0);
const angle = (n: ArrayLike<number>, i: number, m: ArrayLike<number>, j: number) =>
  Math.acos(Math.min(1, n[3 * i] * m[3 * j] + n[3 * i + 1] * m[3 * j + 1] + n[3 * i + 2] * m[3 * j + 2])) * 180 / Math.PI;

it('welds clip seams within 35° and never across a crease', () => {
  // Vertices 0 and 1 share a point (a seam inside one surface, 20° apart); 2 and 3 share another
  // (a crease, 50° apart).
  const pos = [0, 0, 0, 0, 0, 0, 5, 0, 0, 5, 0, 0];
  const raw = new Float32Array([...tilt(0), ...tilt(20), ...tilt(0), ...tilt(50)]);
  const out = weldNormals(pos, raw, [0, 1, 2, 3], [0, 4], [0]);
  expect(angle(out, 0, out, 1)).toBeLessThan(0.05);
  expect(angle(out, 0, raw, 0)).toBeCloseTo(10, 1);
  expect(angle(out, 2, raw, 2)).toBeLessThan(0.05);
  expect(angle(out, 3, raw, 3)).toBeLessThan(0.05);
});

const dir = patchDir('north-corner');
it.skipIf(!CUT_SITES['north-corner'] || !existsSync(new URL('ground.json', dir)))('welds the cut sites\' seams and moves no normal past 35°', () => {
  const m = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const grid = new GroundGrid(m, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const ground = (x: number, z: number) => { const h = grid.sample(x, z); return h === null ? null : h - m.vertical.sceneZeroNavd88M; };
  const s = new GroundSurface(grid, 'high');
  s.carve(siteCutYields('north-corner', ground, m.bounds, m.stepM, patchCity('north-corner')));
  const raw = (s as unknown as { carveState: { rawNormal: Float32Array } }).carveState.rawNormal, n = s.geometry.getAttribute('normal').array;
  let welded = 0, worst = 0;
  for (let i = 0; i < n.length / 3; i++) { if (!raw[3 * i] && !raw[3 * i + 1] && !raw[3 * i + 2]) continue; const a = angle(n, i, raw, i); worst = Math.max(worst, a); if (a > 0.5) welded++; }
  expect(welded).toBeGreaterThan(100);
  expect(worst).toBeLessThanOrEqual(35);
}, 120_000);
