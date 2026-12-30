import { Vector3 } from 'three';
import { outlineOf } from './parked-forms';
import { parkedMatrix, type ParkedCar } from './parked-cars';

/** A lot car whose tyre stands further than this off its ground is not saved (web/scripts/tiles/park-lenox.mjs). */
export const TYRE_OFF_M = .08;
type Ground = (x: number, z: number) => number;
/** Lot cars are placed this far above the drawn ground, in metres. It counts towards how far a tyre floats. */
const LOT_LIFT_M = .02;
/**
 * A lot's two grounds, from the drawn one: cars are placed on `placed`, a little above it, and their tyres are checked against the drawn
 * ground itself. The layout script takes both from here, so the choice is tested. `map` takes a point from the cars' frame to the ground's.
 */
export function lotGround(drawn: Ground, map = (x: number, z: number) => ({ x, z })) {
  const placed: Ground = (x, z) => drawn(x, z) + LOT_LIFT_M;
  const under: Ground = (x, z) => { const p = map(x, z); return drawn(p.x, p.z); };
  const off = (car: Omit<ParkedCar, 'paint'>) => Math.abs(tyreOff(car, under).off);
  return { placed, off, stands: (car: Omit<ParkedCar, 'paint'>) => off(car) <= TYRE_OFF_M };
}
/** Shares of a tyre's half width and half length that are probed. The ground bends anywhere under a tyre, not only at its middle. */
const ACROSS = [-1, -.5, 0, .5, 1], ALONG = [-1, -.5, 0, .5, 1];
/**
 * The furthest any part of a car's four contact patches stands off the ground, in metres: above 0 it floats, below 0 it is sunk.
 * A patch is as wide as the tyre, out to the face that is drawn, and as long as the flat of the drawn octagon plus a
 * little: half the wheel's radius each way. `ground` is the drawn ground, in the frame the car's place is given in. `at` names the point, right and forward of the car's middle.
 */
export function tyreOff(car: Omit<ParkedCar, 'paint'>, ground: Ground) {
  const { wheel, width, wings = 0 } = outlineOf(car.body)!, stands = parkedMatrix(car), p = new Vector3();
  const half = Math.max(width, wings) + .012 - wheel.x;
  let off = 0, at: [number, number] = [0, 0];
  for (const side of [-1, 1]) for (const axle of [wheel.front, wheel.rear]) for (const a of ACROSS) for (const l of ALONG) {
    const x = side * (wheel.x + a * half), z = axle + l * wheel.r / 2;
    p.set(x, 0, z).applyMatrix4(stands);
    const gap = p.y - ground(p.x, p.z);
    if (Math.abs(gap) > Math.abs(off)) [off, at] = [gap, [x, z]];
  }
  return { off, at };
}
