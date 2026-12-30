/**
 * Colour grade and film grain, applied last (display space): a little more contrast and
 * saturation, warm highlights and cool shadows, a soft vignette, and fine animated grain.
 * After the reference: punchy light, cool shade, and a printed, non-digital surface.
 */
import * as THREE from 'three';

/** The grade's colour work without the grain, as GLSL: `vec3 gradeColor(vec3 c, vec2 uv, out float l)`
 * returns the graded colour for display-space `c` at screen `uv` and its pre-grade luma `l`. City's
 * in-canvas glass (city/glass.ts) grades its blurred backings with the same function. */
export const GRADE_GLSL = /* glsl */ `
  uniform float uLift; // City's daylight lift: more saturation and mid contrast (0 = the plain grade)
  vec3 gradeColor(vec3 c, vec2 uv, out float l) {
    l = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 g = (c - 0.5) * 1.12 + 0.5;                       // contrast
    g = mix(vec3(l), g, 1.14);                              // saturation
    float mid = 4.0 * l * (1.0 - l);
    g += uLift * 0.12 * (g - vec3(dot(g, vec3(0.299, 0.587, 0.114))));
    g += uLift * mid * ((g - 0.46) * 0.14 + 0.012);
    g += mix(vec3(-0.035, -0.01, 0.05), vec3(0.03, 0.012, -0.03), smoothstep(0.15, 0.85, l)); // cool shade, warm light
    float vig = 1.0 - smoothstep(0.35, 1.15, length(uv - 0.5) * 1.4); // edges must be ordered in GLSL
    return g * mix(0.86, 1.0, vig);
  }`;

/**
 * `output: true` also does OutputPass's work first (the renderer's tone mapping, then the output
 * colour space), so a chain that ends in grade can drop that full-screen pass. It relies on grade
 * drawing to the canvas, where three.js gives a tone-mapped ShaderMaterial `toneMapping()` and
 * `linearToOutputTexel()` from the renderer's settings.
 */
export function gradeShader(o: { output?: boolean; opaque?: boolean; after?: { uniforms: Record<string, THREE.IUniform>; pars: string; main: string } } = {}) {
  return {
    name: 'Grade',
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      uTime: { value: 0 },
      uAmount: { value: 1 },
      uGrain: { value: 0.045 },
      uLift: { value: 0 },
      uRes: { value: new THREE.Vector2(1024, 1024) },
      ...o.after?.uniforms,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime, uAmount, uGrain;
      uniform vec2 uRes;
      varying vec2 vUv;
      float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      ${GRADE_GLSL}
      ${o.after?.pars ?? ''}
      void main() {
        vec4 src = texture2D(tDiffuse, vUv);
        ${o.output ? `#ifdef TONE_MAPPING
        src.rgb = toneMapping(src.rgb);
        #endif
        src = linearToOutputTexel(src);` : ''}
        vec3 c = src.rgb;
        if (uAmount > 0.001) {
          float l;
          vec3 g = gradeColor(c, vUv, l);
          float n = hash(floor(vUv * uRes) + fract(uTime) * 917.0) - 0.5;
          g += n * uGrain * (1.0 - 0.5 * l);                     // grain, stronger in shadows
          c = mix(c, g, uAmount);
        }
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), ${o.opaque ? '1.0' : 'src.a'});
        ${o.after?.main ?? ''}
      }`,
  };
}
