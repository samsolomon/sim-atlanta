import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import {
  CROSSOVER_CLEARANCE, CROSSOVER_HEIGHT, CROSSOVER_LENGTH, CROSSOVER_PAINTS, CROSSOVER_WHEELBASE, CROSSOVER_WIDTH,
  roadElectricCrossoverGeometry, roadElectricCrossoverTrafficGeometry,
} from './road-electric-crossover';

describe('Model Y-like electric crossover', () => {
  it('fits the reference proportions in one indexed geometry within the Lab triangle budget', () => {
    const geo = roadElectricCrossoverGeometry();
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const position = geo.getAttribute('position');
    const kind = geo.getAttribute('aKind');
    let bodyWidth = 0;
    let underbody = Infinity;
    let rearGlassTop = 0;
    let roofPeakZ = 0;
    const contactZ = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      if (kind.getX(i) === 0 && Math.abs(position.getZ(i) - .95) > .2) {
        bodyWidth = Math.max(bodyWidth, 2 * Math.abs(x));
      }
      if (Math.abs(y) < 1e-5) contactZ.push(z);
      if (Math.abs(x) < .60) underbody = Math.min(underbody, y);
      if (Math.abs(y - CROSSOVER_HEIGHT) < 1e-5) roofPeakZ = z;
      if (Math.abs(x) < .01 && z < -1.5 && z > -1.6) rearGlassTop = Math.max(rearGlassTop, y);
    }
    expect(box.max.z - box.min.z).toBeCloseTo(CROSSOVER_LENGTH, 1);
    expect(box.max.y).toBeCloseTo(CROSSOVER_HEIGHT, 3);
    expect(bodyWidth).toBeCloseTo(CROSSOVER_WIDTH, 3);
    expect(Math.max(...contactZ) - Math.min(...contactZ)).toBeCloseTo(CROSSOVER_WHEELBASE, 3);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(underbody).toBeCloseTo(CROSSOVER_CLEARANCE, 3);
    expect(roofPeakZ).toBeCloseTo(-.34, 2);
    expect(rearGlassTop).toBeCloseTo(1.480, 3);
    expect(geo.index!.count / 3).toBeLessThanOrEqual(4000);
    expect(geo.groups).toHaveLength(0);
    geo.dispose();
  });

  it('shares one smooth vertex across the rear haunch panels', () => {
    const geometry = roadElectricCrossoverGeometry();
    const position = geometry.getAttribute('position');
    const matches = [];
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getX(i) - .96) < 1e-5 &&
          Math.abs(position.getY(i) - .953) < 1e-5 &&
          Math.abs(position.getZ(i) + 1.6) < 1e-5) matches.push(i);
    }
    expect(matches).toHaveLength(1);
    geometry.dispose();
  });

  it.each([
    ['Lab', roadElectricCrossoverGeometry, 4000],
    ['traffic', roadElectricCrossoverTrafficGeometry, 384],
  ] as const)('keeps both light bars visible in the %s mesh within its budget', (_name, build, budget) => {
    const geometry = build(CROSSOVER_PAINTS.blue);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.max.y).toBeCloseTo(CROSSOVER_HEIGHT, 3);
    const position = geometry.getAttribute('position');
    const kind = geometry.getAttribute('aKind');
    const hasHatchCrown = Array.from({ length: position.count }, (_, i) => i).some(i =>
      kind.getX(i) === 3 && Math.abs(position.getX(i)) < 1e-5 &&
      Math.abs(position.getY(i) - 1.282) < 1e-5 && Math.abs(position.getZ(i) + 2.22) < 1e-5);
    expect(hasHatchCrown).toBe(true);
    expect(geometry.index!.count / 3).toBeLessThanOrEqual(budget);
    const material = new MeshBasicMaterial();
    const mesh = new Mesh(geometry, material);
    for (const { y, sign, lamp } of [{ y: .863, sign: 1, lamp: 1 }, { y: 1.084, sign: -1, lamp: 2 }]) {
      const hit = new Raycaster(new Vector3(.35, y, sign * 5), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && kind.getX(hit.face.a)).toBe(lamp);
    }
    geometry.dispose();
    material.dispose();
  });
});
