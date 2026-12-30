import { Box3, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createChristTheKingFar, CROSS_TOP, GABLE } from './christ-the-king';

describe('The Cathedral of Christ the King in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('christ-the-king', true);
    const high = createLandmarkScene('christ-the-king', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(CROSS_TOP, 3);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(700);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 7);
  });

  it('raises its turrets above the front gable', () => {
    expect(CROSS_TOP).toBeGreaterThan(GABLE + 5);
  });

  it('leaves Low unpainted and paints High', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('christ-the-king', low);
      const body = model.group.children[0] as Mesh;
      expect(!!body.geometry.getAttribute('aSurface')).toBe(!low);
      model.dispose();
    }
  });

  it('lights its windows only at night', () => {
    const model = createLandmarkScene('christ-the-king', true);
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(lamps.emissiveIntensity).toBe(0);
    model.dispose();
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createChristTheKingFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
