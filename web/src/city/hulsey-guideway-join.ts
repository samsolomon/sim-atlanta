import { trackJoinPoint, type TrackJoin } from '../terrain/track-join';

// Interpolated to x = 1800 from the measured corridor sections at x = 1795.86 and 1800.49.
// The width and soffit depth come from the King Memorial model. Elevation is NAVD88 metres.
export const hulseyGuidewayJoin: TrackJoin = {
  at: [1800, 316.02],
  axis: 0,
  across: Math.hypot(4.63, 1.61) / 4.63,
  bed: 322.373,
};
export const hulseyDeckHalf = 4.75;
export const hulseyDeckDepth = 1.2;
export const hulseyGuidewayPoint = (offset: number) => trackJoinPoint(hulseyGuidewayJoin, offset, 1);
