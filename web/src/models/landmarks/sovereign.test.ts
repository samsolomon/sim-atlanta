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

  it('keeps the same nineteen recessed northwest balcony slabs at both detail tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('sovereign', low);
      const body = model.group.children[0] as Mesh;
      const positions = body.geometry.getAttribute('position');
      const slabLevels = new Set<number>();
      for (let i = 0; i < positions.count; i++) {
        const y = positions.getY(i);
        if (Math.abs(positions.getX(i) + 24.7) < .001 && Math.abs(positions.getZ(i) + 11.6) < .001) {
          const floor = Math.round((y - 105.4) / 3.92);
          if (Math.abs(y - (105.4 + floor * 3.92)) < .001) slabLevels.add(floor);
        }
      }
      expect([...slabLevels].sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i));
      model.dispose();
    }
  });

  it('joins the main glass wall flush at the office roof and exposes the club lamps', () => {
    const model = createLandmarkScene('sovereign', false);
    const [body, lamps] = model.group.children as Mesh[];
    const positions = body.geometry.getAttribute('position');
    const heightsAtCorner = Array.from({ length: positions.count }, (_, i) => i)
      .filter(i => Math.abs(positions.getX(i) + 29) < .001 && Math.abs(positions.getZ(i) + 6) < .001)
      .map(i => positions.getY(i));
    expect(heightsAtCorner).toContain(9.5);
    expect(heightsAtCorner).toContain(104);
    expect(heightsAtCorner).toContain(180);

    // The outward normal of the reversed club face is (-4, 9), in the x/z plane.
    const panes = lamps.geometry.getAttribute('position');
    let clubVertices = 0;
    for (let i = 0; i < panes.count; i++) {
      const y = panes.getY(i);
      if (y <= 104.2 || y >= 106 || panes.getZ(i) <= 20) continue;
      const normalDistance = (-4 * (panes.getX(i) + 20) + 9 * (panes.getZ(i) - 26)) / Math.sqrt(97);
      if (Math.abs(normalDistance - .07) < .001) clubVertices++;
    }
    expect(clubVertices).toBe(18);
    model.dispose();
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
