import { type MeshLambertMaterial } from 'three';

/**
 * A Lab copy of `materials/night-wash.ts` with a second tint. A positive `aWash` weight glows warm,
 * exactly as the City's hook does; a negative one glows in the surface's own colour, for warm-white
 * stone and pale cool metal. City does not use this: placing a model that does means folding the
 * second tint into the shared hook, or pricing one more shader program.
 */
export function labNightWash(material: MeshLambertMaterial, night: { value: number }) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uLabNight = night;
    shader.vertexShader = 'attribute float aWash; varying float vWash;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWash=aWash;');
    shader.fragmentShader = 'uniform float uLabNight; varying float vWash;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (vWash < 0. ? vec3(-vWash) : vec3(.76,.32,.08) * vWash) * uLabNight;');
  };
  return material;
}
