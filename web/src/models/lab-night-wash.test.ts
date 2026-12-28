import { MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { labNightWash } from './lab-night-wash';

describe('the Lab night wash', () => {
  it('keeps the warm tint for positive weights and uses the surface colour for negative ones', () => {
    const night = { value: 0 };
    const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <emissivemap_fragment>' };
    labNightWash(new MeshLambertMaterial(), night).onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain('vWash < 0. ? vec3(-vWash) : vec3(.76,.32,.08) * vWash');
    expect(shader.uniforms.uLabNight).toBe(night);
    expect(shader.vertexShader).toContain('vWash=aWash');
  });
});
