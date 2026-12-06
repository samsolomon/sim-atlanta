import { expect, it } from 'vitest';
import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import { Builder } from '../vignette/geom';
import { cascadeLevels, drawCascade } from './fourth-ward-park-cascade';

const s7 = { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -1300 };
const s6 = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };
const { head, foot, drain } = features.cascade;

it('stands at the mapped drain\'s coiled end and falls toward the bowl by the DEM drop', () => {
  const end = drain.at(-1)!;
  expect(Math.hypot(end[0] - head[0], end[1] - head[1])).toBeLessThan(2);
  expect(head[2] - foot[2]).toBeGreaterThan(6);
  expect(foot[1]).toBeLessThan(head[1]); // north, toward the water
});

it('steps down in three falls, whatever the ground under it does', () => {
  for (const ground of [() => -60, () => -46, () => null]) {
    const y = cascadeLevels(ground);
    expect(y).toHaveLength(4);
    for (let k = 0; k < 3; k++) expect(y[k] - y[k + 1]).toBeGreaterThanOrEqual(.6 - 1e-9);
    expect(y[3]).toBeCloseTo(foot[2], 5);
  }
});

it('draws only on the board that holds it', () => {
  const draw = (b: typeof s7) => { const m = new Builder(); drawCascade(b, () => -52, m); return m.pos.length; };
  expect(draw(s6)).toBe(0);
  expect(draw(s7)).toBeGreaterThan(0);
  expect(draw(s7) / 9).toBeLessThan(600);
});
