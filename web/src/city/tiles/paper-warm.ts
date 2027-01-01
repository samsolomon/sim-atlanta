import type { WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import type { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** Use the composer's original 1 × 1 buffers, before resize. Only warm passes
 * that will actually draw offscreen. Grade needs the canvas colour space. */
export function warmPaperPasses(renderer: WebGLRenderer, composer: EffectComposer, passes: ShaderPass[]) {
  const { readBuffer, writeBuffer } = composer;
  const previous = renderer.getRenderTarget();
  try {
    renderer.initRenderTarget(readBuffer);
    for (const pass of passes) {
      if (!pass.enabled || pass.renderToScreen) continue;
      const input = pass.uniforms[pass.textureID];
      const saved = input?.value;
      try { pass.render(renderer, writeBuffer, readBuffer, 0, false); }
      finally { if (input) input.value = saved; }
    }
  } finally { renderer.setRenderTarget(previous); }
}
