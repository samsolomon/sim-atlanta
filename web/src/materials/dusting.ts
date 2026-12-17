/** City's eased snowfall, shared by existing surface programs like lawn dormancy.
 * Mix in linear light before Lambert lighting so shadows and night still read. */
export const dusting = { value: 0 };

export const DUSTING_GLSL = /* glsl */ `
uniform float uDusting;
vec3 dusted(vec3 colour, float mask) {
  if (uDusting <= 0.0) return colour;
  return mix(colour, vec3(.86, .91, .96), .68 * uDusting * mask);
}`;
