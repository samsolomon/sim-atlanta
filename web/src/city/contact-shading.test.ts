import { readFileSync } from 'node:fs';
import { PerspectiveCamera } from 'three';
import { GTAOShader } from 'three/examples/jsm/shaders/GTAOShader.js';
import { expect, it } from 'vitest';

it('fades High contact shading by projected radius before denoising', () => {
  // Three owns this hook and the locals the expression reads. Catch a silent
  // fallback to full-strength AO if an upgrade removes the hook.
  const shader = GTAOShader.fragmentShader;
  expect(shader).toContain('#ifndef FRAGMENT_OUTPUT');
  expect(shader).toContain('gl_FragColor = FRAGMENT_OUTPUT');
  expect(shader).toContain('float radiusToUse = radius');
  expect(shader).toContain('vec3 viewPos = getViewPosition');
  const city = readFileSync(new URL('./city.ts', import.meta.url), 'utf8');
  const output = city.match(/gtao\.gtaoMaterial\.defines\.FRAGMENT_OUTPUT\s*=\s*'([^']+)'/)?.[1];
  expect(output).toContain('mix(1.0, ao, smoothstep(');
  expect(output).toContain('radiusToUse * cameraProjectionMatrix[1][1] * resolution.y * 0.5 / -viewPos.z');
  const [, off, full] = output!.match(/smoothstep\(([\d.]+), ([\d.]+),/)!.map(Number);
  const camera = new PerspectiveCamera(22);
  const pixels = (distance: number, height: number) => 6 * camera.projectionMatrix.elements[5] * height * 0.5 / distance;
  expect(pixels(1500, 500)).toBeLessThanOrEqual(off);
  expect(pixels(3000, 1000)).toBeLessThanOrEqual(off);
  expect(pixels(400, 500)).toBeGreaterThanOrEqual(full);
  expect(full).toBeGreaterThan(off);
});
