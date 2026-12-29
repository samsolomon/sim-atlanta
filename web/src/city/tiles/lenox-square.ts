import { lonLatToScene } from '../../core/places';
import { createLenoxSquare, lenoxGround, LENOX_FRAME } from '../../models/landmarks/lenox-square';
import { WEST_BLOCKS, westBlock } from './lenox-west-block';
import { cost, type Tier } from './selection';
import { mergeForm, type StripForm, type StripLandmarkSpec } from './strip-landmark';
import { landOriginY } from './upload';
import { lenoxCars } from './lenox-cars';

/** The baked strip ground runs up to 0.65 m under the model's 60 m grid along some walls. */
export const lenoxFooting = (u: number, v: number) => lenoxGround(u, v) - .8;

export function lenoxForm(tier: Tier, near: boolean): StripForm {
  const low = tier === 'low';
  return mergeForm(createLenoxSquare(low, !near, {
    footing: lenoxFooting,
    near: ({ body, lights }) => westBlock(body, lights, lenoxFooting, low),
    // One box stands for the block at distance; its baked shell is skipped at every range.
    far: [[WEST_BLOCKS[0].plan[0][0], WEST_BLOCKS[0].plan[0][1], WEST_BLOCKS[1].plan[2][0], WEST_BLOCKS[1].plan[2][1],
      WEST_BLOCKS[1].top, '#7a6a58']],
  }).group);
}

/** Lenox Square at its surveyed heights (NAVD88). */
export function lenoxSpec(tier: Tier): StripLandmarkSpec {
  // In here: a call at the top level would stay in the switch-off build.
  const [x, z] = lonLatToScene({ lon: -84.3916, lat: 33.7539 }, LENOX_FRAME.lon, LENOX_FRAME.lat);
  return {
    id: 'lenox-square',
    origin: [x, landOriginY + LENOX_FRAME.datumNavd88, z],
    turn: -Math.atan2(LENOX_FRAME.axis[1], LENOX_FRAME.axis[0]),
    enter: 1800, leave: 2100,
    // Reservations; the test holds the built forms under them.
    farCost: cost(16 * 1024, 100, 1),
    nearCost: tier === 'low' ? cost(640 * 1024, 3600) : cost(1344 * 1024, 7500),
    build: near => lenoxForm(tier, near),
    cars: { cost: tier === 'low' ? cost(96 * 1024, 41500, 3) : cost(232 * 1024, 106000, 10), list: () => lenoxCars(tier) },
  };
}
