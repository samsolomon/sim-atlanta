import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, LANDMARKS, type LandmarkKind } from '../landmark-scene';
import { INTERCONTINENTAL_HEIGHT, intercontinentalFar } from './intercontinental';
import { SALESFORCE_TOWER_HEIGHT, salesforceTowerFar } from './salesforce-tower';
import { THREE_ALLIANCE_HEIGHT, threeAllianceFar } from './three-alliance';
import { TWO_ALLIANCE_HEIGHT, twoAllianceFar } from './two-alliance';
import { WHITLEY_HEIGHT, whitleyFar } from './whitley';

// [id, tallest point, Low triangles, High triangles]: the figures in docs/handoffs/lab-large-plain.md.
const BUILDINGS: [LandmarkKind, number, number, number][] = [
  ['two-alliance', TWO_ALLIANCE_HEIGHT, 258, 798],
  ['three-alliance', THREE_ALLIANCE_HEIGHT, 482, 1768],
  ['intercontinental', INTERCONTINENTAL_HEIGHT, 760, 2480],
  ['whitley', WHITLEY_HEIGHT, 925, 2665],
  ['salesforce-tower', SALESFORCE_TOWER_HEIGHT, 307, 609],
];

describe.each(BUILDINGS)('%s in the Model Lab', (id, height, lowTriangles, highTriangles) => {
  it('keeps its height, two draws and the tier figures', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      // A lit strip or coping may stand a little above the roof figure.
      expect(Math.abs(new Box3().setFromObject(model.group).max.y - height)).toBeLessThan(1);
      expect(model.draws).toBe(2);
    }
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 8);
    expect(low.triangles).toBe(lowTriangles);
    expect(high.triangles).toBe(highTriangles);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night, uses no textures and opens on the usual views', () => {
    const model = createLandmarkScene(id, true);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    expect(Object.keys(LANDMARKS[id].views)).toEqual(Object.keys(LANDMARKS.sovereign.views));
    model.dispose();
  });
});

it('shares the one 12-triangle far box across all five', () => {
  const forms = [twoAllianceFar, threeAllianceFar, intercontinentalFar, whitleyFar, salesforceTowerFar].map(far => far().children[0] as Mesh);
  for (const mesh of forms) expect(mesh.geometry).toBe(forms[0].geometry);
  expect(forms[0].geometry.getAttribute('position').count / 3).toBe(12);
});

it.each(BUILDINGS.map(([id]) => id))('%s has a far form of one box and one draw', id => {
  const far = createLandmarkScene(`${id}-far` as LandmarkKind, false);
  expect(far.triangles).toBe(12);
  expect(far.draws).toBe(1);
  far.dispose();
});
