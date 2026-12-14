import { describe, expect, it } from 'vitest';
import { doyOf } from '../trees/species';
import { dormancyAt } from './dormancy';
import { azaleaBloom, crownBloom, freshness, hazeSky, parseSeason, SEASON_DAYS, sceneryDay, seasonChoice, summerDepth, summerHaze, winterLight, winterWood } from './season';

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

  it('has every flower open on 3 April, none outside spring, and no jump', () => {
    for (const bloom of [crownBloom, azaleaBloom]) for (const spread of [0, .5, 1]) {
      expect(bloom(doyOf(4, 3), spread)).toBeGreaterThan(.9);
      for (const [m, d] of [[1, 15], [2, 28], [6, 1], [11, 8]]) expect(bloom(doyOf(m, d), spread)).toBe(0);
      for (let d = 1; d <= 365; d++) expect(Math.abs(bloom(d % 365 + 1, spread) - bloom(d, spread))).toBeLessThan(.3);
    }
  });

  it('greens fade from fresh to summer without a step', () => {
    expect(freshness(doyOf(4, 30))).toBe(.65);
    for (const [m, d] of [[7, 14], [11, 8]]) expect(freshness(doyOf(m, d))).toBe(0);
    for (let d = 1; d < 365; d++) if (d > 100) expect(Math.abs(freshness(d + 1) - freshness(d))).toBeLessThan(.05);
  });

  it('deepens and hazes in summer only', () => {
    for (const f of [summerDepth, summerHaze]) {
      for (const [m, d] of [[1, 15], [4, 3], [11, 8]]) expect(f(doyOf(m, d))).toBe(0);
      expect(f(doyOf(7, 14))).toBeGreaterThan(.4);
      for (let d = 1; d <= 365; d++) expect(Math.abs(f(d % 365 + 1) - f(d))).toBeLessThan(.06);
    }
  });

  it('keeps the haze for clear and overcast skies, picked or reported', () => {
    // Picked Clear, then reported clear in thin visibility, partly cloudy and overcast.
    for (const [rain, snow, fog] of [[0, 0, 0], [0, 0, .6], [0, 0, .3], [0, 0, .15]]) expect(hazeSky(rain, snow, fog)).toBe(1);
    // Picked Rain, Storm and Fog; reported drizzle, fog and snow.
    for (const [rain, snow, fog] of [[.75, 0, .25], [1, 0, .4], [0, 0, .9], [.4, 0, .25], [0, 0, .8], [0, .7, .4]]) expect(hazeSky(rain, snow, fog)).toBe(0);
  });

  it('lets a chosen season dress the scenery whatever the date, and Auto follows it', () => {
    expect(sceneryDay(200)).toBe(200);
    seasonChoice.value = 'winter';
    expect(sceneryDay(200)).toBe(SEASON_DAYS.winter);
    seasonChoice.value = null;
    expect([parseSeason('spring'), parseSeason('auto'), parseSeason(null)]).toEqual(['spring', null, null]);
  });
});
