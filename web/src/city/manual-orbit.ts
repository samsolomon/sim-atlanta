import type { Vector3 } from 'three';

/** Translate the whole orbit. Only a horizontal correction hits an edge. */
export function alignOrbit(target: Vector3, eye: Vector3, point: { x: number; z: number }, y: number, pan?: Vector3) {
  const dx = point.x - target.x, dy = y - target.y, dz = point.z - target.z;
  if (dx || dz) pan?.set(0, 0, 0);
  target.set(point.x, y, point.z);
  eye.x += dx;
  eye.y += dy;
  eye.z += dz;
}
