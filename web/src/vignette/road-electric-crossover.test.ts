import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import {
  CROSSOVER_HEIGHT, CROSSOVER_LENGTH, CROSSOVER_PAINTS, CROSSOVER_WHEELBASE, CROSSOVER_WIDTH,
  roadElectricCrossoverGeometry,
} from './road-electric-crossover';

describe('Model Y-like electric crossover', () => {
  it('fits the reference proportions in one indexed geometry within the pickup triangle budget', () => {
    const geo = roadElectricCrossoverGeometry();
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const position = geo.getAttribute('position');
    const kind = geo.getAttribute('aKind');
    let bodyWidth = 0;
    const contactZ = [];
    for (let i = 0; i < position.count; i++) {
      if (kind.getX(i) === 0 && Math.abs(position.getZ(i) - .95) > .2) {
        bodyWidth = Math.max(bodyWidth, 2 * Math.abs(position.getX(i)));
      }
      if (Math.abs(position.getY(i)) < 1e-5) contactZ.push(position.getZ(i));
    }
    expect(box.max.z - box.min.z).toBeCloseTo(CROSSOVER_LENGTH, 1);
    expect(box.max.y).toBeCloseTo(CROSSOVER_HEIGHT, 3);
    expect(bodyWidth).toBeCloseTo(CROSSOVER_WIDTH, 3);
    expect(Math.max(...contactZ) - Math.min(...contactZ)).toBeCloseTo(CROSSOVER_WHEELBASE, 3);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(geo.index!.count / 3).toBeLessThanOrEqual(3110);
    expect(geo.groups).toHaveLength(0);
    geo.dispose();
  });

  it('keeps the front and rear lamps visible from their approach angles', () => {
    const geometry = roadElectricCrossoverGeometry(CROSSOVER_PAINTS.blue);
    const material = new MeshBasicMaterial();
    const mesh = new Mesh(geometry, material);
    const kind = geometry.getAttribute('aKind');
    for (const { y, sign, lamp } of [{ y: .779, sign: 1, lamp: 1 }, { y: .899, sign: -1, lamp: 2 }]) {
      const hit = new Raycaster(new Vector3(.35, y, sign * 5), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && kind.getX(hit.face.a)).toBe(lamp);
    }
    geometry.dispose();
    material.dispose();
  });
});
