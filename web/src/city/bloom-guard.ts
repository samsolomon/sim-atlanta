import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const READ = 'vec4 texel = texture2D( tDiffuse, vUv );';

/**
 * Keep a bad pixel out of the night glow. Bloom blurs the frame at five sizes, so one NaN or Inf
 * (a zero vertex normal, an overflow) becomes a black block over most of the screen (Armour Yard,
 * releases 43 and 44). Its first pass reads the frame: a bad texel counts as black there, and the
 * bad pixel stays one pixel. Edits that pass's shader before it compiles; no new program or draw.
 */
export function guardBloom(bloom: UnrealBloomPass) {
  const material = bloom.materialHighPassFilter;
  if (!material.fragmentShader.includes(READ)) throw new Error('Bloom high-pass shader changed: update guardBloom');
  material.fragmentShader = material.fragmentShader.replace(READ,
    `${READ}\n\t\t\tif ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );`);
}
