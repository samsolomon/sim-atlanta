import { describe, expect, it } from 'vitest';
import { doyOf } from '../trees/species';
import { dormancyAt } from './dormancy';

describe('dormant lawns', () => {
  it('leaves summer alone and holds straw through midwinter', () => {
    for (const [m, d] of [[5, 15], [7, 1], [9, 30], [10, 15]]) expect(dormancyAt(doyOf(m, d))).toBe(0);
    for (const [m, d] of [[12, 14], [1, 1], [1, 15], [2, 15]]) expect(dormancyAt(doyOf(m, d))).toBe(1);
  });

  it('browns and greens up day by day, with no jump at any date', () => {
    for (let d = 1; d <= 366; d++) expect(Math.abs(dormancyAt(d % 365 + 1) - dormancyAt((d - 1) % 365 + 1))).toBeLessThan(.06);
  });
});
