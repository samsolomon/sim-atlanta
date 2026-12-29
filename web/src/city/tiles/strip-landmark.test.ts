import { Mesh, MeshLambertMaterial, PerspectiveCamera, Vector3, Group, InstancedMesh, BoxGeometry, Matrix4, Color } from 'three';
import { describe, expect, it } from 'vitest';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { Builder } from '../../vignette/geom';
import { cost, limits, Selection } from './selection';
import { formCost, mergeForm, StripLandmark, type StripLandmarkSpec } from './strip-landmark';

function model() {
  const shell = new Builder(), lamps = new Builder();
  shell.quad([0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0], '#808080');
  lamps.quad([0, 2, 0], [0, 3, 0], [1, 3, 0], [1, 2, 0], '#202020');
  const box = new BoxGeometry().toNonIndexed(), boxes = new InstancedMesh(box, new MeshLambertMaterial(), 1);
  boxes.setMatrixAt(0, new Matrix4().makeTranslation(10, 0, 0));
  boxes.setColorAt(0, new Color('#ff0000'));
  return new Group().add(new Mesh(shell.geometry(), new StaticLandmarkMaterial()),
    new Mesh(lamps.geometry(), new MeshLambertMaterial()), boxes);
}
const spec: StripLandmarkSpec = {
  id: 'test', origin: [100, -30, -200], turn: 0, enter: 1800, leave: 2100,
  farCost: cost(1024, 4, 1), nearCost: cost(4096, 16), build: () => mergeForm(model()),
};

describe('strip landmark', () => {
  it('merges a model into one geometry, marking only the lamp mesh to light', () => {
    const { geometry, lit } = mergeForm(model());
    expect(geometry.attributes.position.count).toBe(6 + 6 + 36);
    expect(Array.from(lit)).toEqual([6, 7, 8, 9, 10, 11]);
    expect(geometry.attributes.position.getX(12)).toBeGreaterThan(9);
    expect(geometry.attributes.color.getX(12)).toBeCloseTo(1, 2);
    expect(formCost(geometry).triangles).toBe(16);
  });

  it('loads near on approach, lights after dark and gives its room back', () => {
    const selection = new Selection('low'), night = { value: 0 };
    const landmark = new StripLandmark(spec, night, selection, null);
    const camera = new PerspectiveCamera();
    const at = (distance: number) => {
      camera.position.fromArray(spec.origin).add(new Vector3(0, distance, 0));
      landmark.update(camera);
    };
    at(4000);
    expect(landmark.children).toHaveLength(1);
    at(1000);
    expect(landmark.children).toHaveLength(2);
    expect(selection.total()).toEqual(spec.nearCost);
    at(2000);
    expect(landmark.children).toHaveLength(2);
    const near = landmark.children[1] as Mesh, colour = near.geometry.attributes.color;
    const day = colour.getX(6);
    night.value = 1;
    at(1000);
    expect(colour.getX(6)).toBeGreaterThan(1);
    expect(colour.getX(0)).toBeLessThan(1);
    night.value = 0;
    at(1000);
    expect(colour.getX(6)).toBeCloseTo(day, 3);
    at(2200);
    expect(landmark.children).toHaveLength(1);
    expect(landmark.children[0].visible).toBe(true);
    expect(selection.total()).toEqual(cost(0));
    landmark.dispose();
  });

  it('keeps the far form when the ledger has no room', () => {
    const selection = new Selection('low');
    selection.charge('full', cost(0, limits.low.triangles));
    const landmark = new StripLandmark(spec, { value: 0 }, selection, null);
    const camera = new PerspectiveCamera();
    camera.position.fromArray(spec.origin);
    landmark.update(camera);
    expect(landmark.children).toHaveLength(1);
    expect(landmark.children[0].visible).toBe(true);
    landmark.dispose();
  });
});
