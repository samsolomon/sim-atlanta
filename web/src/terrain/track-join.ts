import type { P2 } from '../vignette/geom';

export type TrackJoin = {
  at: P2;
  axis: 0 | 1;
  /** Displacement along the seam per metre of signed cross-track offset. */
  across: number;
  /** Along-axis component when a deck end is square to the track rather than the row. */
  skew?: number;
  bed: number;
  /** The legacy tread has its rails painted directly on the ballast. */
  flatRails?: boolean;
  /** Half-widths in the run direction and thickness of a fitted deck end. */
  slab?: { left: number; right: number; depth: number; taperM?: number };
};
export type TrackJoins = readonly [TrackJoin | undefined, TrackJoin | undefined];

export function trackJoinPoint(join: TrackJoin, offset: number, direction: number): P2 {
  const opposite = 1 - join.axis;
  const coordinates: P2 = [...join.at];
  const signed = offset * Math.sign(direction);
  coordinates[opposite] += join.across * signed;
  coordinates[join.axis] += (join.skew ?? 0) * signed;
  return coordinates;
}
