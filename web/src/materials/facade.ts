import { dusting, DUSTING_GLSL } from './dusting';
import * as THREE from 'three';
import { SIDING_GLSL } from './siding';
import { GENERIC_V2_GLSL } from '../vignette/generic-v2-glsl';

declare const __CITY_STRIP__: boolean;

// Camera-only Low trial. The shader shape stays shared by every facade.
// The reserved base marks paint vertices only on the grouped road runs.
declare const __LOW_PAINT_PROOF__: unknown;
const fadePaint = typeof __LOW_PAINT_PROOF__ !== 'undefined' && !!__LOW_PAINT_PROOF__;
const paintFade = fadePaint ? `
        if (vBase < -32760.0) {
          float fade = smoothstep(280.0,350.0,abs(vWPos.z-uPaintTargetZ));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse*vec3(23.,24.,28.)/255., fade);
        }` : '';

/**
 * The shared facade program: every wall that opts in draws with one shader, so night windows cost
 * no extra draws, programs or textures. Design note: docs/facade-night.md.
 *
 * Two sources of night light ride the wall draw:
 *  - **Procedural windows** (`aStyle` walls: generic buildings, far boxes, future coarse levels):
 *    window cells come from the wall's world position, and a hash of each cell picks whether it is
 *    lit and how brightly, scaled by the City night factor. Nothing is stored per window.
 *  - **Glow ranges** (`plain` walls: landmark batches): a skin picks its lit panes when it builds
 *    them (litFacade's litHash, landmarkShell's seeded stream), and a batch draw names the vertex
 *    ranges that glow and with what emitted light (`gl_VertexID`, so nothing is stored per vertex).
 *
 * Every material made here shares one program per three.js variant: the hook below is one function
 * literal, so its cache key is the same for every caller. Change the material's other settings
 * (side, flat shading, a map) and it becomes a new program.
 */

/** Glow ranges one facade draw can carry. Each costs two vertex uniform vectors (16 until the top-five skins filled downtown cell 0,-1). */
export const FACADE_GLOW_RUNS = 24;

/** The per-material table of glowing vertex ranges: [start, end) and the light each emits now. */
export interface FacadeGlow {
  count: { value: number };
  /** start, end pairs: vertex ids as the draw sees them (gl_VertexID). */
  range: { value: Int32Array };
  /** Emitted radiance (linear RGB, already times intensity) added to the range's fragments. */
  rgb: { value: Float32Array };
}

export function facadeGlow(): FacadeGlow {
  return { count: { value: 0 }, range: { value: new Int32Array(FACADE_GLOW_RUNS * 2) }, rgb: { value: new Float32Array(FACADE_GLOW_RUNS * 3) } };
}

// 13–16 and 18 retain siding 7–10 and 12 by day. The gap at 17 is a plain house box.
export const FAR_SIDING_OFFSET = 6;
export const HOUSE_BOX = 17, OFFICE_BOX = 19;
/** The far-house points share this season flag across all facade draws. */
export const farHolidayLights = { value: 0 };

/**
 * The Buckhead strip's plain I-85 (city/tiles/strip-road.ts) draws its lanes in this program. Such a vertex has a base
 * near this: how far it is across the road, in cm, the median side below. Its style is half metres along since a dash
 * began, less 128, and the blue of its asphalt the lanes in quarters from 3, over LANE_BLUE. No wall stands this high.
 */
