import { expect, it } from 'vitest';
import { runSync } from '../core/slice';
import { CUTTING, cuttingYields, type BallastQuad } from '../terrain/cutting';
import { Builder, rng } from '../vignette/geom';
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

it('gives a builder the normals three computes, bit for bit', () => {
  const random = rng(5), b = new Builder();
  const p = () => [random() * 900 - 450, random() * 40, random() * 900 - 6000];
  for (let i = 0; i < 4000; i++) b.tri(p(), p(), p(), '#fff');
  const same = [1, 2, 3];
  b.tri(same, same, same, '#fff');
  const g = b.geometry(), own = g.getAttribute('normal').array as Float32Array;
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  expect(Buffer.from(own.buffer).equals(Buffer.from((g.getAttribute('normal').array as Float32Array).buffer))).toBe(true);
});

it('seats the landing edges under a dense patch of ground', () => {
  // A dense patch inside the landing's window, and one landing face over it.
  const pos: number[] = [];
  for (let i = 0; i < 3000; i++) pos.push(1480 + i % 60, 300, -6290 + (i / 60) % 80);
  const faces = eastLandingYields([{ way: 38983384, points: [[1475, 290, -6295], [1540, 290, -6295], [1475, 290, -6200]] }]);
  runSync(seatLandingEdges(pos, faces));
  expect(pos.filter((y, i) => i % 3 === 1 && y < 300).length).toBeGreaterThan(500);
});
