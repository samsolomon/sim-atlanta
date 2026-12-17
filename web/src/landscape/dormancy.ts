/**
 * Dormant lawns. Atlanta's Bermuda and zoysia turn straw after the first frosts and green up in
 * spring, so lawns and verges fade to a muted tan-olive for winter; sports fields, golf and the
 * Piedmont Park meadow keep a muted green. One shared uniform, read by the ground shaders: no
 * board is repainted and no shader program is added. Dates are estimated (illustrative):
 * UGA Extension has bermudagrass going dormant with the first frost and greening up in spring.
 */
import { dusting, DUSTING_GLSL } from '../materials/dusting';
import type { WebGLProgramParametersWithUniforms } from 'three';
import { ramp } from './season';

/** How dormant lawns are today, 0 (summer) to 1. City sets it from the clock's date. */
export const dormancy = { value: 0 };

/** Day of year of each turn: browning 10 November to 11 December, green-up 1 March to 1 May. */
const BROWN_FROM = 314, BROWN_BY = 345, GREEN_FROM = 60, GREEN_BY = 121;

export function dormancyAt(doy: number): number {
  return doy > 200 ? ramp(doy, BROWN_FROM, BROWN_BY) : 1 - ramp(doy, GREEN_FROM, GREEN_BY);
}

/**
 * `dormantLawn(colour, keep)` in linear light. Only vegetation hues move (green above both red
 * and blue), so paving, dirt, water and paint keep their colour. `keep` 1 marks managed turf,
 * which only mutes. Luminance is kept, so parks, verges and lawns stay apart as they are.
 */
export const DORMANT_GLSL = /* glsl */ `
${DUSTING_GLSL}
uniform float uDormant;
vec3 dormantLawn(vec3 c, float keep) {
  float g = max(c.g, 1e-4);
  float veg = smoothstep(.02, .07, (c.g - c.r) / g) * smoothstep(.08, .2, (c.g - c.b) / g);
  float l = dot(c, vec3(.2126, .7152, .0722));
  vec3 straw = vec3(1.09, 1.0, .68) * l * .92;
  vec3 muted = vec3(.96, 1.04, .66) * l;
  vec3 lawn = mix(c, mix(straw, muted, keep), uDormant * veg * mix(.9, .6, keep));
  return dusted(lawn, veg);
}`;

/**
 * For a material whose colour comes from a ground map. The map's alpha marks managed turf
 * (ground-map.ts keepGreen): 0.8 there, 1 elsewhere. The surface itself stays opaque.
 */
export function dormantMap(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uDusting = dusting;
  shader.uniforms.uDormant = dormancy;
  shader.fragmentShader = DORMANT_GLSL + '\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
    diffuseColor.rgb = dormantLawn(diffuseColor.rgb, clamp((1.0 - sampledDiffuseColor.a) * 5.0, 0.0, 1.0));
    diffuseColor.a = opacity;
    #endif`);
}

/**
 * Mark the current path as managed turf: alpha 0.8, colour unchanged. The ground material reads it
 * and stays opaque; anything painted over it later restores alpha 1.
 */
export function keepGreen(ctx: CanvasRenderingContext2D, rule: CanvasFillRule = 'nonzero') {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.fill(rule);
  ctx.restore();
}
