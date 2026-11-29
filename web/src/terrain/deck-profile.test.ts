import { expect, it } from 'vitest';
import { smoothDeckProfile } from './transport';

// Bridge kit (road kit, bridges): an inferred deck's profile never drops below what it must clear,
// keeps its ends, and on a single crest has no dip (Sam's F2 and W1).
it('keeps a smoothed deck profile above its clearance with its ends, and a single crest without a dip', () => {
  const need: [number, number][] = [[0, 0], [10, 6], [20, 9], [30, 10], [40, 9], [50, 6], [60, 0]];
  const out = smoothDeckProfile(need);
  out.forEach(([, y], i) => expect(y).toBeGreaterThanOrEqual(need[i][1] - 1e-9));
  for (let i = 1; i + 1 < out.length; i++) {
    const [a, b, c] = [out[i - 1], out[i], out[i + 1]];
    expect(b[1]).toBeGreaterThanOrEqual(a[1] + (c[1] - a[1]) * (b[0] - a[0]) / (c[0] - a[0]) - 1e-9);
  }
  expect(out[0][1]).toBe(0);
  expect(out.at(-1)![1]).toBe(0);
});
