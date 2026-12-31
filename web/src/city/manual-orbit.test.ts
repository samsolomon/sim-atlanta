import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { alignOrbit } from './manual-orbit';

it('preserves pan inertia at an interior height handover and stops it at the perimeter', () => {
  const target = new Vector3(400, 10, -1701), eye = new Vector3(400, 110, -1401);
  const pan = new Vector3(0, 0, -25);
  alignOrbit(target, eye, target, 14, pan);
  expect(pan.z).toBe(-25);
  expect(target.y).toBe(14);
  expect(eye.y).toBe(114);
  target.z = -6600;
  eye.z = -6300;
  alignOrbit(target, eye, { x: 400, z: -6500 }, 14, pan);
  expect(pan.length()).toBe(0);
  expect(target.z).toBe(-6500);
  expect(eye.z).toBe(-6200);
});
