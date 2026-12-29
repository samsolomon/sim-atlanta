import { createHash } from 'node:crypto';
import { tessellateSteps, vertexNormals } from '../terrain/surface-build';
import { expect, it } from 'vitest';
import { runSync } from '../core/slice';
import { CUTTING, cuttingYields, type BallastQuad } from '../terrain/cutting';
import { eastLandingYields, seatLandingEdges } from '../../../pipeline/prototypes/highway-four-ground/landing';

it('grades a long track cutting and merges flat ballast beds', () => {
  const quads: BallastQuad[] = [];
  for (let x = 10; x < 610; x += 2) quads.push([[x, 0, 32], [x, 0, 28], [x + 2, 0, 28], [x + 2, 0, 32]]);
  const inside = { minX: 5, maxX: 605, minZ: 5, maxZ: 195 };
  const cuts = cuttingYields([quads], () => 1, inside, CUTTING.width, false);
  expect(cuts.length).toBeGreaterThan(1000);
  const merged = cuttingYields([quads], () => 1, inside, CUTTING.width, true);
  expect(merged.some(y => y.ring.length === 4)).toBe(true);
});

it('seats the landing edges under a dense patch of ground', () => {
  // A dense patch inside the landing's window, and one landing face over it.
  const pos: number[] = [];
  for (let i = 0; i < 3000; i++) pos.push(1480 + i % 60, 300, -6290 + (i / 60) % 80);
  const faces = eastLandingYields([{ way: 38983384, points: [[1475, 290, -6295], [1540, 290, -6295], [1475, 290, -6200]] }]);
  runSync(seatLandingEdges(pos, faces));
  expect(pos.filter((y, i) => i % 3 === 1 && y < 300).length).toBeGreaterThan(500);
});

it('preserves the R16 terrain buffers through repeated cuts and grading', () => {
  const spec = { rows: 81, cols: 281, stepM: 10, sha256: '', sceneZeroNavd88M: 0,
    bounds: { minX: -1000, maxX: 1800, minZ: -6500, maxZ: -5700 } };
  const heights = new Float32Array(spec.rows * spec.cols).fill(12);
  const floors = eastLandingYields([{ way: 38983384, points: [[1475, 8, -6295], [1540, 9, -6295], [1475, 8, -6200]] }]);
  const mesh = runSync(tessellateSteps(spec, heights, 'low', [], undefined, floors));
  const pos = new Float32Array(mesh.pos);
  const hash = createHash('sha256');
  for (const a of [pos, new Float32Array(mesh.uv), vertexNormals(pos, mesh.indices), new Uint32Array(mesh.indices), mesh.starts])
    hash.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  expect(hash.digest('hex')).toBe('6521e09a6b1183586cb68ab1420fde3697c9a941f33e4b013f5347dd13a0673b');
});
