import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';

// The Buckhead strip's ground marks its pixels in the scene's alpha, so ink draws no line where ground
// meets ground. Visitors have no strip yet: without the flag not a character of either shader changes.
async function shaders(on: boolean) {
  vi.resetModules();
  vi.stubGlobal('__CITY_STRIP__', on);
  const { inkShader, GROUND_ALPHA, GROUND_LEAST } = await import('./ink');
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
  return { ink: inkShader().fragmentShader, ground: shader.fragmentShader, cleared: clear.mock.calls.length, GROUND_ALPHA, GROUND_LEAST };
}
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it('marks the strip ground and keeps ink off it, only with the strip on', async () => {
  const off = await shaders(false), on = await shaders(true);
  const mark = /if \(uSheetPools > \.5\) gl_FragColor\.a = 4096\.0;/, rule = /if \(ground\(vUv\)( && ground\(vUv [-+] vec2\([^)]*\)\)){4}\) edgeD \*= smoothstep\(0\.08, 0\.2, jump\);/;
  expect(on.ground).toMatch(mark);
  // After three writes the colour, or it would be overwritten.
  expect(on.ground.search(mark)).toBeGreaterThan(on.ground.indexOf('#include <opaque_fragment>'));
  expect(on.ink).toMatch(rule);
  expect(off.ground).not.toMatch(/gl_FragColor\.a/);
  expect(off.ink).not.toMatch(/32\.0/);
});

it('reads the mark from the single pixel the depth comes from', async () => {
  // At a pixel ratio of 1.25 a tap falls between pixels: a filtered read of a one-pixel rail beside ground is about
  // a quarter of the mark, far over the least, and the rail lost its outline.
  const on = await shaders(true), read = on.ink.match(/bool ground\(vec2 uv\) \{(.*)\}/)![1];
  expect(0.25 * on.GROUND_ALPHA + 0.75).toBeGreaterThan(on.GROUND_LEAST);
  expect(read).toMatch(/texelFetch\(tDiffuse, ivec2\(uv \* vec2\(textureSize\(tDiffuse, 0\)\)\), 0\)\.a > 32\.0/);
  // No other read of the mark, filtered or not.
  expect(on.ink.match(/> 32\.0/g)).toHaveLength(1);
});

it('still reads ground through snow and glows, and never reads a glow as ground', async () => {
  const { GROUND_ALPHA, GROUND_LEAST } = await shaders(true);
  // What the GPU does to the stored alpha (three's NormalBlending and AdditiveBlending).
  const over = (a: number, under: number) => a + under * (1 - a), glow = (a: number, under: number) => a + under;
  for (const a of [0.1, 0.5, 0.8]) expect(over(a, over(a, over(a, GROUND_ALPHA)))).toBeGreaterThan(GROUND_LEAST);
  expect(glow(1, GROUND_ALPHA)).toBeLessThan(65504);
  let wall = 1;
  for (let i = 0; i < 20; i++) wall = glow(1, wall);
  expect(wall).toBeLessThan(GROUND_LEAST);
  // A solid thing in front takes the mark away.
  expect(over(1, GROUND_ALPHA)).toBeLessThan(GROUND_LEAST);
});

it('clears the alpha for ghosts, except with the strip on, where the mark has to live on', async () => {
  expect((await shaders(false)).cleared).toBe(1);
  expect((await shaders(true)).cleared).toBe(0);
});
