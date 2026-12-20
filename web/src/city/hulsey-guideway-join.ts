import { trackJoinPoint, type TrackJoin } from '../terrain/track-join';
import type { P2 } from '../vignette/geom';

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

/**
 * Continue the King track tangent into the surveyed Hulsey axes. The first
 * mapped points are clips at x=1800, only 15 m from the King end face. A direct
 * chord to those clips rolls the entire difference in lateral datum into that
 * short gap. Fit back to the mapped alignment before either track reaches S9.
 * Input and output both run in increasing x.
 */
export function fitHulseyApproach(points: readonly P2[], offset: number): P2[] {
  const join = hulseyGuidewayPoint(offset);
  const [joinX, joinZ] = join;
  const endX = 1880;
  const span = endX - joinX;
  const slope = ([ax, az]: P2, [bx, bz]: P2) => (bz - az) / (bx - ax);
  const sourceSlope = slope(points[0], points[1]);
  const delta = joinZ - (points[0][1] + (joinX - points[0][0]) * sourceSlope);
  const deltaSlope = -hulseyGuidewayJoin.skew! / hulseyGuidewayJoin.across - sourceSlope;
  const stations = [endX, ...points.map(([x]) => x).filter(x => x < endX)];
  for (let x = joinX + 6; x < endX; x += 6) stations.push(x);
  let segment = 0;
  const fitted = [...new Set(stations)].sort((a, b) => a - b).map((x): P2 => {
    while (x > points[segment + 1][0]) segment++;
    const a = points[segment];
    const z = a[1] + (x - a[0]) * slope(a, points[segment + 1]);
    const t = (x - joinX) / span;
    const fade = (1 - t) ** 3;
    return [x, z + fade * (delta * (1 + 3 * t + 6 * t * t) + deltaSlope * span * t * (1 + 3 * t))];
  });
  return [join, ...fitted, ...points.filter(([x]) => x > endX)];
}
