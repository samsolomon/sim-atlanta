import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { measureLandmark } from '../landmark-scene';
import { createAmliAtlanticStation, createAmliAtlanticStationFar, PODIUM_FOOT, ROOF_MAIN, ROOF_SOUTH } from './amli-atlantic-station';

describe('AMLI Atlantic Station in the Model Lab', () => {
  it('stays inside its Low and High budgets, from the podium foot to the roof', () => {
    const low = measureLandmark(createAmliAtlanticStation(true));
    const high = measureLandmark(createAmliAtlanticStation(false));
    expect(low.draws).toBe(2);
    expect(high.draws).toBe(3);
    for (const model of [low, high]) {
      model.group.updateMatrixWorld(true);
      const box = new Box3();
      for (const o of model.group.children) if (!o.userData.labOnly) box.expandByObject(o);
      expect(box.min.y).toBeCloseTo(PODIUM_FOOT, 3);
      // Roof houses and condensers stand a little over the parapet.
      expect(box.max.y).toBeGreaterThanOrEqual(ROOF_MAIN);
      expect(box.max.y).toBeLessThan(ROOF_MAIN + 2);
    }
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    expect(high.triangles).toBeLessThanOrEqual(16_000);
    low.dispose();
    high.dispose();
  });

  it.each([true, false])('steps the terraces down to the south and keeps the south wing lower (low=%s)', low => {
    const model = measureLandmark(createAmliAtlanticStation(low));
    model.group.updateMatrixWorld(true);
    const roofAt = (x: number, z: number) => 60 - new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0))
      .intersectObjects(model.group.children.filter(o => !o.userData.labOnly))[0].distance;
    const heights = [-29, -20, -11, -2, 7].map(z => roofAt(20 + z * .17, z));
    for (let i = 1; i < heights.length; i++) expect(heights[i]).toBeLessThan(heights[i - 1] - 2);
    expect(roofAt(-33, 3)).toBeCloseTo(ROOF_MAIN - .7, 1);
    expect(roofAt(8, 45)).toBeCloseTo(ROOF_SOUTH - .7, 1);
    model.dispose();
  });

  it.each([true, false])('lights up only at night (low=%s)', low => {
    const model = measureLandmark(createAmliAtlanticStation(low));
    const lamps = model.group.children.slice(1).filter(o => !o.userData.labOnly)
      .map(o => (o as Mesh).material as MeshLambertMaterial);
    for (const material of lamps) expect(material.emissiveIntensity).toBe(0);
    model.setNight(1);
    for (const material of lamps) expect(material.emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });

  it.each([true, false])('winds its roofs to face the sky (low=%s)', low => {
    const model = measureLandmark(createAmliAtlanticStation(low));
    model.group.updateMatrixWorld(true);
    const [hit] = new Raycaster(new Vector3(-33, 60, 3), new Vector3(0, -1, 0))
      .intersectObjects(model.group.children.filter(o => !o.userData.labOnly));
    expect(hit.face!.normal.y).toBeGreaterThan(.9);
    model.dispose();
  });

  // Either side of the panes' own diagonals, on both arms of the Market Street plinth.
  it.each([true, false])('keeps the plinth cap off the first balcony slab (low=%s)', low => {
    const model = measureLandmark(createAmliAtlanticStation(low));
    model.group.updateMatrixWorld(true);
    for (const [x, z] of [[-35.5, 55], [-35.5, 54.1], [-30, 59.5], [-31.3, 59.6]]) {
      const ys = new Raycaster(new Vector3(x, 8, z), new Vector3(0, -1, 0))
        .intersectObjects(model.group.children.filter(o => !o.userData.labOnly))
        .map(hit => hit.point.y).filter(y => y > 6.5);
      // Low's balconies have no slab, so only the cap is under the ray there.
      expect(ys.length).toBeGreaterThanOrEqual(low ? 0 : 2);
      for (let i = 1; i < ys.length; i++) expect(ys[i - 1] - ys[i]).toBeGreaterThan(.02);
    }
    model.dispose();
  });

  it('stands on Lab ground all round its foot', () => {
    const model = measureLandmark(createAmliAtlanticStation(false));
    model.group.updateMatrixWorld(true);
    const ground = model.group.children.filter(o => o.userData.labOnly);
    for (const [x, z] of [[40, 30], [37, 45], [38, 55], [20, 62], [-10, 50]]) {
      expect(new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObjects(ground).length).toBeGreaterThan(0);
    }
    model.dispose();
  });

  // The south wing only covers this face east of x = -23.4.
  it.each([true, false])('closes the west wing south face beside the south wing (low=%s)', low => {
    const model = measureLandmark(createAmliAtlanticStation(low));
    model.group.updateMatrixWorld(true);
    const [hit] = new Raycaster(new Vector3(-25.5, 12, 65), new Vector3(0, 0, -1))
      .intersectObjects(model.group.children.filter(o => !o.userData.labOnly));
    expect(hit.point.z).toBeGreaterThan(58.9);
    model.dispose();
  });

  it('keeps Low unpainted', () => {
    const model = measureLandmark(createAmliAtlanticStation(true));
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    model.dispose();
  });

  it('has a far form under 200 triangles', () => {
    const mesh = createAmliAtlanticStationFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(200);
  });
});
