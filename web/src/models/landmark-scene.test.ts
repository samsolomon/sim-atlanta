import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from './landmark-scene';

describe('Terminus in the Model Lab', () => {
  it('retains the measured roof and district extents on both tiers', () => {
    const low = createLandmarkScene('terminus', true);
    const high = createLandmarkScene('terminus', false);
    for (const model of [low, high]) {
      const box = new Box3().setFromObject(model.group);
      expect(box.max.y).toBeCloseTo(147.9, 3);
      expect(box.min.z).toBeCloseTo(-113.27, 3);
      expect(box.max.z).toBeCloseTo(118, 3);
      expect(model.draws).toBe(2);
      expect(model.bytes).toBeLessThan(1_200_000);
    }
    expect(low.triangles).toBeLessThan(high.triangles);
    expect(high.triangles).toBeLessThan(10_000);
    for (const model of [low, high]) model.dispose();
  });

  it('keeps the upright crown wing blue and lights the diagonal separately from its rooms', () => {
    const model = createLandmarkScene('terminus', false);
    const countWingPanes = (mesh: Mesh, x: number) => {
      const position = mesh.geometry.getAttribute('position');
      let triangles = 0;
      for (let i = 0; i < position.count; i += 3) {
        if ([i, i + 1, i + 2].every(v =>
          Math.abs(position.getX(v) - x) < .001 && position.getY(v) >= 68 && position.getZ(v) >= 67.699,
        )) triangles++;
      }
      return triangles;
    };
    const [shell, lamps] = model.group.children as Mesh[];
    expect(countWingPanes(shell, 30.07)).toBeGreaterThan(100);
    expect(countWingPanes(lamps, 30.07)).toBeGreaterThan(0);
    expect(countWingPanes(lamps, 30.07)).toBeLessThan(countWingPanes(shell, 30.07) / 8);
    expect(countWingPanes(lamps, 30.18)).toBe(2);
    model.dispose();
  });

  it('switches the existing panes between reflected daylight and emissive night', () => {
    const model = createLandmarkScene('terminus', false);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.map(material => material.emissiveIntensity)).toEqual([1, 0]);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.dispose();
  });
});
