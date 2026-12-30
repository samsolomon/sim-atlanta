import { pointInRing, type Builder, type P2 } from '../../vignette/geom';
import { PHIPPS_DECK, phippsDeckLamps } from '../../models/landmarks/phipps-plaza';
import { appendParkedCars, parkHash, PARKED_CLEAR_M, type ParkedCar, type Stall } from '../parked-cars';
import type { LightBody } from '../parked-forms';
import type { Tier } from './selection';
import lots from './phipps-lots.json';

const SEED = 38, DEPTH = 5.5, PITCH = 2.7;
/** Cars on the garage roof. Illustrative: about an eighth and a quarter of the stalls. */
export const PHIPPS_ROOF_CARS: Record<Tier, number> = { low: 12, high: 28 };

/** Every stall on the garage roof, either side of the aisles `deck` draws, in the model's frame. */
export function phippsRoofStalls(deckEast: number): Stall[] {
  const { west, near, far, top } = PHIPPS_DECK, lamps = phippsDeckLamps(deckEast), out: Stall[] = [];
  for (let aisle = near + 10; aisle < far - 6; aisle += 17) for (const [z, dz] of [[aisle - DEPTH / 2, -1], [aisle + 6 + DEPTH / 2, 1]])
    for (let x = west + 6; x < deckEast - 5; x += PITCH) {
      if (lamps.some(([u, v]) => Math.hypot(Math.max(Math.abs(u - x) - 1.1, 0), Math.max(Math.abs(v - z) - DEPTH / 2 - .45, 0)) < PARKED_CLEAR_M + .15)) continue;
      out.push({ x, y: top + .01, z, dx: 0, dz, depth: DEPTH });
    }
  return out;
}
/** The stalls that are taken: loose clumps of about three stalls. Low's are the first of High's. */
export function phippsTaken(tier: Tier, deckEast: number): Stall[] {
  const score = ({ x, z }: Stall) => .6 * parkHash(Math.floor(x / 8), Math.round(z)) + .4 * parkHash(Math.round(10 * x), Math.round(z) + 500);
  return phippsRoofStalls(deckEast).map((stall, i) => ({ stall, i, score: score(stall) })).sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, PHIPPS_ROOF_CARS[tier]).sort((a, b) => a.i - b.i).map(({ stall }) => stall);
}
/** Baked into the mall's own mesh: no draw and no program. */
export const phippsRoofCars = (body: Builder, tier: Tier, deckEast: number) => appendParkedCars(body, phippsTaken(tier, deckEast), SEED);

/** Metres from a point to a wall outline, 0 inside it. */
export function edgeGap(x: number, z: number, ring: readonly P2[]) {
  if (pointInRing(x, z, ring as P2[])) return 0;
  return Math.min(...ring.map(([a, b], i) => {
    const [c, d] = ring[(i + 1) % ring.length], u = c - a, v = d - b, t = Math.min(Math.max(((x - a) * u + (z - b) * v) / (u * u + v * v), 0), 1);
    return Math.hypot(x - a - t * u, z - b - t * v);
  }));
}
/** Phipps's surface-lot cars, illustrative, in the model's frame. web/scripts/tiles/park-phipps.mjs lays them out against the
 * strip's ground, so run it again after a strip bake that moves the lots. The lots have no painted bays. */
export const phippsLotCars = (tier: Tier) => lots[tier].map(([body, paint, x, y, z, turn, long, wide]): ParkedCar => ({
  body: lots.bodies[body] as LightBody, paint: lots.paints[paint], x: x / 100, y: y / 100, z: z / 100,
  turn: turn / 1000, rise: [long / 1000, wide / 1000], row: '0/41/26',
}));
