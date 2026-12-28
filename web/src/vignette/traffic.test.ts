import { InstancedMesh, Matrix4 } from 'three';
import { expect, it } from 'vitest';
import { PIN_TO_TRAILER_CENTRE, roadSemiGeometry, roadTractorGeometry, roadTrailerGeometry, SEMI_LENGTH, TRACTOR_LENGTH, TRACTOR_TO_PIN } from './road-semi';
import { ParkedCars } from './traffic';

it.each([false, true])('keeps parked draws packed and preserves occupied stall poses (near=%s)', near => {
  const parked = new ParkedCars(Array.from({ length: 40 }, (_, i) => ({ x: i * 4, y: 0, z: 10, ang: 0 })), near);
  const meshes = parked.group.children as InstancedMesh[];
  const matrix = new Matrix4();
  const positions = () => meshes.flatMap(mesh => Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    expect(matrix.determinant()).toBeCloseTo(1);
    return matrix.elements[12];
  }));
  const day = positions();
  parked.update(1, false);
  const night = positions();
  expect(night.length).toBeGreaterThan(0);
  expect(night.length).toBeLessThan(day.length);
  expect(day).toEqual(expect.arrayContaining(night));
  parked.update(12, false);
  expect(positions()).toEqual(day);
});

it.each([false, true])('keeps both pieces of the articulated semi joined at its kingpin (near=%s)', near => {
  const tractor = roadTractorGeometry(near);
  const trailer = roadTrailerGeometry(near);
  const coupled = roadSemiGeometry({ near });
  tractor.computeBoundingBox();
  trailer.computeBoundingBox();
  // With the kingpin at world z=0, these mounts reproduce the two ends of the coupled rig.
  const nose = tractor.boundingBox!.max.z + TRACTOR_TO_PIN;
  const tail = trailer.boundingBox!.min.z - PIN_TO_TRAILER_CENTRE;
  expect(nose - tail).toBeCloseTo(SEMI_LENGTH, 1);
  expect(nose).toBeCloseTo(TRACTOR_LENGTH / 2 + TRACTOR_TO_PIN, 1);
  expect(tractor.index!.count + trailer.index!.count).toBe(coupled.index!.count);
  tractor.dispose();
  trailer.dispose();
  coupled.dispose();
});
