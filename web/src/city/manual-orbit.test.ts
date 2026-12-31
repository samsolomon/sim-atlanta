import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { alignOrbit, ManualHeight } from './manual-orbit';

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

it('keeps the last height while white is missing and eases only the handover, even at rest', () => {
  const h = new ManualHeight();
  expect(h.sample(10, null, 'paper')).toBe(10);
  expect(h.sample(10, 20, 'paper')).toBe(10);
  expect(h.advance(500)).toBeGreaterThan(0);
  expect(h.sample(10, 20, 'paper')).toBeLessThan(15); // a stalled frame cannot finish the blend
  for (let i = 0; i < 20; i++) h.advance(16);
  expect(h.sample(20, 21, 'paper')).toBe(21); // ordinary slope
  expect(h.sample(21, 15, 'mounted')).toBe(21);
  let y = 21;
  for (let i = 0; i < 15; i++) {
    const delta = h.advance(1000 / 60);
    expect(Math.abs(delta)).toBeLessThan(0.61);
    y += delta;
    expect(h.sample(y, 15, 'mounted')).toBeCloseTo(y);
  }
  expect(y).toBeCloseTo(15);
  expect(h.sample(y, 14, 'mounted')).toBeCloseTo(14);
});

it('reverses cleanly mid-handover and clears any residual when Follow takes over', () => {
  const h = new ManualHeight();
  h.sample(12, 12, 'paper');
  expect(h.sample(12, 30, 'mounted')).toBe(12);
  const y = 12 + h.advance(40);
  expect(h.sample(y, 10, 'paper')).toBeCloseTo(y);
  h.reset();
  expect(h.advance(40)).toBe(0);
  expect(h.sample(50, 50, 'mounted')).toBe(50);
});

it.each([27.7, 18.3, -27.7, 2])('caps every arrival step across a %s m change, including stalled frames', rise => {
  const h = new ManualHeight();
  let y = -89.8;
  const ground = y + rise;
  h.sample(y, y, 'plinth');
  expect(h.sample(y, ground, 'mounted')).toBeCloseTo(y);
  const intervals = [11, 578, 23, 66, 11, 11, 12, 22];
  let frames = 0;
  while (frames < 100) {
    const dy = h.advance(intervals[frames] ?? 33);
    if (!dy) break;
    expect(dy * Math.sign(rise)).toBeGreaterThan(0);
    expect(Math.abs(dy)).toBeLessThan(1);
    y += dy;
    expect(h.sample(y, ground, 'mounted')).toBeCloseTo(y);
    frames++;
  }
  expect(y).toBeCloseTo(ground);
  expect(frames).toBeLessThan(100);
  expect(h.advance(16)).toBe(0);
});

it('scales the ease from 250 to 900 ms for larger height differences', () => {
  for (const [rise, duration] of [[2, 250], [15, 480], [40, 900]]) {
    const h = new ManualHeight();
    h.sample(0, 0, 'plinth');
    h.sample(0, rise, 'mounted');
    for (let ms = 0; ms < duration; ms += 10) expect(h.advance(10)).toBeGreaterThan(0);
    expect(h.advance(10)).toBe(0);
  }
});
