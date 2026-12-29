import { FAR_CROWN_SHADES, farCrown, farCrownDay } from './far-crown';
import { describe, expect, it } from 'vitest';
import { doyOf } from '../trees/species';
import { dormancyAt, SHEET_KEEP } from './dormancy';

describe('dormant lawns', () => {
  it('leaves summer alone and holds straw through midwinter', () => {
    for (const [m, d] of [[5, 15], [7, 1], [9, 30], [10, 15]]) expect(dormancyAt(doyOf(m, d))).toBe(0);
    for (const [m, d] of [[12, 14], [1, 1], [1, 15], [2, 15]]) expect(dormancyAt(doyOf(m, d))).toBe(1);
  });

  it('browns and greens up day by day, with no jump at any date', () => {
    for (let d = 1; d <= 366; d++) expect(Math.abs(dormancyAt(d % 365 + 1) - dormancyAt((d - 1) % 365 + 1))).toBeLessThan(.06);
  });
});

it('keeps only the winter evergreen crowns green on strip sheets, by colour', () => {
  const linear = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  };
  let kept = 0, browned = 0;
  for (let doy = 1; doy <= 365; doy++) {
    if (!dormancyAt(doy)) continue;
    const day = farCrownDay(doy);
    for (let i = 0; i < 200; i++) for (let shade = 0; shade < FAR_CROWN_SHADES; shade++) {
      const crown = farCrown(i / 200, day, shade);
      if (crown.managed) { kept++; expect(linear(crown.colour)).toBeLessThanOrEqual(SHEET_KEEP[0]); }
      else { browned++; expect(linear(crown.colour), `day ${doy} ${crown.colour}`).toBeGreaterThanOrEqual(SHEET_KEEP[1]); }
    }
  }
  expect(kept).toBeGreaterThan(0);
  expect(browned).toBeGreaterThan(0);
});
