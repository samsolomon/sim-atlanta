import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sunPosition } from '../vignette/time';
import { gradeShader } from '../vignette/grade';
import { OPENING_SHOTS, shotDistance } from './opening-shots';
import { applySkyLook, gradeLift, wideView } from './sky-look';

const at = (hm: string) => sunPosition(new Date(`2026-11-30T${hm}:00-05:00`));

/** City's lights as they stand before the look, then the look applied at a time of 2026-11-30. */
function look(hm: string, cloud = 0, rain = 0, fog = 0, orbitM = 0) {
  const { elevation, azimuth } = at(hm);
  const sun = new THREE.DirectionalLight('#fff1da', 1), hemi = new THREE.HemisphereLight('#e4ecf7', '#a48d72', 1.5);
  const bg = new THREE.Color('#e7e2d8'), table = new THREE.MeshLambertMaterial({ color: '#d8d2c6' });
  applySkyLook({ sun, hemi, bg, table }, { cloud, rain, snow: 0, fog }, elevation, azimuth, orbitM);
  return { elevation, sun: sun.intensity, sunColor: sun.color, fill: hemi.intensity, sky: hemi.color, ground: hemi.groundColor.getHexString(), bg, table: table.color, backdrop: table.emissive };
}
const warmth = (c: THREE.Color) => c.r - c.b;

