import { lonLatToScene } from '../../core/places';
import { createPhippsPlaza, PHIPPS_FRAME } from '../../models/landmarks/phipps-plaza';
import { groundFrom } from '../../models/landmarks/mall-kit';
import { landOriginY } from './upload';
import { cost, type Tier } from './selection';
import { mergeForm, type StripLandmarkSpec } from './strip-landmark';
import { phippsLotCars, phippsRoofCars } from './phipps-cars';
import cityGround from './phipps-ground.json';

// The strip terrain above the model's 294 m NAVD88 datum, in the model's frame. test_tile_strip.py
// holds these samples to each strip bake's leaf 0/41/26.
export const phippsCityGround = /* @__PURE__ */ groundFrom(cityGround.rows, cityGround.u0, cityGround.v0, cityGround.step);

/** East edge of the parking deck, clear of the mapped tower beside it. */
export const PHIPPS_DECK_EAST = -137;
/** The Lab model in City: one mesh per form. */
export const phippsForm = (tier: Tier, near: boolean) =>
  mergeForm(createPhippsPlaza(tier === 'low', !near, {
    ground: phippsCityGround, floor: -6, deckEast: PHIPPS_DECK_EAST, roofCars: body => phippsRoofCars(body, tier, PHIPPS_DECK_EAST),
  }).group);

export function phippsSpec(tier: Tier): StripLandmarkSpec {
  const [x, z] = lonLatToScene({ lon: -84.3916, lat: 33.7539 }, PHIPPS_FRAME.lon, PHIPPS_FRAME.lat);
  return {
    id: 'phipps-plaza',
    origin: [x, landOriginY + PHIPPS_FRAME.datumNavd88, z],
    turn: -Math.atan2(PHIPPS_FRAME.axis[1], PHIPPS_FRAME.axis[0]),
    enter: 1800, leave: 2100,
    // Reservations; the test holds the built forms under them.
    farCost: cost(24 * 1024, 110, 1),
    nearCost: tier === 'low' ? cost(720 * 1024, 4200) : cost(1360 * 1024, 8000),
    build: near => phippsForm(tier, near),
    // The surface lots alone. The roof's cars are in the near form.
    cars: { cost: tier === 'low' ? cost(40 * 1024, 3200, 3) : cost(96 * 1024, 7600, 7), list: () => phippsLotCars(tier) },
  };
}
