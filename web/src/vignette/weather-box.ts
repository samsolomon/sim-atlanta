/**
 * The box City's and the vignette's falling weather wraps in (rain streaks, snowflakes). A drop
 * keeps a fixed place in the world and repeats every box width, so a pan leaves it where it is;
 * the box around the view only picks which repeat is drawn, and fades out toward its rim.
 *
 * City also sizes the box by the orbit distance, so about the same number are on screen close in
 * as far out. Each drop takes power-of-two widths and changes width at its own zoom, fading out
 * and back in, so zooming never spreads or slides them.
 */
import * as THREE from 'three';

/** A sized box's mean width, in orbit distances. */
export const BOX_PER_DISTANCE = 0.55;
/** The box sits this far ahead of the orbit target, in orbit distances: the view runs further beyond it. */
export const BOX_LEAD = 0.1;
/** The box's height, at most this share of its width, so a close view's drops stay under the camera. */
export const HEIGHT_PER_WIDTH = 0.4;
/** And at least this, m, so the closest view still has weather falling past its roofs. */
export const HEIGHT_MIN = 60;
/** Where a drop starts to fade, from the box's middle, in box widths; it is gone at 0.5. */
export const RIM = 0.45;
/** The share of a zoom step a drop spends faded on each side of its width change. */
export const ZOOM_FADE = 0.08;

/** The box's centre for this view, written into `out`: a little ahead of the orbit target. */
export function weatherCentre(camera: THREE.Vector3, target: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const x = target.x - camera.x, z = target.z - camera.z;
  const k = (BOX_LEAD * camera.distanceTo(target)) / Math.max(Math.hypot(x, z), 1e-6);
  return out.set(target.x + x * k, target.y, target.z + z * k);
}

/** log2 of the mean box width over the base width, for an orbit distance. */
export const boxLod = (distance: number, base: number) => Math.log2((BOX_PER_DISTANCE * distance) / base);

/**
 * GLSL for both materials. `uBox` is the base width; `uZoom` 1 sizes it by `uLod`, 0 keeps it.
 * weatherScale: a drop's width over the base (x) and its zoom fade (y), from its own hash `h`.
 */
export const BOX_GLSL = /* glsl */ `
  uniform float uBox, uLod, uZoom;
  vec2 weatherScale(float h) {
    float k = uLod + h, f = fract(k);
    float fade = smoothstep(0.0, ${ZOOM_FADE}, f) * (1.0 - smoothstep(${1 - ZOOM_FADE}, 1.0, f));
    return vec2(exp2(floor(k) * uZoom), mix(1.0, fade, uZoom));
  }
  // The repeat of the world point p (every width w) nearest the box's centre c.
  vec2 weatherWrap(vec2 p, vec2 c, float w) { return c + mod(p - c + 0.5 * w, w) - 0.5 * w; }
  float weatherRim(vec2 p, vec2 c, float w) { return 1.0 - smoothstep(${RIM}, 0.5, length(p - c) / w); }
`;

export const boxUniforms = (base: number) => ({ uBox: { value: base }, uLod: { value: 0 }, uZoom: { value: 0 } });

/** Sets the box for this frame; `distance` 0 keeps the base width. */
export function setBox(uniforms: { [k: string]: THREE.IUniform }, distance: number) {
  uniforms.uZoom.value = distance > 0 ? 1 : 0;
  uniforms.uLod.value = distance > 0 ? boxLod(distance, uniforms.uBox.value) : 0;
}
