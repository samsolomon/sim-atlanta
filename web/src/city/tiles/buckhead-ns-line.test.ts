import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { drawBuckheadNsFar, drawBuckheadNsLine, nsFarSections, nsRoute } from './buckhead-ns-line';

it('carries the two mapped mains from R16 to the east plane at a steady grade', () => {
  expect(nsRoute.map(route => route.points[0].slice(0, 2))).toEqual([[1395.94, -6500], [1391.18, -6500]]);
  for (const { points } of nsRoute) {
    expect(points.at(-1)![0]).toBe(3500);
    for (let i = 1; i < points.length; i++) {
      const [x,z,y] = points[i - 1], [u,v,h] = points[i];
      expect(v).toBeLessThan(z);
      expect(Math.abs(h-y)/Math.hypot(u-x,v-z)).toBeLessThan(.0241);
    }
  }
});

it('fits the approved Low corridor charge and leaves both board seams open', () => {
  const body = new Builder();
  drawBuckheadNsFar(body);
  expect(body.pos.length / 9).toBe(290);
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
  expect(nsFarSections().at(-1)![1]).toBeCloseTo(-10396.814, 4);
});

it('submits the High route inside the geometry allowance', () => {
  const body = new Builder();
  drawBuckheadNsLine(body, () => null, () => false);
  expect(body.pos.length / 9).toBeLessThanOrEqual(9000);
  expect(body.pos.every(Number.isFinite)).toBe(true);
  expect(body.pos.filter((_, i) => i % 3 === 0)).toContain(3500);
});
