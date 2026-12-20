import model from '../../../pipeline/prototypes/five-points-east-cut/model.json';
import type { P2 } from '../vignette/geom';

const { along, across, origin } = model;

// Stations along the freight chord, offsets positive towards Wall Street. The
// recesses hide the staggered track ends. The street datum is estimated from
// the two road approaches and the upper edge of the lot (NAVD88 metres).
export const excavation = { west: -0.6, east: 110.5, south: -18.4, north: 2.8, pryor: 5.5, central: 101, grade: 319.6 };

export const cutPoint = (s: number, u: number): P2 => [
  origin[0] + s * along[0] + u * across[0],
  origin[1] + s * along[1] + u * across[1],
];

export function cutSection([x, z]: P2): P2 {
  return [
    (x - origin[0]) * along[0] + (z - origin[1]) * along[1],
    (x - origin[0]) * across[0] + (z - origin[1]) * across[1],
  ];
}
