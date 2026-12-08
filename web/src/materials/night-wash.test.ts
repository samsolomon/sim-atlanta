import { MeshLambertMaterial, ShaderLib, Vector4, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { crownWash, nightWash, unlitCrowns } from './night-wash';

/** The material's hook run on three's own Lambert shader, as the renderer would. */
const compile = (material: MeshLambertMaterial) => {
  const shader = { uniforms: {}, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader } as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, null as unknown as WebGLRenderer);
  return shader;
};

describe('the night wash', () => {
  it('adds each vertex share of the glow to the emissive light', () => {
    const night = { value: 0 }, shader = compile(nightWash(new MeshLambertMaterial(), night));
    expect(shader.uniforms.uAuburnNight).toBe(night);
    expect(shader.vertexShader).toContain('vWash=aWash;');
    expect(shader.fragmentShader).toMatch(/totalEmissiveRadiance \+= .*vWash \* uAuburnNight/);
  });

  it('lights crowns from the box it is given, and shares one program with the unlit leaves', () => {
    const box = { value: new Vector4(1, 2, 3, 4) }, base = { value: 5 }, night = { value: 1 };
    const raisedBed = { box: { value: new Vector4(1, 2, 3, 3) }, base: { value: 8 } };
    const lit = crownWash(new MeshLambertMaterial(), { box, base, raisedBed }, night), shader = compile(lit);
    expect(shader.uniforms.uCrownBox).toBe(box);
    expect(shader.uniforms.uCrownBase).toBe(base);
    expect(shader.uniforms.uCrownNight).toBe(night);
    expect(shader.uniforms.uCrownBedBox).toBe(raisedBed.box);
    expect(shader.uniforms.uCrownBedBase).toBe(raisedBed.base);
    expect(shader.vertexShader).toContain('vCrown = (modelMatrix * crownAt).xyz;');
    expect(shader.fragmentShader).toMatch(/totalEmissiveRadiance \+= .*crownIn \* uCrownNight/);
    expect(unlitCrowns(new MeshLambertMaterial()).customProgramCacheKey()).toBe(lit.customProgramCacheKey());
  });
});
