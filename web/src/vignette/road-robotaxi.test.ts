import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  TAXI_CLEARANCE, TAXI_HEIGHT, TAXI_LENGTH, TAXI_POD_HEIGHT, TAXI_TYRE_DIAMETER, TAXI_WHEELBASE,
  TAXI_WIDTH, roadRobotaxiGeometry,
} from './road-robotaxi';

describe('electric minivan robotaxi', () => {
  it('preserves the measured body, clearance and pod heights in one budgeted mesh', () => {
    const geo = roadRobotaxiGeometry();
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    const pos = geo.getAttribute('position'), kind = geo.getAttribute('aKind');
    let front = -Infinity, rear = Infinity, clearance = Infinity, roof = 0;
    const groundContacts: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (kind.getX(i) === 0) {
        front = Math.max(front, z);
        rear = Math.min(rear, z);
      }
      if (Math.abs(x) < .64) clearance = Math.min(clearance, y);
      if (Math.abs(y) < 1e-5) groundContacts.push(z);
      if (Math.abs(x) < .01 && z < -.45) roof = Math.max(roof, y);
    }
    expect(front - rear).toBeCloseTo(TAXI_LENGTH, 3);
    expect(max.x - min.x).toBeCloseTo(TAXI_WIDTH, 3);
    expect(roof).toBeCloseTo(TAXI_HEIGHT, 3);
    expect(max.y).toBeCloseTo(TAXI_POD_HEIGHT, 3);
    expect(clearance).toBeCloseTo(TAXI_CLEARANCE, 3);
    expect(Math.max(...groundContacts) - Math.min(...groundContacts)).toBeCloseTo(TAXI_WHEELBASE, 3);
    expect(geo.index!.count / 3).toBeLessThanOrEqual(3110);
    expect(geo.groups).toHaveLength(0);
    geo.dispose();
  });

  it('seats both tyres just below their arches and shows the correct lamp faces', () => {
    const geometry = roadRobotaxiGeometry();
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    const kind = geometry.getAttribute('aKind');
    for (const axle of [-1.48, TAXI_WHEELBASE - 1.48]) {
      const ray = new Raycaster(new Vector3(.94, TAXI_TYRE_DIAMETER + .002, axle), new Vector3(0, 1, 0));
      const arch = ray.intersectObject(mesh)[0];
      expect(arch?.point.y).toBeCloseTo(TAXI_TYRE_DIAMETER + .027, 3);
    }
    for (const [x, y, sign, lamp] of [[.45, .902, 1, 1], [0, .989, -1, 2]]) {
      const hit = new Raycaster(new Vector3(x, y, 5 * sign), new Vector3(0, 0, -sign)).intersectObject(mesh)[0];
      expect(hit?.face && kind.getX(hit.face.a)).toBe(lamp);
    }
    geometry.dispose();
    material.dispose();
  });
});
