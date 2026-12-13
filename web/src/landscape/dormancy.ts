/**
 * Dormant lawns. Atlanta's Bermuda and zoysia turn straw after the first frosts and green up in
 * spring, so lawns and verges fade to a muted tan-olive for winter; sports fields, golf and the
 * Piedmont Park meadow keep a muted green. One shared uniform, read by the ground shaders: no
 * board is repainted and no shader program is added. Dates are estimated (illustrative):
 * UGA Extension has bermudagrass going dormant with the first frost and greening up in spring.
 */
import type { WebGLProgramParametersWithUniforms } from 'three';
import { LAWN, seasonLooks } from './season-looks';

/** How dormant lawns are today, 0 (summer) to 1. City sets it from the clock's date. */
export const dormancy = { value: 0 };
const straw = { value: [...LAWN[seasonLooks.lawn ?? 'b'].straw] };
/** Design round: main leaves lawns green all year; a lawn variant turns the season on. */
export const lawnStrength = seasonLooks.lawn ? LAWN[seasonLooks.lawn].strength : 0;
export const strawUniform = straw;

const smooth = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

/** Day of year of each turn: browning 1 Nov to 10 Dec, green-up 1 Mar to 1 May. */
const BROWN_FROM = 305, BROWN_BY = 344, GREEN_FROM = 60, GREEN_BY = 121;

export function dormancyAt(doy: number): number {
  return doy > 200
    ? smooth((doy - BROWN_FROM) / (BROWN_BY - BROWN_FROM))
    : 1 - smooth((doy - GREEN_FROM) / (GREEN_BY - GREEN_FROM));
}

/**
 * `dormantLawn(colour, keep)` in linear light. Only vegetation hues move (green above both red
 * and blue), so paving, dirt, water and paint keep their colour. `keep` 1 marks managed turf,
 * which only mutes. Luminance is kept, so parks, verges and lawns stay apart as they are.
 */
export const DORMANT_GLSL = /* glsl */ `
uniform float uDormant;
uniform vec3 uStraw;
vec3 dormantLawn(vec3 c, float keep) {
  float g = max(c.g, 1e-4);
  float veg = smoothstep(.02, .07, (c.g - c.r) / g) * smoothstep(.08, .2, (c.g - c.b) / g);
  float l = dot(c, vec3(.2126, .7152, .0722));
  vec3 straw = uStraw * l;
  vec3 muted = vec3(.96, 1.04, .66) * l;
  return mix(c, mix(straw, muted, keep), uDormant * veg * mix(.9, .6, keep));
}`;

/**
 * For a material whose colour comes from a ground map. The map's alpha marks managed turf
 * (ground-map.ts keepGreen): 0.8 there, 1 elsewhere. The surface itself stays opaque.
 */
export function dormantMap(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uDormant = dormancy;
  shader.uniforms.uStraw = straw;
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
