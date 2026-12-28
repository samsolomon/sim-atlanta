import { Box3, type Group, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createBuckheadLibraryFar, LIBRARY_FRAME, SAIL_TOP, WASH } from './buckhead-library';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }) {
  const material = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uAuburnNight;
}

describe('Buckhead Library in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('buckhead-library', true);
    const high = createLandmarkScene('buckhead-library', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(SAIL_TOP, 0);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(600);
    expect(low.bytes).toBeLessThanOrEqual(30 * 1024);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('leaves Low unpainted and weights every lit-mesh vertex', () => {
    const model = createLandmarkScene('buckhead-library', true);
    const [body, lit] = model.group.children as Mesh[];
    expect(body.geometry.getAttribute('aSurface')).toBeUndefined();
    const wash = lit.geometry.getAttribute('aWash');
    expect(wash.count).toBe(lit.geometry.getAttribute('position').count);
    const weights = new Set(Array.from({ length: wash.count }, (_, i) => Number(wash.getX(i).toFixed(2))));
    expect(weights.has(WASH.lamp)).toBe(true);
    expect(weights.has(Number(WASH.canopy.toFixed(2)))).toBe(true);
    model.dispose();
  });

  it('turns its canopies, glass and lamps on and off with Night at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('buckhead-library', low);
      const night = nightUniform(model);
      model.setNight(1);
      expect(night.value).toBe(1);
      model.setNight(0);
      expect(night.value).toBe(0);
      model.dispose();
    }
  });

  it('faces north-northeast toward Buckhead Avenue', () => {
    const [c, s] = LIBRARY_FRAME.axis;
    // The front normal (local +z) in east/south terms is (-s, c).
    expect(-s).toBeGreaterThan(.2);
    expect(c).toBeLessThan(-.8);
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createBuckheadLibraryFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
