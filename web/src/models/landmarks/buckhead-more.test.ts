import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, type LandmarkKind } from '../landmark-scene';
import {
  CONCORDE_HEIGHT, concordeFar, OAKS_HEIGHT, oaksFar, PHIPPS_TOWER_HEIGHT, phippsTowerFar, PINNACLE_HEIGHT, pinnacleFar, GALLERY_HEIGHT, galleryFar, GRANDVIEW_HEIGHT, grandviewFar, HUNTLEY_HEIGHT, huntleyFar,
  ONE_ALLIANCE_HEIGHT, oneAllianceFar,
} from './buckhead-more';

const TOWERS: [LandmarkKind, number, typeof concordeFar][] = [
  ['phipps-tower', PHIPPS_TOWER_HEIGHT, phippsTowerFar],
  ['pinnacle', PINNACLE_HEIGHT, pinnacleFar],
  ['oaks-buckhead', OAKS_HEIGHT, oaksFar],
  ['concorde', CONCORDE_HEIGHT, concordeFar],
  ['gallery', GALLERY_HEIGHT, galleryFar],
  ['huntley', HUNTLEY_HEIGHT, huntleyFar],
  ['grandview', GRANDVIEW_HEIGHT, grandviewFar],
  ['one-alliance', ONE_ALLIANCE_HEIGHT, oneAllianceFar],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height, far) => {
  it('keeps its height, two draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} high ${high.triangles}`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 0);
      expect(model.draws).toBe(2);
    }
    expect(low.triangles).toBeLessThanOrEqual(1500);
    expect(high.triangles).toBeGreaterThan(low.triangles * 1.5);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night and has a one-box far form', () => {
    const model = createLandmarkScene(id, true);
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    expect((far().children[0] as Mesh).geometry.getAttribute('position').count / 3).toBe(12);
    model.dispose();
  });
});
