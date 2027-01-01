import { WebGLRenderTarget, type WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { expect, it, vi } from 'vitest';
import { warmPaperPasses } from './paper-warm';

it.each([false, true])('uses the offscreen buffers and restores the previous target and input, throw = %s', fail => {
  const composer = { readBuffer: new WebGLRenderTarget(1, 1), writeBuffer: new WebGLRenderTarget(1, 1) } as EffectComposer;
  const previous = new WebGLRenderTarget(4, 4);
  const renderer = {
    getRenderTarget: () => previous,
    initRenderTarget: vi.fn(),
    setRenderTarget: vi.fn(),
    render: vi.fn(() => { if (fail) throw Error('draw failed'); }),
  } as unknown as WebGLRenderer;
  const pass = () => new ShaderPass(CopyShader);
  const ink = pass(), disabled = pass(), grade = pass();
  disabled.enabled = false;
  grade.renderToScreen = true;
  ink.uniforms.tDiffuse.value = previous.texture;
  const warm = () => warmPaperPasses(renderer, composer, [disabled, grade, ink]);
  if (fail) expect(warm).toThrow('draw failed');
  else warm();
  expect(renderer.render).toHaveBeenCalledOnce();
  expect(renderer.initRenderTarget).toHaveBeenCalledWith(composer.readBuffer);
  expect(renderer.setRenderTarget).toHaveBeenNthCalledWith(1, composer.writeBuffer);
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(previous);
  expect(ink.uniforms.tDiffuse.value).toBe(previous.texture);
  for (const item of [ink, disabled, grade, previous, composer.writeBuffer, composer.readBuffer]) item.dispose();
});
