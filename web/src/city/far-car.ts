// One low shape for every distant car and one for every distant truck. Nose at +z, like the full bodies.
import * as THREE from 'three';
type Face = { p: number[][]; n: number[]; kind: number; c: number[] };
const PAINT = [1, 1, 1], GLASS = [.09, .12, .16];
function box(w: number, y0: number, y1: number, z0: number, z1: number, side: [number, number[]], top: [number, number[]]): Face[] {
  const x = w / 2, f = (p: number[][], n: number[], [kind, c]: [number, number[]]) => ({ p, n, kind, c });
  return [f([[-x, y1, z0], [-x, y1, z1], [x, y1, z1], [x, y1, z0]], [0, 1, 0], top),
    f([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], [1, 0, 0], side), f([[-x, y0, z1], [-x, y1, z1], [-x, y1, z0], [-x, y0, z0]], [-1, 0, 0], side),
    f([[-x, y0, z1], [x, y0, z1], [x, y1, z1], [-x, y1, z1]], [0, 0, 1], side), f([[x, y0, z0], [-x, y0, z0], [-x, y1, z0], [x, y1, z0]], [0, 0, -1], side)];
}
const lamp = (w: number, y0: number, y1: number, z: number, kind: number): Face => { const x = w / 2, s = Math.sign(z);
  return { p: s > 0 ? [[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]] : [[x, y0, z], [-x, y0, z], [-x, y1, z], [x, y1, z]], n: [0, 0, s], kind, c: PAINT }; };
function geometry(faces: Face[]) {
  const at: number[] = [], n: number[] = [], c: number[] = [], k: number[] = [];
  for (const f of faces) for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...f.p[i]); n.push(...f.n); c.push(...f.c); k.push(f.kind); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(k, 1));
  return g;
}
export const farCar = () => geometry([...box(1.84, .3, .98, -2.38, 2.38, [0, PAINT], [0, PAINT]), ...box(1.56, .98, 1.46, -1.5, .95, [3, GLASS], [0, PAINT]), lamp(1.7, .62, .8, 2.4, 1), lamp(1.7, .68, .86, -2.4, 2)]);
/** Drawn for the 22.97 m semi; a box truck is the same shape, shortened. Kind 6 takes the semi's van paint (vehicles.ts). */
export const FAR_TRUCK_LENGTH = 22.97;
export const farTruck = () => geometry([...box(2.55, 1.1, 4.05, -11.4, 5.2, [6, [.88, .88, .86]], [6, [.93, .93, .91]]), ...box(2.45, .6, 3.3, 5.9, 11.4, [0, PAINT], [0, PAINT]), lamp(2.2, .8, 1.05, 11.43, 1), lamp(2.3, .85, 1.1, -11.43, 2)]);
