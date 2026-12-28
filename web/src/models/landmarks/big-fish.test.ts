import { Box3, type Group, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createBigFishFar, FISH_HEIGHT } from './big-fish';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }, mesh: number) {
  const material = (model.group.children[mesh] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uAuburnNight;
}

describe('The Big Fish in the Model Lab', () => {
  it('is one draw inside its Low and High budgets', () => {
    const low = createLandmarkScene('big-fish', true);
    const high = createLandmarkScene('big-fish', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(1);
      const box = new Box3().setFromObject(model.group);
      expect(box.max.y).toBeCloseTo(FISH_HEIGHT, 1);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(650);
    expect(low.bytes).toBeLessThanOrEqual(36_000);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 10);
  });

  it('uplights the body from the ground at night without a second draw', () => {
    for (const isLow of [true, false]) {
      const model = createLandmarkScene('big-fish', isLow);
      const geometry = (model.group.children[0] as Mesh).geometry;
      const weight = geometry.getAttribute('aWash'), position = geometry.getAttribute('position');
      let low = 0, high = 0;
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) < 1) low = Math.max(low, weight.getX(i));
        if (position.getY(i) > 15 && weight.getX(i) < 4) high = Math.max(high, weight.getX(i));
      }
      expect(low).toBeGreaterThan(high * 2);
      model.dispose();
    }
  });

  it('turns the uplight on and off with Night at both tiers', () => {
    for (const isLow of [true, false]) {
      const model = createLandmarkScene('big-fish', isLow);
      const night = nightUniform(model, 0);
      model.setNight(1);
      expect(night.value).toBe(1);
      model.setNight(0);
      expect(night.value).toBe(0);
      model.dispose();
    }
  });

  it('keeps Low unpainted and has a far form under 100 triangles', () => {
    const low = createLandmarkScene('big-fish', true);
    expect((low.group.children[0] as Mesh).geometry.getAttribute('aSurface')).toBeUndefined();
    low.dispose();
    const far = createBigFishFar().children[0] as Mesh;
    expect(far.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
