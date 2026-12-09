import { Plane, Vector3 } from 'three';

/** Padding for City shader keys. Even the plinth and underground track are far above y = -10,000 km. */
export function neverClip(count: number) {
  return Array.from({ length: count }, () => new Plane(new Vector3(0, 1, 0), 1e7));
}
