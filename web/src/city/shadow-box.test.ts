import { readFileSync } from 'node:fs';
import { ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';
import { EDGE_FADE_RADIUS, installShadowEdgeFade, SHADOW_RETURN, shadowReach } from './shadow-box';

describe('the shadow edge fade', () => {
  it('goes into getShadow, once, ahead of its return', () => {
    // A three upgrade that rewrites getShadow must fail here, not draw without the fade.
    const before = ShaderChunk.shadowmap_pars_fragment;
    expect(before).toContain(SHADOW_RETURN);
    expect(before.indexOf(SHADOW_RETURN)).toBeGreaterThan(before.indexOf('float getShadow('));
    expect(before.indexOf(SHADOW_RETURN)).toBeLessThan(before.indexOf('float getPointShadow('));
    installShadowEdgeFade();
    installShadowEdgeFade();
    const after = ShaderChunk.shadowmap_pars_fragment;
    expect(after.match(/shadowRadius < 0\.0/g)).toHaveLength(1);
    expect(after.indexOf('shadowRadius < 0.0')).toBeGreaterThan(after.indexOf('float getShadow('));
    expect(after.indexOf('shadowRadius < 0.0')).toBeLessThan(after.indexOf(SHADOW_RETURN));
  });

  it('is asked for by City alone, with a radius PCF samples the same way', () => {
    expect(EDGE_FADE_RADIUS).toBe(-1);
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('installShadowEdgeFade();');
    expect(src).toContain('sun.shadow.radius = EDGE_FADE_RADIUS;');
    expect(src).toContain('shadowReach(orbit, el, low, reach)');
  });
});

describe('shadowReach', () => {
  const day = (orbit: number, current = 700) => shadowReach(orbit, 25, false, current);

  it('keeps Low at one size', () => {
    for (const orbit of [150, 1287, 3000, 30000]) expect(shadowReach(orbit, 25, true, 520)).toBe(520);
  });

  it('keeps close views and the openers at 700 m, and wide ones reach 1500 m', () => {
    for (const orbit of [150, 800, 1287, 1400]) expect(day(orbit)).toBe(700);
    for (const orbit of [2973, 3000, 8000, 30000]) expect(day(orbit)).toBe(1500);
  });

  it('grows in 200 m steps as the camera backs off', () => {
    let reach = 700;
    const seen = new Set([reach]);
    for (let orbit = 1200; orbit <= 3200; orbit += 5) {
      const next = day(orbit, reach);
      expect(next).toBeGreaterThanOrEqual(reach);
      seen.add(reach = next);
    }
    expect([...seen]).toEqual([700, 900, 1100, 1300, 1500]);
  });

  it('holds a step while the zoom rests between two', () => {
    // 2000 m wants 1000 m, halfway between steps: either neighbour stays.
    expect(day(2000, 900)).toBe(900);
    expect(day(2000, 1100)).toBe(1100);
  });

  it('stays small with the sun down', () => {
    expect(shadowReach(8000, -1, false, 1500)).toBe(700);
    expect(shadowReach(8000, -30, false, 700)).toBe(700);
  });
});
