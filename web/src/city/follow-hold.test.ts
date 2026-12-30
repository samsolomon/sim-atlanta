import { expect, it } from 'vitest';
import { VehicleFollow } from './vehicle-follow';
import { FollowHold } from './follow-hold';

const train = { kind:'train', id:'gold', pathId:'north', tier:'scheduled' } as const;
const camera = { x:865.968, z:-5700 }, aim = { x:912.928, z:-5844.547 };

it.each([1, 5, 10, 30, 60, 600])('closes the gap at %sx without exceeding 48 m per clock second', speed => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  expect(gate.frame(camera, aim, 0, 0, true, false, follow)).toBeUndefined();
  let current = camera;
  for (let t = 16; t < 15000; t += 16) {
    const goal = { x:aim.x, z:aim.z - .025 * t * speed };
    const next = gate.frame(current, goal, t, t * speed, false, false, follow, speed)!;
    expect(Math.hypot(next.x - current.x, next.z - current.z)).toBeLessThanOrEqual(.76801 * speed);
    if (next === goal) {
      expect(t * speed).toBeLessThan(10000);
      return;
    }
    current = next;
  }
  throw Error('Camera never caught up');
});

it('preserves an explicit reduced-motion preset and releases a stopped Follow', () => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  follow.start(train);
  const fix = { ...train, ...aim, cars:[aim], hidden:null };
  expect(follow.frame(fix, () => true, 0, true)).toEqual(aim);
  expect(follow.framingRequested).toBe(false);
  expect(gate.frame(camera, aim, 0, 0, true, true, follow)).toBeUndefined();
  expect(follow.framingRequested).toBe(true);
  expect(gate.frame(camera, aim, 100, 100, false, true, follow)).toBe(aim);
  gate.frame(camera, aim, 200, 200, true, false, follow);
  follow.stop();
  gate.reset();
  expect(gate.frame(camera, aim, 201, 201, false, false, follow)).toBe(aim);
});

it('holds while pending, ends on an unavailable row and never issues a catch-up move', () => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  follow.start(train);
  expect(gate.frame(camera, aim, 0, 0, true, false, follow)).toBeUndefined();
  expect(gate.frame(camera, aim, 30000, 30000, true, false, follow)).toBeUndefined();
  expect(follow.active).toBe(true);
  follow.frame({ ...train, ...aim, cars:[], hidden:null }, () => false, 30001, false);
  expect(follow.phase).toBe('outside');
});

it('hands a time seek back to normal Follow during catch-up', () => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  gate.frame(camera, aim, 0, 0, true, false, follow);
  expect(gate.frame(camera, aim, 16, 16, false, false, follow)).not.toBe(aim);
  const sought = { x: 500, z: -400 };
  expect(gate.frame(camera, sought, 32, 180000, false, false, follow)).toBe(sought);
});

it('keeps pacing at 30× across a 40 ms frame with 2 ms clock jitter', () => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  gate.frame(camera, aim, 0, 0, true, false, follow);
  const next = gate.frame(camera, aim, 40, 1260, false, false, follow)!;
  expect(Math.hypot(next.x - camera.x, next.z - camera.z)).toBeCloseTo(33.6);
});

it.each([0, 36])('eases from rest and lands at the moving aim speed of %i m/s', speed => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  gate.hold(0, 0);
  let current = { x:0, z:0 };
  const velocities: number[] = [];
  for (let t = 20; t <= 25000; t += 20) {
    const goal = { x:244 + speed * t / 1000, z:0 };
    const next = gate.frame(current, goal, t, t, false, false, follow)!;
    velocities.push((next.x - current.x) / .02);
    current = next;
    if (next === goal) break;
  }
  expect(velocities[0]).toBeLessThan(.1);
  expect(velocities[24]).toBeCloseTo(23.28, 1);
  expect(velocities[49]).toBeCloseTo(48, 1);
  expect(velocities.at(-25)).toBeCloseTo((48 + speed) / 2, -1);
  expect(Math.abs(velocities.at(-1)! - speed)).toBeLessThan(1);
  expect(velocities.length).toBeLessThan(1250);
});

it.each([[-6499, -6677], [-6509, -6327]])('reuses the ramp on release from z %i', (z, end) => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  const start = { x:1429, z }, goal = { x:1429, z:end };
  // The host can hold while the next row has no car fix at all.
  gate.hold(0, 0);
  gate.hold(5000, 5000);
  const first = gate.frame(start, goal, 5100, 5100, false, false, follow)!;
  expect(first.z - z).toBeCloseTo(Math.sign(end - z) * .0456, 4);
  expect(start.z).toBe(z);
});

it('does not mistake a 600× link for a seek', () => {
  const gate = new FollowHold(), follow = new VehicleFollow();
  gate.hold(0, 0);
  const goal = { x:1000, z:0 };
  expect(gate.frame({ x:0, z:0 }, goal, 5, 3000, false, false, follow, 600)?.x).toBeCloseTo(120);
});
