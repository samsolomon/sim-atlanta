import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  R2_CLEARANCE, R2_FOLDED_WIDTH, R2_HEIGHT, R2_LENGTH, R2_WHEELBASE, roadR2LikeGeometry,
} from './road-r2-like';

describe('R2-like electric SUV', () => {
  it('holds the documented envelope, ride height and wheelbase in one geometry', () => {
    const geo = roadR2LikeGeometry();
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    const p = geo.getAttribute('position'), kind = geo.getAttribute('aKind');
    let front = -Infinity, rear = Infinity, clearance = Infinity, rearRoof = 0;
    const groundContacts: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (kind.getX(i) === 0) {
        front = Math.max(front, z);
        rear = Math.min(rear, z);
      }
      if (Math.abs(x) < .64) clearance = Math.min(clearance, y);
      if (Math.abs(y) < 1e-5) groundContacts.push(z);
      if (z < -1.8 && Math.abs(x) < .01) rearRoof = Math.max(rearRoof, y);
    }
    expect(front - rear).toBeCloseTo(R2_LENGTH, 3);
    expect(max.z - min.z).toBeLessThan(R2_LENGTH + .025);
    expect(max.x - min.x).toBeCloseTo(R2_FOLDED_WIDTH, 3);
    expect(max.y - min.y).toBeCloseTo(R2_HEIGHT, 3);
    expect(clearance).toBeCloseTo(R2_CLEARANCE, 3);
    expect(Math.max(...groundContacts) - Math.min(...groundContacts)).toBeCloseTo(R2_WHEELBASE, 3);
    expect(rearRoof).toBeGreaterThan(1.65);
    expect(geo.index!.count / 3).toBeLessThanOrEqual(3110);
    expect(geo.groups).toHaveLength(0);
    geo.dispose();
  });

  it('shows the horizontal bars and the outer edge of the front stadium lamp', () => {
    const geometry = roadR2LikeGeometry(), material = new MeshBasicMaterial();
    const mesh = new Mesh(geometry, material);
    const kind = geometry.getAttribute('aKind');
    for (const [x, y, sign, lamp] of [[0, 1.019, 1, 1], [.59, .981, 1, 1], [0, 1.156, -1, 2]]) {
      const hit = new Raycaster(new Vector3(x, y, 5 * sign), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && kind.getX(hit.face.a)).toBe(lamp);
    }
    geometry.dispose();
    material.dispose();
  });
});
