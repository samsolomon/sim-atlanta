import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';

describe('3344 Peachtree in the Model Lab', () => {
  it('keeps the curved crown, footprint and two draws at both detail tiers', () => {
    const low = createLandmarkScene('sovereign', true);
    const high = createLandmarkScene('sovereign', false);
    for (const model of [low, high]) {
      const box = new Box3().setFromObject(model.group);
      expect(box.max.y).toBeCloseTo(193.6, 3);
      expect(box.min.z).toBeLessThan(-50);
      expect(box.max.z).toBeCloseTo(34, 0);
      expect(model.draws).toBe(2);
      expect(model.bytes).toBeLessThan(1_000_000);
    }
    expect(low.triangles).toBeLessThan(high.triangles);
    expect(high.triangles).toBeLessThan(8_000);
    for (const model of [low, high]) model.dispose();
  });

  it('uses untextured Lambert panes that light up only with the Lab Night control', () => {
    const model = createLandmarkScene('sovereign', false);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.setNight(0);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.dispose();
  });
});
