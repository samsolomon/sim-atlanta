import { readFileSync } from 'node:fs';
import { DirectionalLight, ShaderChunk } from 'three';
import { describe, expect, it } from 'vitest';
import { installShadowEdgeFade, SHADOW_RETURN, shadowReach, stepShadowBox } from './shadow-box';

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

  it('is asked for by City', () => {
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('installShadowEdgeFade();');
    expect(src).toContain('stepShadowBox(sun.shadow, orbit, el, low, reach)');
  });
});

describe('shadowReach', () => {
  it('keeps Low at one size', () => {
    for (const orbit of [150, 1287, 3000, 30000]) expect(shadowReach(orbit, 25, true)).toBe(520);
  });

  it('keeps close views and the openers at 700 m, and wide ones reach 1500 m, with no jumps between', () => {
    for (const orbit of [150, 800, 1287, 1400]) expect(shadowReach(orbit, 25, false)).toBe(700);
    for (const orbit of [3000, 8000, 30000]) expect(shadowReach(orbit, 25, false)).toBe(1500);
    for (let orbit = 1200; orbit < 3200; orbit += 5) {
      const step = shadowReach(orbit + 5, 25, false) - shadowReach(orbit, 25, false);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThanOrEqual(2.5001);
    }
  });

  it('stays small with the sun out, and not before', () => {
    for (const el of [-3, -30]) expect(shadowReach(8000, el, false)).toBe(700);
    // City's twilight sun still casts light down to -3 degrees.
    for (const el of [-2.9, -1, 0]) expect(shadowReach(8000, el, false)).toBe(1500);
  });
});

describe('stepShadowBox', () => {
  const shadow = () => new DirectionalLight().shadow;
  /** Where the fade ends, metres from the centre: the box times the span the shader reads. */
  const span = (s: ReturnType<typeof shadow>) => -s.radius * s.camera.right;

  it('draws the openers in the 700 m box, fading over all of it', () => {
    const s = shadow();
    expect(stepShadowBox(s, 1287, 25, false, 700)).toBe(700);
    expect([s.camera.left, s.camera.right, s.camera.top, s.camera.bottom, s.radius]).toEqual([-700, 700, 700, -700, -1]);
    expect(s.camera.projectionMatrix.elements[0]).toBeCloseTo(1 / 700, 10);
  });

  it('resizes the drawn projection as the camera backs off, and back', () => {
    const s = shadow();
    let box = stepShadowBox(s, 1287, 25, false, 700);
    box = stepShadowBox(s, 3000, 25, false, box);
    expect(box).toBe(1500);
    expect(s.camera.projectionMatrix.elements[0]).toBeCloseTo(1 / 1500, 10);
    expect(s.radius).toBe(-1);
    box = stepShadowBox(s, 1287, 25, false, box);
    expect([box, s.camera.right]).toEqual([700, 700]);
  });

  it('steps the box through five sizes while the fade moves smoothly, out and in', () => {
    const s = shadow(), seen = new Set<number>();
    let box = 700, last = 700;
    const orbits = [...Array(401).keys()].map(i => 1200 + 5 * i);
    for (const orbit of [...orbits, ...orbits.slice().reverse()]) {
      box = stepShadowBox(s, orbit, 25, false, box);
      seen.add(box);
      expect(box).toBeGreaterThanOrEqual(shadowReach(orbit, 25, false));
      expect(span(s)).toBeCloseTo(shadowReach(orbit, 25, false), 6);
      expect(Math.abs(span(s) - last)).toBeLessThanOrEqual(2.5001);
      last = span(s);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([700, 900, 1100, 1300, 1500]);
    expect(box).toBe(700);
  });

  it('holds the box while the zoom rests on a step', () => {
    const s = shadow();
    // 2000 m wants 1000 m: an 1100 m box already covers it, and so does one a little wider than a step.
    expect(stepShadowBox(s, 2000, 25, false, 1100)).toBe(1100);
    expect(stepShadowBox(s, 1990, 25, false, 1100)).toBe(1100);
  });

  it('leaves Low at 520 m with a radius of -1', () => {
    const s = shadow();
    expect(stepShadowBox(s, 8000, 25, true, 520)).toBe(520);
    expect([s.camera.right, s.radius]).toEqual([520, -1]);
  });
});
