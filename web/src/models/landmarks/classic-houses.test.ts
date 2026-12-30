import { Box3, Mesh, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { COLUMNS, createGovernorsMansionFar, ROOF_TOP } from './governors-mansion';
import { createHistoryCenterFar, DRUM } from './history-center';
import { createSwanHouseFar, GABLE_TOP } from './swan-house';

const MODELS = [
  { id: 'swan-house', low: 1500, far: createSwanHouseFar },
  { id: 'governors-mansion', low: 1500, far: createGovernorsMansionFar },
  { id: 'history-center', low: 1500, far: createHistoryCenterFar },
] as const;

describe.each(MODELS)('$id in the Model Lab', ({ id, low: ceiling, far }) => {
  it('stays in budget with two draws, High within five times Low', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    for (const model of [low, high]) expect(model.draws).toBe(2);
    expect(low.triangles).toBeLessThanOrEqual(ceiling);
    expect(high.triangles).toBeGreaterThan(low.triangles * 1.5);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 5);
    low.dispose();
    high.dispose();
  });

  it.each([true, false])('lights windows only at night (low=%s)', low => {
    const model = createLandmarkScene(id, low);
    const material = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    model.setNight(1);
    expect(material.emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(material.emissiveIntensity).toBe(0);
    model.dispose();
  });

  it('has a one-box far form', () => {
    const mesh = far().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBe(12);
  });
});

describe('classical details', () => {
  it('gives the mansion thirty columns', () => {
    expect(COLUMNS).toHaveLength(30);
    expect(new Set(COLUMNS.map(c => c.map(v => v.toFixed(2)).join())).size).toBe(30);
  });

  it.each([
    ['swan-house', GABLE_TOP, 1],
    ['governors-mansion', ROOF_TOP + .7, .1],
    ['history-center', DRUM.height + 2, .1],
  ] as const)('%s reaches its expected height and stands on the ground', (id, top, slack) => {
    const model = createLandmarkScene(id, false);
    const box = new Box3().setFromObject(model.group);
    expect(box.min.y).toBeGreaterThanOrEqual(-.01);
    expect(Math.abs(box.max.y - top)).toBeLessThanOrEqual(slack);
    model.dispose();
  });
});
