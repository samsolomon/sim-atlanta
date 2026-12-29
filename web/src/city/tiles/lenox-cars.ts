import type { Tier } from './selection';
import type { ParkedCar } from '../parked-cars';
import type { LightBody } from '../parked-forms';
import parked from './lenox-cars.json';

// The strip leaf under a car: none on a roof.
const ROWS = [undefined, '0/41/26', '0/41/27'];

/** Lenox's parked cars, illustrative, in the model's frame. web/scripts/tiles/park-lenox.mjs lays them out
 * against the strip's ground, so run it again after a strip bake that moves the lots. */
export function lenoxCars(tier: Tier): ParkedCar[] {
  return parked[tier].map(([body, paint, x, y, z, turn, long, wide, row]) => ({
    body: parked.bodies[body] as LightBody, paint: parked.paints[paint], x: x / 100, y: y / 100, z: z / 100,
    turn: turn / 1000, rise: [long / 1000, wide / 1000], row: ROWS[row],
  }));
}