export const LANE_MIDDLE = 5000, LANE_WIDTH = 3.55, LANE_SHOULDER = 1.675, LANE_BLUE = 24;
const LANES = typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__;
const LANES_VERTEX = `
vAlong = aStyle * .5 + 64.0;
if (aBase > 3000.0) { vStyle = -1.0; vFarHoliday = vec2(-1.0); }`;
// Yellow by the median, white outside, 3 m dashes every 12 m between lanes. A line covers its share of a pixel, so far
// lines pale instead of shimmering.
const LANES_FRAGMENT = /* glsl */ `
        #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
        if (vBase > 3000.0) {
          // The asphalt's own blue again, whatever it carried.
          diffuseColor.b *= 28.0 / (vColor.b * 255.0);
          float lanesHere = 3.0 + (vColor.b * 255.0 - ${LANE_BLUE}.0) * .25, laneSpan = lanesHere * ${LANE_WIDTH};
          float across = (vBase - ${LANE_MIDDLE}.0) * .01 + .5 * laneSpan;
          float wide = max(fwidth(across), .001), longways = max(fwidth(vAlong), .001);
          #define LANE_LINE(c) clamp((min(across + .5 * wide, (c) + .15) - max(across - .5 * wide, (c) - .15)) / wide, 0.0, 1.0)
          float dash = mix(smoothstep(-.5, .5, (1.5 - abs(mod(vAlong + 4.5, 12.0) - 6.0)) / longways), .25, smoothstep(3.0, 9.0, longways));
          // Not before a second lane is half there.
          dash *= step(1.5, lanesHere);
          float between = clamp(floor(across / ${LANE_WIDTH} + .5), 1.0, max(1.0, ceil(lanesHere - .5) - 1.0)) * ${LANE_WIDTH};
          vec3 marks = vec3(LANE_LINE(laneSpan - .025), LANE_LINE(between), LANE_LINE(.025));
          // GA 13 meets S1 at a skew. Over the last ~32 road metres blend
          // towards the faint filtered marks in ga13Lines. Keep I-85 above sharp.
          if (vWPos.z > -6516.0 && vWPos.z <= -6499.99 && vWPos.y < -62.0 && vWPos.x > 2160.0 && vWPos.x < 2245.0) {
            float rim = smoothstep(-6516.0, -6500.0, vWPos.z);
            vec3 offset = abs(across - vec3(laneSpan - .025, between, .025));
            float footprint = max(1.05, wide);
            dash = mix(dash, smoothstep(-1.0, 1.0, 1.5 - abs(mod(vAlong + 4.5, 12.0) - 6.0)), rim);
            marks = mix(marks, (.21 / footprint) * (1.0 - smoothstep(vec3(0.), vec3(footprint), offset)), rim);
          }
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(.855, .824, .745), max(marks.x, dash * marks.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(.792, .525, .067), marks.z);
        }
        #endif`;

const NO_GLOW = facadeGlow();
const DAY = { value: 0 };

export interface FacadeOptions {
  /** Walls with no procedural windows (landmark batches): their style is ignored. */
  plain?: boolean;
  /** Vertex ranges that glow (landmark batches). */
  glow?: FacadeGlow;
  /**
   * No lit windows on a wall's back face (Low's buildings). Walls run 1.1 m above the roof, and Low
   * drops the cap band that covers that parapet, so from above the far side's inner face showed
   * window cells as bright dashes along the roof edge. Mapped rings wind one way, so a back face is
   * always the inside of the building.
   */
  darkBacks?: boolean;
}

/**
 * Facades: punched windows on brick, ribbon windows on stone, curtain wall on towers,
 * storefront glass at street level. Computed per fragment from world position.
 */
declare const __CITY_STRIP__: boolean;

