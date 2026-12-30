import type { Tier } from './selection';
import { parkCars, siteShapes, type ParkedCar, type Stall } from '../parked-cars';
import { ROAD_CARS, type RoadCarId } from '../../vignette/road-catalogue';
import parked from './lenox-cars.json';

// The strip leaf under a lot: none for a roof.
const ROWS = [undefined, '0/41/26', '0/41/27'];
/** Lenox's place among the strip's sites (`siteShapes`). The next site takes 2. */
const SITE = 1;

/** A High lot leaves out two of the site's shapes, a different two from any other lot. The first shape of each kind is its commonest and
 * always stays: without it a rare car would take the whole kind's share. */
function lotShapes(shapes: RoadCarId[], part: number) {
  const kind = (id: RoadCarId) => ROAD_CARS[id].kind, spare = shapes.filter((id, i) => i > 0 && kind(shapes[i - 1]) === kind(id)), n = spare.length;
  const out = [spare[part % n], spare[(part + 1 + Math.floor(part / n)) % n]];
  return shapes.filter(id => !out.includes(id));
}

export interface LenoxLot { row: number; stalls: number[][] }
/** One roof or front lot, read from its saved stalls: x, y, z in cm, the way in and the two slopes in thousandths, and the longest car in cm. */
export function lenoxLot(tier: Tier, { row, stalls }: LenoxLot, part: number) {
  return {
    stalls: stalls.map(([x, y, z, turn, long, wide, longest]): Stall => ({
      x: x / 100, y: y / 100, z: z / 100, dx: Math.sin(turn / 1000), dz: Math.cos(turn / 1000), depth: 5.5,
      rise: [long / 1000, wide / 1000], longest: longest / 100, row: ROWS[row],
    })),
    // A stall's number comes from where it is, so dropping one stall moves no other car.
    number: ({ x, z }: Stall) => Math.imul(Math.round(x * 100), 20011) + Math.round(z * 100) | 0,
    // Each lot deals in its own order.
    seed: 1000 + 100 * part,
    shapes: tier === 'low' ? siteShapes(tier, SITE) : lotShapes(siteShapes(tier, SITE), part),
  };
}

/** Lenox's parked cars, illustrative, in the model's frame. The saved list holds places alone, and the cars are dealt here from
 * the catalogue. web/scripts/tiles/park-lenox.mjs lays the places out against the strip's ground, so run it again
 * after a strip bake that moves the lots. */
export function lenoxCars(tier: Tier): ParkedCar[] {
  return (parked[tier] as LenoxLot[]).flatMap((lot, part) => {
    const { stalls, ...deal } = lenoxLot(tier, lot, part);
    return parkCars(stalls, { share: 1, full: true, ...deal });
  });
}
