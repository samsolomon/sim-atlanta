import { describe, expect, it } from 'vitest';
import { sunPosition } from '../vignette/time';
import { fromWmo } from '../core/weather';
import { cloudVeil, overcastShare } from './cloud-veil';

const MORNING = sunPosition(new Date('2026-11-30T10:13:00-05:00')).elevation;
const COVERS = [0, 0.1, 0.25, 0.41, 0.5, 0.65, 0.75, 0.85, 0.95, 1];

describe('overcastShare', () => {
  it('grows with the sun, from a fifth at the horizon to three fifths at a high sun', () => {
    expect(overcastShare(-10)).toBeCloseTo(0.2, 10);
    expect(overcastShare(4)).toBeCloseTo(0.2, 10);
    expect(overcastShare(30)).toBeCloseTo(0.6, 10);
    expect(overcastShare(80)).toBeCloseTo(0.6, 10);
    for (let el = 5; el <= 30; el++) expect(overcastShare(el)).toBeGreaterThan(overcastShare(el - 1));
  });
});

describe('cloudVeil', () => {
  it('takes nothing from a cloudless sky and everything from a full one', () => {
    expect(cloudVeil(0, MORNING, 0, 0, 0)).toBe(0);
    expect(cloudVeil(1, MORNING, 0, 0, 0)).toBe(1);
  });

  it('keeps a mostly clear morning sunny', () => {
    // 2026-11-30 10:15, Open-Meteo: code 1, 41% cover (33% of it high cloud).
    const w = fromWmo(1, 41, 0, 19700, 50);
    expect(w.label).toBe('mostly clear');
    const veil = cloudVeil(w.cloud, MORNING, w.rain, 0, w.fog);
    expect(veil).toBeCloseTo(0.41 ** 2, 5);
    // City's sun is 1 - 0.85 * veil of the clear sun: at least 80% here, 65% before.
    expect(1 - 0.85 * veil).toBeGreaterThan(0.8);
  });

  it('is a ladder: more cover never means more sun', () => {
    for (const el of [-12, 0, 8, 12, MORNING, 80]) {
      const veils = COVERS.map(c => cloudVeil(c, el, 0, 0, 0));
      for (let i = 1; i < veils.length; i++) expect(veils[i]).toBeGreaterThan(veils[i - 1]);
    }
  });

  it('keeps the linear cover at night, twilight and low sun', () => {
    for (const el of [-30, -6, 0, 6]) for (const c of COVERS) expect(cloudVeil(c, el, 0, 0, 0)).toBe(c);
  });

  it('keeps the linear cover in rain, snow and fog', () => {
    for (const c of COVERS) {
      expect(cloudVeil(c, MORNING, 0.4, 0, 0.25)).toBe(c);
      expect(cloudVeil(c, MORNING, 0, 0.7, 0)).toBe(c);
      expect(cloudVeil(c, MORNING, 0, 0, 1)).toBe(c);
    }
  });
});
