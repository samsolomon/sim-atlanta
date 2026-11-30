import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sunPosition } from '../vignette/time';
import { fromWmo } from '../core/weather';
import { applyCloud, cloudVeil, overcastShare } from './cloud-veil';

const MORNING = sunPosition(new Date('2026-11-30T10:13:00-05:00')).elevation;
const COVERS = [0, 0.1, 0.25, 0.41, 0.5, 0.65, 0.75, 0.85, 0.95, 1];

/** City's lights for a clear sky, then the cloud applied to them. */
function lit(cloud: number, el: number, day: number, rain = 0, fog = 0) {
  const sun = new THREE.DirectionalLight('#fff1da', 2.9), hemi = new THREE.HemisphereLight('#e4ecf7', '#a48d72', 1.5);
  const bg = new THREE.Color('#e7e2d8');
  const C = (x: string) => new THREE.Color(x);
  const pal = { greySun: C('#e8ecf0'), greySky: C('#cfd4da'), greyBg: C('#c6c8c9'), greyBgNight: C('#1e2229'),
    overcastSky: C('#f4f5f2'), overcastGround: C('#c4bdb0'), overcastHaze: C('#e2e5e6') };
  const dry = applyCloud({ sun, hemi, bg }, pal, { cloud, rain, snow: 0, fog }, el, day);
  return { sun: sun.intensity, fill: hemi.intensity, sky: hemi.color.getHexString(), bg: bg.getHexString(), dry };
}

describe('applyCloud', () => {
  it('keeps a mostly clear morning sunny', () => {
    // 2026-11-30 10:15, Open-Meteo: code 1, 41% cover (33% of it high cloud). 65% of clear before.
    expect(lit(0.41, MORNING, 1).sun / lit(0, MORNING, 1).sun).toBeCloseTo(1 - 0.85 * 0.41 ** 2, 5);
  });

  it('changes nothing under a cloudless sky', () => {
    expect(lit(0, MORNING, 1)).toEqual({ sun: 2.9, fill: 1.5, sky: 'e4ecf7', bg: 'e7e2d8', dry: 1 });
  });

  it('gives overcast only part of its extra sky fill, less at a low sun', () => {
    // 1.5 clear + 0.25 for the cover + 0.4 x the share; the full share (2.15) outshone clear skies.
    expect(lit(1, 80, 1).fill).toBeCloseTo(1.75 + 0.4 * 0.6, 5);
    expect(lit(1, 4, 1).fill).toBeCloseTo(1.75 + 0.4 * 0.2, 5);
  });

  it('keeps night as it was: linear cover and no daylight fill', () => {
    for (const c of [0.41, 1]) {
      const night = lit(c, -30, 0);
      expect(night.sun).toBeCloseTo(2.9 * (1 - 0.85 * c), 5);
      expect(night.fill).toBe(1.5);
      expect(night.sky).toBe('e4ecf7');
    }
  });

  it('reports rain as not dry and gives it no overcast fill', () => {
    const rain = lit(1, MORNING, 1, 0.7, 0.3);
    expect(rain.dry).toBe(0);
    expect(rain.fill).toBeCloseTo(1.75, 5);
  });

  it('is what City lights its cloud with', () => {
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('applyCloud({ sun, hemi, bg }, pal, wx, el, day)');
    expect(src).not.toMatch(/sun\.intensity \*= 1 - 0\.85/);
  });
});

describe('overcastShare', () => {
  it('leaves blue hour and night with the whole fill', () => {
    for (const el of [-55, -9, -4.7, -4.5]) expect(overcastShare(el)).toBe(1);
  });

  it('grows with the sun, from a fifth at the horizon to three fifths at a high sun', () => {
    expect(overcastShare(-0.5)).toBeCloseTo(0.2, 10);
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

  it('squares the cover of a mostly clear morning', () => {
    const w = fromWmo(1, 41, 0, 19700, 50);
    expect(w.label).toBe('mostly clear');
    expect(cloudVeil(w.cloud, MORNING, w.rain, 0, w.fog)).toBeCloseTo(0.41 ** 2, 5);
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
