import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sunPosition } from '../vignette/time';
import { gradeShader } from '../vignette/grade';
import { applySkyLook, gradeLift } from './sky-look';

const at = (hm: string) => sunPosition(new Date(`2026-11-30T${hm}:00-05:00`));

/** City's lights as they stand before the look, then the look applied at a time of 2026-11-30. */
function look(hm: string, cloud = 0, rain = 0, fog = 0) {
  const { elevation, azimuth } = at(hm);
  const sun = new THREE.DirectionalLight('#fff1da', 1), hemi = new THREE.HemisphereLight('#e4ecf7', '#a48d72', 1.5);
  const bg = new THREE.Color('#e7e2d8'), table = new THREE.MeshLambertMaterial({ color: '#d8d2c6' });
  applySkyLook({ sun, hemi, bg, table }, { cloud, rain, snow: 0, fog }, elevation, azimuth);
  return { elevation, sun: sun.intensity, sunColor: sun.color, fill: hemi.intensity, sky: hemi.color, ground: hemi.groundColor.getHexString(), bg, table: table.color, backdrop: table.emissive };
}
const warmth = (c: THREE.Color) => c.r - c.b;

describe('applySkyLook', () => {
  it('changes nothing at blue hour or night, in any weather', () => {
    for (const hm of ['17:50', '22:00', '06:30']) {
      expect(at(hm).elevation).toBeLessThan(-4.5);
      for (const [cloud, rain, fog] of [[0, 0, 0], [1, 0, 0], [1, 0.7, 0.3], [0.8, 0, 1]]) {
        const l = look(hm, cloud, rain, fog);
        expect([l.sun, l.fill, l.sunColor.getHexString(), l.sky.getHexString(), l.ground]).toEqual([1, 1.5, 'fff1da', 'e4ecf7', 'a48d72']);
        expect([l.bg.getHexString(), l.table.getHexString(), l.backdrop.getHexString()]).toEqual(['e7e2d8', 'd8d2c6', '000000']);
      }
      expect(gradeLift(at(hm).elevation)).toBe(0);
    }
  });

  it('leaves the noon sun and fill strength alone and fills bluer', () => {
    const l = look('12:26');
    expect([l.sun, l.sunColor.getHexString(), l.fill]).toEqual([1, 'fff1da', 1.5]);
    expect(warmth(l.sky)).toBeLessThan(warmth(new THREE.Color('#e4ecf7')));
    expect(gradeLift(l.elevation)).toBe(1);
  });

  it('shows a blue backdrop at a clear noon and a grey one under overcast', () => {
    const clear = look('12:26'), mostly = look('12:26', 0.41), overcast = look('12:26', 1);
    for (const l of [clear, mostly, overcast]) expect(l.table.getHexString()).toBe('000000');
    expect(warmth(clear.backdrop)).toBeLessThan(warmth(mostly.backdrop));
    expect(warmth(mostly.backdrop)).toBeLessThan(warmth(overcast.backdrop));
    expect(Math.abs(warmth(overcast.backdrop))).toBeLessThan(0.03);
  });

  it('keeps a snow day pale, backdrop and haze alike', () => {
    const { elevation, azimuth } = at('12:26');
    const sky = (snow: number) => {
      const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
      const bg = new THREE.Color(), table = new THREE.MeshLambertMaterial();
      applySkyLook({ sun, hemi, bg, table }, { cloud: 1, rain: 0, snow, fog: 0.4 }, elevation, azimuth);
      return { bg, backdrop: table.emissive };
    };
    const dry = sky(0), snowing = sky(0.7);
    expect(snowing.backdrop.g).toBeGreaterThan(dry.backdrop.g + 0.05);
    expect(snowing.bg.getHexString()).toBe(snowing.backdrop.getHexString());
  });

  it('warms the golden hours, mostly clear a step less than clear and overcast not at all', () => {
    for (const hm of ['07:54', '17:00']) {
      const clear = look(hm), mostly = look(hm, 0.41), overcast = look(hm, 1);
      expect(clear.sun).toBeGreaterThan(mostly.sun);
      expect(mostly.sun).toBeGreaterThan(overcast.sun);
      expect(overcast.sun).toBe(1);
      expect(clear.sunColor.b).toBeLessThan(mostly.sunColor.b);
      expect(warmth(clear.backdrop)).toBeGreaterThan(warmth(mostly.backdrop));
      expect(warmth(clear.backdrop)).toBeGreaterThan(0.2);
      // The sky fill warms less than the sun does, so shaded sides stay cooler than lit ones.
      expect(warmth(clear.sky)).toBeLessThan(warmth(clear.sunColor));
    }
  });

  it('is applied by City, with the grade lift', () => {
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('applySkyLook({ sun, hemi, bg, table: tableMat }, wx, el, atm.sunAz)');
    expect(src).toContain('grade.uniforms.uLift.value = gradeLift(el)');
  });

  it('keeps the grade of the other views as it was: no lift unless set', () => {
    const shader = gradeShader();
    expect(shader.uniforms.uLift.value).toBe(0);
    expect(shader.fragmentShader.match(/uniform float uLift/g)).toHaveLength(1);
  });

  it('lifts saturation and mid contrast in the grade, both by uLift', () => {
    // The shader can't run here, so hold its two additions to the colour, each zero when uLift is.
    const glsl = gradeShader().fragmentShader;
    expect(glsl).toContain('g += uLift * 0.12 * (g - vec3(dot(g, vec3(0.299, 0.587, 0.114))));');
    expect(glsl).toContain('g += uLift * mid * ((g - 0.46) * 0.14 + 0.012);');
  });
});
