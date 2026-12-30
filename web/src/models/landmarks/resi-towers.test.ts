import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, LANDMARKS, type LandmarkKind } from '../landmark-scene';
import { ELORA_HEIGHT, eloraFar } from './elora';
import { PARK_PLACE_HEIGHT, parkPlacePeachtreeFar } from './park-place-peachtree';
import { PEACHTREE_2828_HEIGHT, peachtree2828Far } from './peachtree-2828';
import { REALM_HEIGHT, realmFar } from './realm';

const TOWERS: [LandmarkKind, number][] = [
  ['park-place-peachtree', PARK_PLACE_HEIGHT],
  ['elora', ELORA_HEIGHT],
  ['2828-peachtree', PEACHTREE_2828_HEIGHT],
  ['realm', REALM_HEIGHT],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height) => {
  it('keeps its height, two draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 1);
      expect(model.draws).toBe(2);
    }
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night, uses no textures and offers the usual views', () => {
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

describe('the far forms', () => {
  it('reuse one 12-triangle box', () => {
    const forms = [parkPlacePeachtreeFar, eloraFar, peachtree2828Far, realmFar].map(far => far().children[0] as Mesh);
    for (const mesh of forms) expect(mesh.geometry).toBe(forms[0].geometry);
    expect(forms[0].geometry.getAttribute('position').count / 3).toBe(12);
  });
});
