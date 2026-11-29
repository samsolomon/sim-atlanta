import { expect, it } from 'vitest';
import { axisStations, bankYields, type Bank } from './bank-breaklines';

const bank: Bank = { name: 'test', axis: [[0, 0], [0, 30], [10, 60]], top: -5, toe: 4, gaps: [[12, 24]] };
const box = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
// A cliff along x = 0 (then turning): high (y = 0) to the axis's left of travel, low (y = -8) beyond.
const offset = (x: number, z: number) => { let best = Infinity, o = 0; for (const q of axisStations(bank.axis)) { const d = Math.hypot(x - q.p[0], z - q.p[1]); if (d < best) { best = d; o = (x - q.p[0]) * q.n[0] + (z - q.p[1]) * q.n[1]; } } return o; };
const cliff = (x: number, z: number) => offset(x, z) < 0 ? 0 : -8;

it('steps evenly along a bank with normals turning smoothly at corners', () => {
  const st = axisStations(bank.axis);
  for (let i = 1; i < st.length; i++) expect(st[i].s - st[i - 1].s).toBeCloseTo(6, 9);
  for (const q of st) expect(Math.hypot(...q.n)).toBeCloseTo(1, 9);
  // Along +z the left normal is -x: positive offsets lie on the low side.
  expect(st[1].n[0]).toBeCloseTo(-1, 9);
  for (let i = 1; i < st.length; i++) expect(st[i].n[0] * st[i - 1].n[0] + st[i].n[1] * st[i - 1].n[1]).toBeGreaterThan(Math.cos(Math.PI / 8));
});

it('grades a cut to one plane from the plateau at the top edge to the trench at the toe', () => {
  const ys = bankYields([bank], cliff, box);
  expect(ys.length).toBeGreaterThan(20);
  for (const y of ys) {
    expect(y.grade).toBe(true);
    for (const [x, z] of y.ring) {
      const o = offset(x, z);
      if (Math.abs(o + 5) < 0.01) expect(y.floor(x, z)).toBeCloseTo(0, 6);
      if (Math.abs(o - 4) < 0.01) expect(y.floor(x, z)).toBeCloseTo(-8, 6);
    }
  }
  // Nothing in the gap, and the band fades out into it: at its edge the ground keeps its height.
  expect(ys.some(y => y.ring.every(([, z]) => z > 12 + 1e-9 && z < 24 - 1e-9))).toBe(false);
  const edge = ys.find(y => y.ring.some(([, z]) => Math.abs(z - 12) < 1e-6))!;
  const [ex, ez] = edge.ring.find(([, z]) => Math.abs(z - 12) < 1e-6)!;
  expect(edge.floor(ex, ez, -3.21)).toBeCloseTo(-3.21, 6);
  // Nothing where there is no cut.
  expect(bankYields([bank], () => 0, box)).toHaveLength(0);
  // Clipped to the carvable box.
  for (const y of bankYields([bank], cliff, { ...box, maxZ: 20 })) for (const [, z] of y.ring) expect(z).toBeLessThanOrEqual(20 + 1e-9);
});
