import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { expect, it } from 'vitest';
import { guardBloom } from './bloom-guard';

// The shader itself runs only in a browser; this holds the edit to three's high pass, so an
// upgrade that changes that shader fails here and not as a black screen.
it('drops a NaN or Inf texel before the glow blurs it', () => {
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0, 0.55, 0.82);
  guardBloom(bloom);
  const shader = bloom.materialHighPassFilter.fragmentShader;
  expect(shader).toMatch(/texture2D\( tDiffuse, vUv \);\s*if \( any\( isnan\( texel \) \) \|\| any\( isinf\( texel \) \) \) texel = vec4\( 0\.0 \);\s*float v = luminance/);
});

it('is applied to the bloom City draws', () => {
  const city = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
  expect(city).toMatch(/const bloom = new UnrealBloomPass\([^\n]*\n\s*guardBloom\(bloom\);/);
});
