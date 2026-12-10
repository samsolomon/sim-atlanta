import { trackJoinPoint, type TrackJoin } from '../terrain/track-join';

// King's original endpoint on 155177 at s ≈ 9365.714, square to the guideway.
// The lidar bed plus the deck's existing 0.25 m rise gives the top in NAVD88.
export const hulseyGuidewayJoin: TrackJoin = {
  at: [1784.96681643, 321.26676197],
  axis: 0,
  across: 0.94409835,
  skew: 0.32966393,
  bed: 322.20425633,
};
export const hulseyDeckHalf = 4.75;
export const hulseyDeckDepth = 1.2;
export const hulseyGuidewayPoint = (offset: number) => trackJoinPoint(hulseyGuidewayJoin, offset, 1);
