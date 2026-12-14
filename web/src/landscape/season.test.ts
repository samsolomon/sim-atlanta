import { describe, expect, it } from 'vitest';
import { doyOf } from '../trees/species';
import { dormancyAt } from './dormancy';
import { winterLight, winterWood } from './season';

const CURVES = { winterLight, winterWood, dormancyAt };

describe('season curves', () => {
  it('leaves the autumn control date and summer alone', () => {
    for (const f of [winterLight, dormancyAt]) for (const [m, d] of [[7, 14], [9, 30], [11, 8]]) expect(f(doyOf(m, d))).toBe(0);
    expect(winterWood(doyOf(7, 14))).toBe(0);
  });

  it('holds winter from mid December to mid February', () => {
    for (const f of Object.values(CURVES)) for (const [m, d] of [[12, 14], [1, 15], [2, 14]]) expect(f(doyOf(m, d))).toBe(1);
  });

  it('never jumps between two days, New Year included', () => {
    for (const f of Object.values(CURVES)) for (let d = 1; d <= 365; d++) expect(Math.abs(f(d % 365 + 1) - f(d))).toBeLessThan(.07);
  });
});
