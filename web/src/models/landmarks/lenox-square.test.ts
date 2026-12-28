import { InstancedMesh, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';

const price = (id: 'lenox-square' | 'lenox-square-far', low: boolean) => {
  const scene = createLandmarkScene(id, low);
  const out = { triangles: scene.triangles, draws: scene.draws, bytes: scene.bytes };
  scene.dispose();
  return out;
};

describe('Lenox Square lab model', () => {
  it('stays under the Low ceilings, with High at most six times Low', () => {
    const low = price('lenox-square', true), high = price('lenox-square', false);
    expect(low.triangles).toBeLessThanOrEqual(4000);
    expect(low.draws).toBeLessThanOrEqual(4);
    expect(low.bytes).toBeLessThanOrEqual(200_000);
    expect(high.draws).toBeLessThanOrEqual(4);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('has a far form under 100 triangles in one draw', () => {
    const far = price('lenox-square-far', true);
    expect(far.triangles).toBeLessThan(100);
    expect(far.draws).toBe(1);
  });

  it('counts every instance and leaves the lab stage out of the price', () => {
    const scene = createLandmarkScene('lenox-square', true);
    let drawn = 0, staged = 0;
    scene.group.traverse(object => {
      if (!(object instanceof Mesh)) return;
      const triangles = object.geometry.getAttribute('position').count / 3;
      if (object.userData.labOnly) staged += triangles;
      else drawn += triangles * (object instanceof InstancedMesh ? object.count : 1);
    });
    expect(staged).toBeGreaterThan(0);
    expect(scene.triangles).toBe(drawn);
    scene.dispose();
  });
});
