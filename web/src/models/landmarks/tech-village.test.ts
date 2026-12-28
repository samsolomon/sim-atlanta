import { Box3, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createTechVillageFar, PENTHOUSE_TOP, ROOF, VILLAGE_FRAME } from './tech-village';

describe('Atlanta Tech Village in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('tech-village', true);
    const high = createLandmarkScene('tech-village', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(PENTHOUSE_TOP, 3);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(1_300);
    expect(low.bytes).toBeLessThanOrEqual(72_000);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('keeps Low unpainted and lights only at night', () => {
    const model = createLandmarkScene('tech-village', true);
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });

  it('stands the roof shade on posts at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('tech-village', low);
      const position = (model.group.children[0] as Mesh).geometry.getAttribute('position');
      const feet = new Set<string>();
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), z = position.getZ(i);
        if (Math.abs(position.getY(i) - (ROOF - .7)) < .01 && Math.abs(Math.abs(x - 5) - .12) < .01) feet.add(z.toFixed(1));
      }
      expect(feet.size).toBeGreaterThanOrEqual(4);
      model.dispose();
    }
  });

  it('faces southwest toward Piedmont Road', () => {
    const [c, s] = VILLAGE_FRAME.axis;
    // The front normal (local +z) in east/south terms is (-s, c).
    expect(-s).toBeLessThan(-.5);
    expect(c).toBeGreaterThan(.7);
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createTechVillageFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
