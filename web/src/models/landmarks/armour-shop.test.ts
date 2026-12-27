import { Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { TRACK_GAUGE, TRACK_RAIL_LIFT, TRACK_BALLAST_LIFT } from '../../terrain/track-bed';
import { createLandmarkScene } from '../landmark-scene';
import { approachMeshName, shopShellName } from './armour-shop';
import { shopRoads } from './armour-shop-plan';

function cost(mesh: Mesh) {
  return [
    mesh.geometry.getAttribute('position').count / 3,
    Object.values(mesh.geometry.attributes).reduce((bytes, attribute) => bytes + attribute.array.byteLength, 0),
  ];
}

describe('Armour shop Model Lab fixture', () => {
  it.each([[true, 1800, 97_200], [false, 4500, 243_000]] as const)(
    'keeps the shell and lamps under the offline price for low=%s',
    (low, trianglesCap, byteCap) => {
      const model = createLandmarkScene('armour-shop', low);
      try {
        const shell = model.group.getObjectByName(shopShellName)!;
        const partCosts = shell.children.map(child => cost(child as Mesh));
        expect(partCosts).toHaveLength(2);
        expect(partCosts.reduce((n, [triangles]) => n + triangles, 0)).toBeLessThanOrEqual(trianglesCap);
        expect(partCosts.reduce((n, [, bytes]) => n + bytes, 0)).toBeLessThanOrEqual(byteCap);
        expect(model.draws).toBe(3);
        const lamps = shell.children[1] as Mesh;
        const light = lamps.material as MeshLambertMaterial;
        model.setNight(0);
        expect(light.emissiveIntensity).toBe(0);
        model.setNight(1);
        expect(light.emissiveIntensity).toBeGreaterThan(0);
      } finally {
        model.dispose();
      }
    },
  );

  it.each([true, false])('keeps both rails continuous and all fourteen openings clear for low=%s', low => {
    const model = createLandmarkScene('armour-shop', low);
    try {
      model.group.updateMatrixWorld(true);
      const shell = model.group.getObjectByName(shopShellName)!;
      const track = model.group.getObjectByName(approachMeshName)!;
      const ray = new Raycaster();
      expect(shopRoads).toHaveLength(7);
      for (const { passage } of shopRoads) {
        for (const [index, [x, z]] of passage.entries()) {
          const direction = index === 0 ? 1 : -1;
          ray.far = 4;
          ray.set(new Vector3(x - direction * 2, 2.5, z), new Vector3(direction, 0, 0));
          expect(ray.intersectObject(shell, true)).toHaveLength(0);
          ray.set(new Vector3(x - direction * 2, 6, z), new Vector3(direction, 0, 0));
          expect(ray.intersectObject(shell, true).length).toBeGreaterThan(0);
          for (const offset of [-TRACK_GAUGE / 2, TRACK_GAUGE / 2]) {
            for (const dx of [-.4, .4]) {
              ray.set(new Vector3(x + dx, 1, z + offset), new Vector3(0, -1, 0));
              const [hit] = ray.intersectObject(track);
              expect(hit?.point.y).toBeCloseTo(TRACK_BALLAST_LIFT + TRACK_RAIL_LIFT, 3);
            }
          }
        }
      }
      for (const mesh of [...shell.children, track] as Mesh[]) {
        const normals = mesh.geometry.getAttribute('normal');
        for (let i = 0; i < normals.count; i++) {
          const length = Math.hypot(normals.getX(i), normals.getY(i), normals.getZ(i));
          if (!Number.isFinite(length) || length < .98) throw new Error(`Invalid face normal at vertex ${i}`);
        }
      }
    } finally {
      model.dispose();
    }
  });
});
