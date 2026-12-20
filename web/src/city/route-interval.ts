import type { Plane } from 'three';

/** A connected stretch of drawn railway in permanent route metres. A plane
 * marks a board edge (possibly diagonal), absent at a perpendicular portal. */
export interface RouteInterval {
  start: number;
  end: number;
  startEdge?: Plane;
  endEdge?: Plane;
}

// Half-width projected along the most oblique seam (S9/S10) is under 6 m.
export const EDGE_ALLOWANCE = 6;

/** A car can touch at most one connected stretch on a row boundary. Keep a
 * little extra for corners at skew edges. The material planes finish the cut
 * and are also the source for pickVehicle and drawnCar. */
export function carInterval(runs: readonly RouteInterval[], center: number, length: number) {
  const lo = center - length / 2,
    hi = center + length / 2;
  return runs.find(
    (r) => hi > r.start - (r.startEdge ? EDGE_ALLOWANCE : 0) && lo < r.end + (r.endEdge ? EDGE_ALLOWANCE : 0)
  );
}
