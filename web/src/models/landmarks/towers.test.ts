import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { createLandmarkScene, type LandmarkKind } from '../landmark-scene';
import { BUCKHEAD_GRAND_HEIGHT, buckheadGrandFar } from './buckhead-grand';
import { PARAMOUNT_HEIGHT, paramountFar } from './paramount';
import { PARK_AVENUE_HEIGHT, parkAvenueFar } from './park-avenue';
import { RITZ_HEIGHT, ritzResidencesFar } from './ritz-residences';
import { waldorfFar, WALDORF_HEIGHT } from './waldorf';

// [id, height, Low triangles ceiling, Low bytes ceiling]
const TOWERS: [LandmarkKind, number, number, number][] = [
  ['waldorf', WALDORF_HEIGHT, 1_500, 60_000],
  ['ritz-residences', RITZ_HEIGHT, 1_500, 60_000],
  ['park-avenue', PARK_AVENUE_HEIGHT, 1_500, 60_000],
  ['paramount', PARAMOUNT_HEIGHT, 1_500, 60_000],
  ['buckhead-grand', BUCKHEAD_GRAND_HEIGHT, 1_500, 60_000],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height, triangles, bytes) => {
  it('keeps its height, two draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 1);
      expect(model.draws).toBe(2);
    }
    expect(low.triangles).toBeLessThanOrEqual(triangles);
    expect(low.bytes).toBeLessThanOrEqual(bytes);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 8);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night and uses no textures', () => {
    const model = createLandmarkScene(id, true);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });
});

describe('the far form every tower shares', () => {
  it('is one 12-triangle box in the landmark material, reused by all five', () => {
    const forms = [waldorfFar, ritzResidencesFar, parkAvenueFar, paramountFar, buckheadGrandFar]
      .map(far => far().children[0] as Mesh);
    for (const mesh of forms) {
      expect(mesh.geometry).toBe(forms[0].geometry);
      expect(mesh.material).toBeInstanceOf(StaticLandmarkMaterial);
    }
    expect(forms[0].geometry.getAttribute('position').count / 3).toBe(12);
    const bytes = Object.values(forms[0].geometry.attributes).reduce((n, attribute) => n + attribute.array.byteLength, 0);
    expect(bytes).toBe(648);
  });
});
