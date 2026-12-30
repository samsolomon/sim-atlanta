import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { measureLandmark } from '../landmark-scene';
import { createYardsNorth, createYardsNorthFar, createYardsNorthLab, createYardsSouth, createYardsSouthFar, createYardsSouthLab, NORTH_PENTHOUSE, NORTH_ROOF, SOUTH_PENTHOUSE, SOUTH_ROOF } from './atlantic-yards';
import { STREET } from './yards-garage';

const down = (model: ReturnType<typeof measureLandmark>, x: number, z: number) => {
  model.group.updateMatrixWorld(true);
  return 60 - new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0))
    .intersectObjects(model.group.children.filter(o => !o.userData.labOnly))[0].distance;
};

describe('Atlantic Yards north office in the Model Lab', () => {
  it('stays inside its budgets with a body and a lamps draw', () => {
    const low = measureLandmark(createYardsNorth(true)), high = measureLandmark(createYardsNorth(false));
    expect([low.draws, high.draws]).toEqual([2, 2]);
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    expect(high.triangles).toBeLessThanOrEqual(5_000);
    low.dispose(); high.dispose();
  });

  it.each([true, false])('stands on the deck with a flat roof and a taller penthouse (low=%s)', low => {
    const model = measureLandmark(createYardsNorth(low));
    model.group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model.group);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(NORTH_PENTHOUSE, 1);
    expect(down(model, 12, -13.6)).toBeCloseTo(NORTH_ROOF, 1);
    expect(down(model, 0, -3)).toBeCloseTo(NORTH_PENTHOUSE, 1);
    model.dispose();
  });

  it.each([true, false])('lights its windows only at night (low=%s)', low => {
    const model = measureLandmark(createYardsNorth(low));
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });

  it('keeps the Lab stand-in out of the count', () => {
    const plain = measureLandmark(createYardsNorth(true)), lab = measureLandmark(createYardsNorthLab(true));
    expect(lab.triangles).toBe(plain.triangles);
    plain.dispose(); lab.dispose();
  });

  it('has a one-draw far form under 150 triangles', () => {
    const group = createYardsNorthFar();
    expect(group.children).toHaveLength(1);
    expect((group.children[0] as Mesh).geometry.getAttribute('position').count / 3).toBeLessThan(150);
  });
});

describe('Atlantic Yards south office in the Model Lab', () => {
  it('stays inside its budgets with a body and a lamps draw', () => {
    const low = measureLandmark(createYardsSouth(true)), high = measureLandmark(createYardsSouth(false));
    expect([low.draws, high.draws]).toEqual([2, 2]);
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    expect(high.triangles).toBeLessThanOrEqual(6_000);
    low.dispose(); high.dispose();
  });

  it.each([true, false])('rises from the deck to its roof and penthouse (low=%s)', low => {
    const model = measureLandmark(createYardsSouth(low));
    model.group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model.group);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeLessThan(SOUTH_PENTHOUSE + 1);
    expect(down(model, -40, 5)).toBeCloseTo(SOUTH_ROOF, 1);
    expect(down(model, 10, 0)).toBeCloseTo(SOUTH_PENTHOUSE, 1);
    model.dispose();
  });

  it('keeps the garage base out of the count and stands it on the Lab floor', () => {
    const plain = measureLandmark(createYardsSouth(false)), lab = measureLandmark(createYardsSouthLab(false));
    expect(lab.triangles).toBe(plain.triangles);
    lab.group.updateMatrixWorld(true);
    expect(new Box3().setFromObject(lab.group).min.y).toBeCloseTo(0, 2);
    expect(lab.group.position.y).toBeCloseTo(-STREET, 2);
    plain.dispose(); lab.dispose();
  });

  it('has a one-draw far form under 150 triangles', () => {
    const group = createYardsSouthFar();
    expect(group.children).toHaveLength(1);
    expect((group.children[0] as Mesh).geometry.getAttribute('position').count / 3).toBeLessThan(150);
  });
});

it('keeps the two distant offices under 240 triangles together', () => {
  const count = (group: ReturnType<typeof createYardsNorthFar>) => (group.children[0] as Mesh).geometry.getAttribute('position').count / 3;
  expect(count(createYardsNorthFar()) + count(createYardsSouthFar())).toBeLessThanOrEqual(240);
});
