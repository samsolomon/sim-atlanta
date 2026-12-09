import { Matrix4 } from 'three';
import type { Builder, P2 } from '../vignette/geom';

export function edge(a: P2, c: P2) {
  const dx = c[0] - a[0], dz = c[1] - a[1];
  return { ...frame(a[0], a[1], Math.atan2(-dz, dx)), length: Math.hypot(dx, dz) };
}

/** Local width across the front and depth into the building, both in metres. */
export function frame(x: number, z: number, angle: number) {
  const matrix = new Matrix4().makeRotationY(angle).setPosition(x, 0, z);
  const plan = (u: number, v: number): P2 =>
    [x + u * Math.cos(angle) + v * Math.sin(angle), z - u * Math.sin(angle) + v * Math.cos(angle)];
  function box(b: Builder, u: number, v: number, w: number, d: number, lo: number, hi: number, colour: string) {
    b.box(w, hi - lo, d, u, (hi + lo) / 2, v, colour, matrix);
  }
  function pane(b: Builder, u: number, v: number, width: number, lo: number, hi: number, colour: string) {
    const left = plan(u-width/2, v), right = plan(u+width/2, v);
    b.quad([left[0],lo,left[1]], [right[0],lo,right[1]], [right[0],hi,right[1]], [left[0],hi,left[1]], colour);
  }
  return { box, plan, pane };
}