describe('applySkyLook', () => {
  const SKIES = [[0, 0, 0], [1, 0, 0], [1, 0.7, 0.3], [0.8, 0, 1]];
  const lightsAsBefore = (l: ReturnType<typeof look>) => {
    expect([l.sun, l.fill, l.sunColor.getHexString(), l.sky.getHexString(), l.ground]).toEqual([1, 1.5, 'fff1da', 'e4ecf7', 'a48d72']);
    expect(l.bg.getHexString()).toBe('e7e2d8');
    expect(gradeLift(l.elevation)).toBe(0);
  };

  it('changes nothing at night, in any weather', () => {
    for (const hm of ['22:00', '06:30']) {
      expect(at(hm).elevation).toBeLessThan(-9);
      for (const [cloud, rain, fog] of SKIES) {
        const l = look(hm, cloud, rain, fog);
        lightsAsBefore(l);
        expect([l.table.getHexString(), l.backdrop.getHexString()]).toEqual(['d8d2c6', '000000']);
      }
    }
  });

  it('tints only the backdrop at blue hour', () => {
    for (const hm of ['17:50', '07:02']) {
      expect(at(hm).elevation).toBeGreaterThan(-5);
      expect(at(hm).elevation).toBeLessThan(-4.5);
      for (const [cloud, rain, fog] of SKIES) {
        const l = look(hm, cloud, rain, fog);
        lightsAsBefore(l);
        expect(l.table.getHexString()).toBe('000000');
        expect(l.backdrop.getHexString()).not.toBe('000000');
      }
      // Clear: a deep, quiet blue.
      const clear = look(hm).backdrop;
      expect(clear.b).toBeGreaterThan(clear.r);
      expect(clear.b).toBeLessThan(0.1);
    }
  });

  it('keeps the backdrop calm: no channel far from the others by day', () => {
    for (const hm of ['07:54', '10:00', '12:26', '17:00', '17:30']) {
      const c = look(hm).backdrop;
      expect(Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)).toBeLessThan(0.2);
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

  it('does not pale the blue-hour backdrop for snow as it does by day', () => {
    const { elevation, azimuth } = at('17:50');
    const table = new THREE.MeshLambertMaterial();
    applySkyLook({ sun: new THREE.DirectionalLight(), hemi: new THREE.HemisphereLight(), bg: new THREE.Color(), table }, { cloud: 1, rain: 0, snow: 0.7, fog: 0.4 }, elevation, azimuth);
    expect(table.emissive.g).toBeLessThan(0.1);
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
      expect(warmth(clear.backdrop)).toBeGreaterThan(0.1);
      // The sky fill warms less than the sun does, so shaded sides stay cooler than lit ones.
      expect(warmth(clear.sky)).toBeLessThan(warmth(clear.sunColor));
    }
  });

  /** Every number the look sets, for exact comparisons. */
  const drawn = (l: ReturnType<typeof look>) => [l.sun, l.sunColor.toArray(), l.fill, l.sky.toArray(), l.ground, l.bg.toArray(), l.table.toArray(), l.backdrop.toArray()];
  const FULL_BOARD_M = 20000;

  it('leaves every view within 4 km as it was, every opening shot among them', () => {
    // The widest an opening shot gets: any shot, either tier, on a tall narrow window.
    const widest = Math.max(...OPENING_SHOTS.flatMap(s => (['low', 'high'] as const).map(q => shotDistance(s, 0.1, q))));
    expect(widest).toBeLessThan(4000);
    // Sam's Midtown view (2973 m) too.
    for (const orbit of [150, 1287, 2973, widest, 4000]) {
      expect(wideView(orbit)).toBe(0);
      for (const hm of ['07:54', '17:00']) for (const cloud of [0.05, 0.41]) {
        expect(drawn(look(hm, cloud, 0, 0, orbit))).toEqual(drawn(look(hm, cloud)));
      }
    }
  });

  it('lifts the board and softens the table on wide views at golden hour, mostly clear a step less', () => {
    for (const hm of ['07:54', '17:00']) {
      const lifted = [0.05, 0.41].map(cloud => {
        const near = look(hm, cloud), wide = look(hm, cloud, 0, 0, FULL_BOARD_M);
        // The key is left alone; the sky fill and its ground bounce get stronger and warmer.
        expect([wide.sun, wide.sunColor.toArray()]).toEqual([near.sun, near.sunColor.toArray()]);
        expect(wide.fill).toBeGreaterThan(near.fill + 0.4);
        expect(warmth(wide.sky)).toBeGreaterThan(warmth(near.sky));
        expect(wide.ground).not.toBe(near.ground);
        // The table steps down a little, and the haze with it, still warm and calm.
        for (const c of ['r', 'g', 'b'] as const) {
          expect(wide.backdrop[c] / near.backdrop[c]).toBeGreaterThan(0.9);
          expect(wide.backdrop[c] / near.backdrop[c]).toBeLessThan(0.97);
        }
        expect(wide.bg.getHexString()).toBe(wide.backdrop.getHexString());
        expect(Math.max(...wide.backdrop.toArray()) - Math.min(...wide.backdrop.toArray())).toBeLessThan(0.2);
        return wide.fill - near.fill;
      });
      expect(lifted[1]).toBeLessThan(lifted[0]);
    }
  });

  it('scales the wide-view lift by the open sky: partial cloud and partial fog each take their share', () => {
    for (const hm of ['07:54', '17:00']) {
      const added = (cloud: number) => look(hm, cloud, 0, 0, FULL_BOARD_M).fill - look(hm, cloud).fill;
      expect(added(0.41) / added(0)).toBeCloseTo(0.59, 5);
      expect(added(0.9) / added(0)).toBeCloseTo(0.1, 5);
      const foggy = look(hm, 0, 0, 0.8, FULL_BOARD_M).fill - look(hm, 0, 0, 0.8).fill;
      expect(foggy / added(0)).toBeCloseTo(0.2, 5);
    }
  });

  it('changes nothing on wide views at noon, blue hour or night, or under full cloud, rain or fog', () => {
    for (const hm of ['10:00', '12:26', '17:50', '07:02', '22:00', '06:30']) {
      for (const [cloud, rain, fog] of [[0.05, 0, 0], [0.41, 0, 0], ...SKIES]) {
        expect(drawn(look(hm, cloud, rain, fog, FULL_BOARD_M))).toEqual(drawn(look(hm, cloud, rain, fog)));
      }
    }
    for (const hm of ['07:54', '17:00']) for (const [cloud, rain, fog] of SKIES.slice(1)) {
      expect(drawn(look(hm, cloud, rain, fog, FULL_BOARD_M))).toEqual(drawn(look(hm, cloud, rain, fog)));
    }
  });

  it('eases in with the zoom and out with the sun, with no jump', () => {
    const added = (hm: string, orbit: number) => look(hm, 0, 0, 0, orbit).fill - look(hm).fill;
    let last = 0;
    for (let orbit = 3900; orbit <= 6600; orbit += 50) {
      const now = added('17:00', orbit);
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now - last).toBeLessThan(0.03);
      last = now;
    }
    expect(added('17:00', 6500)).toBe(added('17:00', FULL_BOARD_M));
    // 17:25 to 17:40, the sun setting: the lift only falls.
    const dusk = [25, 28, 31, 34, 37, 40].map(m => added(`17:${m}`, FULL_BOARD_M));
    for (let i = 1; i < dusk.length; i++) expect(dusk[i]).toBeLessThan(dusk[i - 1]);
    expect(dusk[5]).toBeLessThan(0.05);
  });

  it('is applied by City, with the grade lift', () => {
    const src = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
    expect(src).toContain('applySkyLook({ sun, hemi, bg, table: tableMat }, wx, el, atm.sunAz, orbit, skyDay)');
    expect(src).toContain('const orbit = camera.position.distanceTo(t);');
    expect(src).toContain('grade.uniforms.uLift.value = gradeLift(el)');
  });

  it('keeps the grade of the other views as it was: no lift unless set', () => {
    const shader = gradeShader();
    expect(shader.uniforms.uLift.value).toBe(0);
    expect(shader.fragmentShader.match(/uniform float uLift/g)).toHaveLength(1);
  });

  it('resolves freeway paint marks to opaque canvas pixels when ink is skipped', () => {
    for (const output of [false, true]) {
      expect(gradeShader({output, opaque:true}).fragmentShader)
        .toContain('gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);');
      expect(gradeShader({output}).fragmentShader)
        .toContain('gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);');
    }
  });

  it('lifts saturation and mid contrast in the grade, both by uLift', () => {
    // The shader can't run here, so hold its two additions to the colour, each zero when uLift is.
    const glsl = gradeShader().fragmentShader;
    expect(glsl).toContain('g += uLift * 0.12 * (g - vec3(dot(g, vec3(0.299, 0.587, 0.114))));');
    expect(glsl).toContain('g += uLift * mid * ((g - 0.46) * 0.14 + 0.012);');
  });
});
