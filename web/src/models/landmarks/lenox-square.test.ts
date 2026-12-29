import { Box3, InstancedMesh, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createLenoxSquare, lenoxGround } from './lenox-square';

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

  it('has no opening under the eaves of the glazed spine', () => {
    for (const low of [true, false]) {
      const scene = createLandmarkScene('lenox-square', low);
      scene.group.rotation.set(0, 0, 0); // cast in the mall's own frame
      scene.group.updateMatrixWorld(true);
      // Just above the 17.7 m north roof, from either side towards the spine's centre line at u = 27.
      for (const [from, direction] of [[0, 1], [54, -1]]) for (const v of [-190, -170, -150]) {
        const ray = new Raycaster(new Vector3(from, 18.4, v), new Vector3(direction, 0, 0), 0, 27);
        expect(ray.intersectObject(scene.group, true).some(hit => Math.abs(hit.point.x - 27) <= 9.1)).toBe(true);
      }
      scene.dispose();
    }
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

describe('Lenox Square placed form', () => {
  const footing = (u: number, v: number) => lenoxGround(u, v) - .8;
  it('has no stage or instances, and only its walls move down', () => {
    for (const far of [false, true]) {
      const lab = createLenoxSquare(true, far).group, placed = createLenoxSquare(true, far, { footing }).group;
      placed.traverse(object => {
        expect(object.userData.labOnly).toBeUndefined();
        expect(object).not.toBeInstanceOf(InstancedMesh);
      });
      const range = (group: typeof lab) => {
        const box = new Box3();
        group.traverse(object => {
          if (object instanceof Mesh && !(object instanceof InstancedMesh) && !object.userData.labOnly) box.expandByObject(object);
        });
        return box;
      };
      expect(range(placed).max.y).toBeCloseTo(range(lab).max.y, 1);
      if (far) expect(range(placed).min.y).toBeCloseTo(range(lab).min.y - .8, 1);
    }
  });
});
