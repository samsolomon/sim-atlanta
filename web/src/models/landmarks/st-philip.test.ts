import { Box3, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createStPhilipFar, NAVE_RIDGE, TOWER_TOP } from './st-philip';

describe('The Cathedral of St. Philip in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('st-philip', true);
    const high = createLandmarkScene('st-philip', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(TOWER_TOP, 3);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(500);
    expect(high.triangles).toBeLessThanOrEqual(3200);
  });

  it('keeps the crossing tower well above the roofs', () => {
    expect(TOWER_TOP).toBeGreaterThan(NAVE_RIDGE * 1.6);
  });

  it('leaves Low unpainted and paints High', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('st-philip', low);
      const body = model.group.children[0] as Mesh;
      expect(!!body.geometry.getAttribute('aSurface')).toBe(!low);
      model.dispose();
    }
  });

  it('lights its windows only at night', () => {
    const model = createLandmarkScene('st-philip', true);
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(lamps.emissiveIntensity).toBe(0);
    model.dispose();
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createStPhilipFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
