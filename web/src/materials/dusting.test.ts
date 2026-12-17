import { MeshLambertMaterial, ShaderLib, type WebGLProgramParametersWithUniforms } from 'three';
import { expect, it } from 'vitest';
import { atmosphere } from '../core/atmosphere';
import { parseWeather, WEATHER_SETTINGS } from '../ui/weather-choice';
import { fromWmo } from '../core/weather';
import { dormantMap } from '../landscape/dormancy';
import { GroundCover } from '../landscape/ground-cover';
import { patchFacades } from './facade';
import { dusting } from './dusting';

it('uses the same snowfall for the preview and every reported snow code', () => {
  const at = new Date('2026-12-16T17:00Z');
  for (let code = 71; code <= 77; code++) {
    expect(atmosphere(at, fromWmo(code, 90, 1, 5000))).toEqual(
      atmosphere(at, null, WEATHER_SETTINGS[parseWeather('snow')]));
  }
});

it('shares the eased uniform across mapped lawns, ground covers and facade variants', () => {
  const wall = new MeshLambertMaterial(), plain = new MeshLambertMaterial();
  patchFacades(wall);
  patchFacades(plain, undefined, { plain: true });
  expect(plain.customProgramCacheKey()).toBe(wall.customProgramCacheKey());
  const map = new MeshLambertMaterial();
  map.onBeforeCompile = dormantMap;
  for (const mat of [map, new GroundCover().mesh().mesh.material, wall, plain]) {
    const shader = { ...ShaderLib.lambert, uniforms: {} } as WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(shader, null as never);
    if (mat === plain) expect(shader.uniforms.uDusting).not.toBe(dusting);
    else expect(shader.uniforms.uDusting).toBe(dusting);
    expect(shader.fragmentShader).toContain('if (uDusting <= 0.0) return colour;');
    expect(shader.fragmentShader).toContain(mat === wall || mat === plain
      ? 'vBase == 0.0 && (gl_FrontFacing ? vWN.y : -vWN.y) > .6' : 'dusted(lawn, veg)');
  }
});
