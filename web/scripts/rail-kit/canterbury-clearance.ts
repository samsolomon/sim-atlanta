import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { CAR_GAP, CAR_LENGTH } from '../../src/vignette/cq400';
import { pointAt, type P3 } from './canterbury-track';

// CQ400 bogie centres along the car, cab end positive (cq400.ts).
const FRONT = 7, BACK = -7.75;
/** The swept box: the drawn car with its bellows. It starts above the floor-level switch machines. */
export const CAR = { half: 1.64, bottom: .5, top: 3.92, reach: CAR_LENGTH / 2 + CAR_GAP / 4 + .26 };

/** Car placed by its two bogies on the drawn rails, so yaw, pitch and the end overhang follow. */
export function carPose(rails: readonly P3[], s: number, direction: 1 | -1) {
  const a = new Vector3(...pointAt(rails, s + direction * FRONT)), b = new Vector3(...pointAt(rails, s + direction * BACK));
  const z = a.sub(b).normalize(), x = new Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
  return new Matrix4().makeBasis(x, y, z).setPosition(b.addScaledVector(z, -BACK));
}

export interface Clearance { above: number; at: number; hits: { s: number; at: number[] }[] }

/** Sweep one car along a line past fixed triangles. `above` is the least height between the car's
 * highest point and whatever hangs over its plan outline. `margin` widens the sides. */
export function sweep(rails: readonly P3[], length: number, direction: 1 | -1, geometry: BufferGeometry, step = 1, margin = .25): Clearance {
  const v = geometry.getAttribute('position').array, box = new Map<number, number[]>();
  const cell = (z: number) => Math.floor(z / 16);
  for (let i = 0; i < v.length; i += 9)
    for (let c = cell(Math.min(v[i + 2], v[i + 5], v[i + 8])); c <= cell(Math.max(v[i + 2], v[i + 5], v[i + 8])); c++)
      box.set(c, [...(box.get(c) ?? []), i]);
  const result: Clearance = { above: Infinity, at: 0, hits: [] };
  for (let s = CAR.reach; s <= length - CAR.reach; s += step) {
    const pose = carPose(rails, s, direction), m = pose.clone().invert().elements;
    const seen = new Set<number>(), z = pose.elements[14];
    for (let c = cell(z - 13); c <= cell(z + 13); c++) for (const i of box.get(c) ?? []) {
      if (seen.has(i)) continue;
      seen.add(i);
      let shape = [0, 3, 6].map(k => {
        const [x, y, w] = [v[i + k], v[i + k + 1], v[i + k + 2]];
        return [m[0] * x + m[4] * y + m[8] * w + m[12], m[1] * x + m[5] * y + m[9] * w + m[13], m[2] * x + m[6] * y + m[10] * w + m[14]];
      });
      for (const [axis, limit] of [[0, CAR.half + margin], [2, CAR.reach]] as const) for (const side of [-1, 1]) {
        const inside = (p: number[]) => limit - side * p[axis];
        shape = shape.flatMap((p, k) => {
          const q = shape[(k + 1) % shape.length], [a, b] = [inside(p), inside(q)];
          const cut = a * b < 0 ? [p.map((u, n) => u + (q[n] - u) * a / (a - b))] : [];
          return a >= 0 ? [p, ...cut] : cut;
        });
      }
      if (!shape.length) continue;
      const lo = Math.min(...shape.map(p => p[1])), hi = Math.max(...shape.map(p => p[1]));
      if (hi > CAR.bottom && lo < CAR.top) result.hits.push({ s, at: [v[i], v[i + 1], v[i + 2]] });
      else if (lo >= CAR.top && lo - CAR.top < result.above) Object.assign(result, { above: lo - CAR.top, at: s });
    }
  }
  return result;
}
