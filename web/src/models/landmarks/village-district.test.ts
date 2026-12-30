import { Box3, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createVillageNorthFar, createVillagePeachtreeFar, createVillageSouthFar, DOME_TOP } from './village-district';

const BLOCKS = ['village-north', 'village-south', 'village-peachtree'] as const;

describe('Buckhead Village District in the Model Lab', () => {
  it.each(BLOCKS)('%s stays inside its budgets with two draws', id => {
    const low = createLandmarkScene(id, true);
    const high = createLandmarkScene(id, false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(1500);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 5);
  });

  it('crowns the north corner with its lantern cone', () => {
    const model = createLandmarkScene('village-north', true);
    const box = new Box3().setFromObject(model.group);
    expect(box.max.y).toBeGreaterThan(DOME_TOP);
    model.dispose();
  });

  it.each(BLOCKS)('%s lights its glass only at night', id => {
    const model = createLandmarkScene(id, true);
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(lamps.emissiveIntensity).toBe(0);
    model.dispose();
  });

  it('has far forms under 100 triangles', () => {
    for (const far of [createVillageNorthFar(), createVillageSouthFar(), createVillagePeachtreeFar()]) {
      expect((far.children[0] as Mesh).geometry.getAttribute('position').count / 3).toBeLessThan(100);
    }
  });
});
