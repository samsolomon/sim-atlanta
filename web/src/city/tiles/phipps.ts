import { lonLatToScene } from '../../core/places';
import { createPhippsPlaza, PHIPPS_FRAME } from '../../models/landmarks/phipps-plaza';
import { groundFrom } from '../../models/landmarks/mall-kit';
import { landOriginY } from './upload';
import { cost, type Tier } from './selection';
import { mergeForm, type StripLandmarkSpec } from './strip-landmark';

// The pinned strip terrain (leaf 0/41/26) above the model's 294 m NAVD88 datum, in the model's
// frame: u = -210.. and v = -150.., 30 m apart. Sampled from the bake of 28 December 2026.
export const phippsCityGround = /* @__PURE__ */ groundFrom([
  [-1.1, -1.7, -1.6, .8, 4.4, 6, 5.1, 3, 1.5, 3.4, 5.5, 7.2, 11], [-2.1, -2.6, -3.6, -3.4, 1.7, 4, 3.7, 2.1, 2.3, 4.4, 6.6, 8.7, 11.6],
  [-3.1, -3.9, -4, -4, -3.9, -3.3, -1.9, -1.5, .4, 3.7, 7.1, 9.3, 9.8], [-3.3, -4, -4.1, -3.5, -3.6, -3.1, -2.6, -2.4, -1.5, 2.5, 6.7, 9.3, 9.4],
  [-2.9, -3.5, -3.9, -3.4, -3.3, -3.2, -2.8, -2.3, -.3, 2.2, 6.5, 8, 4.5], [-2.3, -3.2, -3.2, -3.3, -3.3, -2.7, -2.3, -1.7, -.1, 2.9, 6.3, 8.3, 4.8],
  [-1.5, -2.3, -2.6, -3, -2.7, -2, -1.5, -1.1, -.2, 3.2, 6.2, 8.5, 4.6], [-.7, -1.1, -1.6, -2, -1.7, -1.3, -.6, -.5, .1, 3.1, 6.6, 8.8, 5.1],
  [.4, -.6, -.6, -.8, -.7, -.7, .2, .6, .7, 3.2, 6.5, 8.9, 9.1], [.4, 0, .2, .2, .2, .4, .9, 1.6, 1.4, 3.3, 6.3, 9, 9.1],
  [-.5, -.2, -.2, 0, .1, .4, 1, 2, 2.8, 3.5, 5.9, 8, 9.1],
], -210, -150, 30);

/** The Lab model in City: one mesh per form. */
export const phippsForm = (tier: Tier, near: boolean) =>
  mergeForm(createPhippsPlaza(tier === 'low', !near, { ground: phippsCityGround, floor: -6, deckEast: -137 }).group);

export function phippsSpec(tier: Tier): StripLandmarkSpec {
  const [x, z] = lonLatToScene({ lon: -84.3916, lat: 33.7539 }, PHIPPS_FRAME.lon, PHIPPS_FRAME.lat);
  return {
    id: 'phipps-plaza',
    origin: [x, landOriginY + PHIPPS_FRAME.datumNavd88, z],
    turn: -Math.atan2(PHIPPS_FRAME.axis[1], PHIPPS_FRAME.axis[0]),
    enter: 1800, leave: 2100,
    // Reservations; the test holds the built forms under them.
    farCost: cost(16 * 1024, 100, 1),
    nearCost: tier === 'low' ? cost(512 * 1024, 2600) : cost(1280 * 1024, 6200),
    build: near => phippsForm(tier, near),
  };
}
