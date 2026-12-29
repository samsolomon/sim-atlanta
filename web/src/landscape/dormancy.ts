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

/**
 * Strip sheets have no alpha to mark kept turf, so their winter evergreen crowns (far-crown.ts,
 * the one kept colour on those sheets) are told by linear luminance: fully kept up to the first
 * value, not at all from the second. #40593c is .086; the darkest crown that must brown,
 * #40603a, is .098. dormancy.test.ts holds every crown colour to the band.
 */
export const SHEET_KEEP = [.088, .096] as const;

export function dormancyAt(doy: number): number {
  return doy > 200 ? ramp(doy, BROWN_FROM, BROWN_BY) : 1 - ramp(doy, GREEN_FROM, GREEN_BY);
}

/**
 * `dormantLawn(colour, keep)` in linear light. Vegetation hues (green above both red
 * and blue) and marked flower beds fade, so paving, dirt, water and paint keep their colour. `keep` 1 marks managed turf,
 * which only mutes. Luminance is kept, so parks, verges and lawns stay apart as they are.
 */
export const DORMANT_GLSL = /* glsl */ `
${DUSTING_GLSL}
uniform float uDormant;
vec3 dormantLawn(vec3 c, float keep, float bed) {
  float g = max(c.g, 1e-4);
  float veg = smoothstep(.02, .07, (c.g - c.r) / g) * smoothstep(.08, .2, (c.g - c.b) / g);
  veg = max(veg, bed);
  float l = dot(c, vec3(.2126, .7152, .0722));
  vec3 straw = vec3(1.09, 1.0, .68) * l * .92;
  vec3 muted = vec3(.96, 1.04, .66) * l;
  vec3 lawn = mix(c, mix(straw, muted, keep), uDormant * veg * mix(.9, .6, keep));
  return dusted(lawn, veg);
}
vec3 dormantLawn(vec3 c, float keep) {
  return dormantLawn(c, keep, 0.0);
}`;

const step = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** DORMANT_GLSL's `dormantLawn(colour, 0)` for vertex colours, linear: the same lawn today, snow included. */
export function dormantColour([r, g, b]: readonly number[], dormant = dormancy.value, dusted = dusting.value): [number, number, number] {
  const top = Math.max(g, 1e-4), veg = step(.02, .07, (g - r) / top) * step(.08, .2, (g - b) / top);
  const l = (.2126 * r + .7152 * g + .0722 * b) * .92, brown = dormant * veg * .9, snow = .68 * dusted * veg;
  const mix = (c: number, straw: number, white: number) => { const lawn = c + (straw * l - c) * brown; return lawn + (white - lawn) * snow; };
  return [mix(r, 1.09, .86), mix(g, 1, .91), mix(b, .68, .96)];
}

/**
 * For a material whose colour comes from a ground map. The map's alpha marks managed turf
 * (0.8) and flowering beds (0.5), with ordinary surfaces at 1. The surface itself stays opaque.
 */
export function dormantMap(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.uDusting = dusting;
  shader.uniforms.uDormant = dormancy;
  // Repeated keepGreen passes (e.g. a golf green and its collar) can also
  // reduce alpha below .8. Only interpret it as flowers around these beds.
  // Strip ground sheets keep lamp light in the alpha (groundMaterial's uSheetPools), so their
  // evergreen crowns, the only kept turf there, are told apart by their dark colour.
  const varying = 'varying vec2 vBedOffset;\nuniform float uSheetPools;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n vBedOffset = position.xz - vec2(1624.0, -3927.0);');
  shader.fragmentShader = varying + DORMANT_GLSL + '\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
    float bed = all(lessThan(abs(vBedOffset), vec2(40.0)))
      ? 1.0 - smoothstep(.5, .79, sampledDiffuseColor.a) : 0.0;
    float sheetA = sampledDiffuseColor.a;
    float keep = clamp((1.0 - sheetA) * 5.0, 0.0, 1.0);
    keep = mix(keep, 1.0 - smoothstep(${SHEET_KEEP[0]}, ${SHEET_KEEP[1]}, dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), uSheetPools);
    bed *= 1.0 - uSheetPools;
    diffuseColor.rgb = dormantLawn(diffuseColor.rgb, keep * (1.0 - bed), bed);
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
