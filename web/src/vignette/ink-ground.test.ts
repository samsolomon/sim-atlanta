import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';

// The Buckhead strip's ground marks its pixels in the scene's alpha, so ink draws no line where ground
// meets ground. Visitors have no strip yet: without the flag not a character of either shader changes.
async function shaders(on: boolean) {
  vi.resetModules();
  vi.stubGlobal('__CITY_STRIP__', on);
  const { inkShader, GROUND_ALPHA } = await import('./ink');
  const { groundMaterial } = await import('../terrain/model');
  const { CityGhosts, GHOST } = await import('../city/ghosts');
  const shader = { ...THREE.ShaderLib.lambert, uniforms: {} as Record<string, unknown> };
  groundMaterial(new THREE.Texture(), { value: 0 }, 0, { value: 0 }).onBeforeCompile(shader as never, null as never);
  const ghosts = new CityGhosts(), clear = vi.fn(), geometry = new THREE.BoxGeometry();
  ghosts.begin();
  ghosts.batch('k', () => geometry, [], 4).add(new THREE.Matrix4(), GHOST.tunnel);
  ghosts.end();
  ghosts.armed = true;
  const gl = new Proxy({} as Record<string, unknown>, { get: (_, k) => k === 'clear' ? clear : () => 0 });
  ghosts.draw({ getContext: () => gl, state: { setBlending() {}, buffers: { color: { setMask() {}, setClear() {} } } }, renderBufferDirect() {} } as never,
    new THREE.Scene(), new THREE.PerspectiveCamera());
  return { ink: inkShader().fragmentShader, ground: shader.fragmentShader, cleared: clear.mock.calls.length, GROUND_ALPHA };
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('marks the strip ground and keeps ink off it, only with the strip on', async () => {
  const off = await shaders(false), on = await shaders(true);
  const mark = /if \(uSheetPools > \.5\) gl_FragColor\.a = 2\.0;/, rule = /if \(min\(col\.a, .*\) > 1\.7\) edgeD \*= smoothstep\(0\.08, 0\.2, jump\);/;
  expect(on.ground).toMatch(mark);
  // After three writes the colour, or it would be overwritten.
  expect(on.ground.search(mark)).toBeGreaterThan(on.ground.indexOf('#include <opaque_fragment>'));
  expect(on.ink).toMatch(rule);
  expect(off.ground).not.toMatch(/gl_FragColor\.a/);
  expect(off.ink).not.toMatch(/1\.7/);
  // Ghost codes are k / 64 with k up to 63: the mark is above them all.
  expect(on.GROUND_ALPHA).toBeGreaterThan(1.7);
});

it('clears the alpha for ghosts, except with the strip on, where the mark has to live on', async () => {
  expect((await shaders(false)).cleared).toBe(1);
  expect((await shaders(true)).cleared).toBe(0);
});