export function patchFacades(mat: THREE.Material, night: { value: number } = DAY, o: FacadeOptions = {}) {
  const plain = { value: o.plain ? 1 : 0 }, glow = o.glow ?? NO_GLOW;
  const darkBacks = { value: o.darkBacks ? 1 : 0 };
  mat.userData.facade = { plain: !!o.plain, glow };
  mat.onBeforeCompile = (sh) => {
    // Plain batches include lamps and lit trim that swap materials after dark.
    sh.uniforms.uDusting = o.plain ? DAY : dusting;
    sh.uniforms.uNight = night;
    if (fadePaint) {
      sh.uniforms.uPaintTargetZ = mat.userData.paintTargetZ ??= {value:0};
      sh.fragmentShader = 'uniform float uPaintTargetZ;\n' + sh.fragmentShader;
    }
    sh.uniforms.uFarHoliday = farHolidayLights;
    sh.uniforms.uFacadePlain = plain;
    sh.uniforms.uDarkBacks = darkBacks;
    sh.uniforms.uGlowCount = glow.count;
    sh.uniforms.uGlowRange = glow.range;
    sh.uniforms.uGlowRgb = glow.rgb;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aStyle;\nattribute float aBase;\nuniform float uFacadePlain;\nuniform int uGlowCount;\nuniform ivec2 uGlowRange[${FACADE_GLOW_RUNS}];\nuniform vec3 uGlowRgb[${FACADE_GLOW_RUNS}];\nvarying float vStyle;\nvarying float vBase;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nvarying vec3 vGlow;\nvarying vec2 vFarHoliday;${LANES ? '\nvarying float vAlong;' : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nbool markedRoof = aStyle < -6.5;\nvStyle = uFacadePlain > 0.5 ? -1.0 : aStyle;\nif (markedRoof) vStyle = -1.0;\nvBase = aBase;\nvFarHoliday = markedRoof ? vec2(aStyle == -8.0, aStyle == -9.0) : vec2(-1.0);' + (LANES ? LANES_VERTEX : '') + '\nvGlow = vec3(0.0);\nfor (int i = 0; i < ' + FACADE_GLOW_RUNS + '; i++) { if (i >= uGlowCount) break; if (gl_VertexID >= uGlowRange[i].x && gl_VertexID < uGlowRange[i].y) { vGlow = uGlowRgb[i]; break; } }\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = DUSTING_GLSL + '\n' + sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + (LANES ? 'varying float vAlong;\n' : '') + 'uniform float uNight;\nuniform float uFarHoliday;\nvarying vec2 vFarHoliday;\nuniform float uDarkBacks;\nvarying vec3 vGlow;\nvarying float vStyle;\nvarying float vBase;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nfloat hh(vec2 p){vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z);}')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>${paintFade}
        // Near and far roofs use style -1 and base 0. Sheltered deck ledges have base 1.
        if (abs(vStyle + 1.0) < .1 && vBase == 0.0 && (gl_FrontFacing ? vWN.y : -vWN.y) > .6)
          diffuseColor.rgb = dusted(diffuseColor.rgb, 1.0);${LANES ? LANES_FRAGMENT : ''}
        float litWin = vStyle < -1.5 ? 1.0 : 0.0;
        // Authored night colours range from softly lit wood to bright ivory letters.
        float litLevel = 0.46;
        vec3 nightColour = vec3(1.0, 0.72, 0.4);
        if (vStyle < -5.5) {
          // A holiday light string, bright enough to read at 150 m and more.
          nightColour = diffuseColor.rgb;
          litLevel = 2.6;
        } else if (vStyle < -4.5) {
          // A coloured sign face emits its own tint through the existing facade program.
          nightColour = diffuseColor.rgb;
          litLevel = 0.78;
        } else if (vStyle < -3.5) {
          nightColour = vec3(1.0, 0.91, 0.77);
          // The vertex tint identifies the suite independently of weather on the material.
          #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
            litLevel = mix(0.38, 0.94, smoothstep(0.092, 0.125, vColor.g));
          #endif
        } else if (vStyle < -2.5) {
          float luminance = dot(diffuseColor.rgb, vec3(0.25, 0.55, 0.2));
          litLevel = luminance * (0.55 + 2.55 * luminance);
        }
        if (vStyle > -0.5) {
          // The wall's real (per-face) normal: exact, unlike screen-space derivatives, which are
          // noisy at city-scale coordinates and made windows speckle and shimmer.
          vec3 fN = normalize(vWN);
          vec3 tng = normalize(vec3(-fN.z, 0.0, fN.x) + vec3(1e-5, 0.0, 0.0));
          float u = dot(vWPos, tng);
          float y = vWPos.y - vBase;
          vec3 glass = vec3(0.24, 0.30, 0.38);
          vec3 frame = diffuseColor.rgb * 0.82;
          float st = floor(vStyle + 0.5);
          float win = 0.0;
          // Houses at 7–10 and 12 draw their own windows; keep the shader's off even after the distance fade.
          float hasWin = 1.0;
          if (st > 19.5) {
${GENERIC_V2_GLSL}
          } else {
          bool distant = st > 12.5;
          bool box = st == ${HOUSE_BOX}.0 || st == ${OFFICE_BOX}.0;
          vec3 wallColour = diffuseColor.rgb;
          if (distant) st = st == ${OFFICE_BOX}.0 ? 0.0 : st - ${FAR_SIDING_OFFSET}.0;
          if (st > 2.5) {
            // Houses (styles 3 clapboard, 4 brick, 5 stucco, 6 shingle, 11 ashlar). Fine siding lines fade
            // to their average once a course is under a couple of pixels, so walls never shimmer.
${SIDING_GLSL}
            // Masonry foundation band below the first floor.
            if (y < 0.75) diffuseColor.rgb = vec3(0.47, 0.44, 0.41) * (0.92 + 0.08 * hh(floor(vec2(u / 0.4, y / 0.2))));
            // Double-hung windows in 3.6 m bays on each 3.05 m storey: some paired, white trim,
            // a meeting rail, and shutters on some bays.
            float bay = floor(u / 3.6), storey = floor((y - 0.9) / 3.05);
            vec2 f = vec2(fract(u / 3.6), fract((y - 0.9) / 3.05));
            float pair = step(0.45, hh(vec2(bay, storey) + 3.0));
            float halfW = mix(0.13, 0.23, pair);
            float above = step(0.9, y);
            float inY = step(0.12, f.y) * step(f.y, 0.62);
            float trim = step(0.5 - halfW, f.x) * step(f.x, 0.5 + halfW) * inY * above;
            float glassX = step(0.5 - halfW + 0.025, f.x) * step(f.x, 0.5 + halfW - 0.025) * (1.0 - pair * step(abs(f.x - 0.5), 0.012));
            float glassY = step(0.145, f.y) * step(f.y, 0.595) * (1.0 - step(abs(f.y - 0.37), 0.009));
            win = glassX * glassY * above * (distant ? 1.0 : hasWin);
            trim *= hasWin;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.92, 0.88), trim * (1.0 - win));
            float shutters = hasWin * step(0.62, hh(vec2(bay, 7.0))) * inY * above
              * (step(0.5 - halfW - 0.085, f.x) * step(f.x, 0.5 - halfW - 0.012) + step(0.5 + halfW + 0.012, f.x) * step(f.x, 0.5 + halfW + 0.085));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.2, 0.17), shutters);
          } else if (y < 4.2 && y > 0.4) {
            // Storefront: tall panes with mullions, a band above.
            float f = fract(u / 3.2);
            win = step(0.08, f) * step(f, 0.92) * step(0.5, y) * step(y, 3.4);
          } else if (st < 0.5) {
            vec2 c = vec2(u / 2.6, (y - 4.2) / 3.4);
            vec2 f = fract(c);
            win = step(0.3, f.x) * step(f.x, 0.72) * step(0.22, f.y) * step(f.y, 0.78);
            if (f.y < 0.2 && f.y > 0.12) diffuseColor.rgb *= 0.9; // sill line
          } else if (st < 1.5) {
            float f = fract((y - 4.2) / 3.6);
            float g = fract(u / 1.8);
            win = step(0.38, f) * step(f, 0.9) * step(0.06, g);
          } else {
            float f = fract((y - 4.2) / 3.8);
            float g = fract(u / 1.5);
            win = step(0.2, f) * (0.85 + 0.15 * step(0.08, g));
            glass = mix(vec3(0.42, 0.55, 0.66), vec3(0.62, 0.72, 0.80), clamp(y / 140.0, 0.0, 1.0));
          }
          // Where windows shrink below ~2 px, fade the pattern to its average so walls don't shimmer.
          vec2 fw = fwidth(vec2(u / 2.6, y / 3.4));
          float clarity = 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
          // Distant walls use the mask for emission alone. Keep the siding and trim untouched.
          float rooms = mix(distant && st > 2.5 ? 0.14 : 0.4, win, clarity);
          win = rooms * hasWin;
          float tint = 0.9 + 0.2 * hh(floor(vec2(u / 2.6, y / 3.4)));
          // Night: about a third of offices and homes still lit; shopfronts mostly lit.
          float cellH = st > 2.5 ? hh(floor(vec2(u / 3.6, (y - 0.9) / 3.05)) + 29.0) : hh(floor(vec2(u / 2.6, y / 3.4)) + 17.0);
          // Homes: about a third of rooms lit on every storey; offices as before, shopfronts mostly lit.
          litWin = win * (st > 2.5 ? step(0.66, cellH) : y < 4.2 ? step(0.25, cellH) : step(0.66, cellH));
          if (distant) {
            if (st > 2.5) {
              nightColour = vec3(1.0, 0.56, 0.24);
              litWin = rooms * step(0.76, cellH);
            } else {
              litWin = rooms * step(y < 4.2 ? 0.52 : 0.66, cellH);
            }
            win = 0.0;
          }
          litLevel = 0.45 + 0.6 * fract(cellH * 7.13);
          diffuseColor.rgb = mix(diffuseColor.rgb, glass * tint, win);
          // Houses keep their masonry foundation band instead of the generic plinth line.
          diffuseColor.rgb = mix(diffuseColor.rgb, frame, (1.0 - win) * step(y, 0.4) * step(st, 2.5));
          if (box) diffuseColor.rgb = wallColour;
          }
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Procedural windows only: authored night faces and glow ranges keep both sides.
        if (uDarkBacks > 0.5 && vStyle > -0.5 && !gl_FrontFacing) litWin = 0.0;
        totalEmissiveRadiance += nightColour * litWin * uNight * litLevel + vGlow;
        if (uFarHoliday > 0.5 && uNight > 0.08 && vFarHoliday.x >= 0.0) {
          float dotLight = 1.0 - smoothstep(0.11, 0.20, length(vFarHoliday - vec2(1.0 / 3.0)));
          totalEmissiveRadiance += vec3(3.4, 1.85, 0.55) * dotLight * uNight;
        }`,
      );
    // Strip road meshes carry their lamps' light in aBase (compact.mjs lightRoad): the ground
    // sheets' pool, on a surface that covers the ground. Asphalt is lifted to 0.4, or a pool on it
    // is black. Other builds drop this, so their shader is untouched.
    if (typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__) sh.fragmentShader = sh.fragmentShader.replace(
      'nightColour * litWin * uNight * litLevel + vGlow;', m => m + `
        if (vBase < -30000.0) totalEmissiveRadiance += max(diffuseColor.rgb, vec3(0.4)) * pow(vec3(1.0, 0.769, 0.502) * (max(vBase + 32000.0, 0.0) / 1000.0), vec3(2.2)) * uNight * 2.2;`);
  };
}
