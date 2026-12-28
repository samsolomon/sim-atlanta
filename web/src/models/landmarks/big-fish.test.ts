import { Box3, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createBigFishFar, FISH_HEIGHT } from './big-fish';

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

  it('keeps Low unpainted and has a far form under 100 triangles', () => {
    const low = createLandmarkScene('big-fish', true);
    expect((low.group.children[0] as Mesh).geometry.getAttribute('aSurface')).toBeUndefined();
    low.dispose();
    const far = createBigFishFar().children[0] as Mesh;
    expect(far.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
