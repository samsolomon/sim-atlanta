import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';

// The strip's plain I-85 deck draws its lanes in the shared facade program. Visitors have no strip: without the flag
// neither shader may mention it.
async function shaders(on: boolean) {
  vi.resetModules();
  vi.stubGlobal('__CITY_STRIP__', on);
  const { patchFacades } = await import('./facade');
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  patchFacades(material, { value: 0 }, {});
  const shader = { vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
    uniforms: {} as Record<string, unknown> };
  material.onBeforeCompile(shader as never, null as never);
  return { ...shader, key: material.customProgramCacheKey() };
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('draws lanes only with the strip on, in the same program and with the same uniforms', async () => {
  const off = await shaders(false), on = await shaders(true);
  for (const text of [off.vertexShader, off.fragmentShader]) expect(text).not.toMatch(/vAlong|LANE_LINE|3000\.0/);
  expect(on.vertexShader).toMatch(/if \(aBase > 3000\.0\) \{ vStyle = -1\.0;/);
  expect(on.fragmentShader).toMatch(/if \(vBase > 3000\.0\)/);
  expect(Object.keys(on.uniforms)).toEqual(Object.keys(off.uniforms));
  // Taking the lanes out gives back the visitors' shaders.
  expect(on.vertexShader.replace('\nvarying float vAlong;', '').replace(/\nvAlong = [^\n]*\nif \(aBase > 3000\.0\)[^\n]*/, '')).toBe(off.vertexShader);
  expect(on.fragmentShader.replace('varying float vAlong;\n', '').replace(/\n +#if defined\(USE_COLOR\)[^\n]*\n +if \(vBase > 3000\.0\)[\s\S]*?#endif/, '')).toBe(off.fragmentShader);
});
