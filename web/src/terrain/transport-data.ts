import { streetProfile, throughLane } from './street-profile';
import type { P2 } from '../vignette/geom';
import type { VData } from '../vignette/world';
import type { RowRailRun } from '../model/types';
import type { TrackJoins } from './track-join';

export interface TransportRun {
  /** Optional source-fitted pavement. Returns top triangles in the shared structural mesh. */
  drawTread?: (builder: import('../vignette/geom').Builder, sceneZero: number, ground: (x:number,z:number)=>number|null) => number[];
  kind: 'bridge' | 'ground';
  cls: string;
  name?: string | null;
  sub?: string;
  pts: P2[];
  /** Road pavement NAVD88 metres at each vertex of a lidar-profiled structural run. */
  deckNavd88M?: number[];
  /** Another structure carries the span, so omit generic road piers. */
  ownSupports?: boolean;
  /** Where a deck is cut at a board edge: no bent's cap reaches past this z. */
  pierMinZ?: number;
  /** Surveyed viaduct support plan. Run the ordinary station slide first, then
   * fill long gaps at the listed distances with two off-axis feet. */
  pierLayout?: { outerPair?: boolean; straddles?: readonly [station: number, left: number, right: number][] };
  /** One measured surface for every run on the same physical viaduct, in NAVD88
   * metres at a plan position. Both slab edges sample it, so neighbouring ways
   * meet at the same height and the deck keeps its measured crossfall. Null
   * falls back to the centreline profile. */
  deckSurface?: (x: number, z: number) => number | null;
  /** Where this returns true for a corner of a deck quad, drawn ground that would
   * show through the tread is lowered to just under it: the misclassified freeway roof
   * beside the Leonard Tate opening keeps the deck's own height in the DEM. */
  yieldsGround?: (x: number, z: number) => boolean;
  /** A point just inside the next way where OSM adds a lane at this deck's end:
   * the deck widens across its length to that ribbon's section (ramp-decks.ts). */
  widenInto?: P2;
  /** Edges that lie on the deck beside this one from the run's start to `to`: no parapet or side
   * face there. Side 0 is the positive lateral offsets', 1 the negative
   * (square-board/connector-ground.ts). */
  sharedEdges?: { side: 0 | 1; to: P2 }[];
  /** The side 1 edge of the deck beside this one, where that covers it: a ribbon deck stops there
   * (one surface owner), and its side 1 lane line runs just inside. */
  coveredBeyond?: P2[];
  /** The deck's lane edge lines start here, past where the deck beside it covers its start. */
  linesFrom?: P2;
  /** Share of the deck profile at each approach vertex. Zero meets local terrain. */
  deckWeight?: number[];
  /** End (or ends) of a deck that meets the drawn ground. */
  rampToe?: 'start' | 'end' | 'both';
  /** Limit on how far a ground-following landing may rise to clear local crossfall. */
  toeDrapeM?: number;
  /** Generated continuation of a freeway deck across ground-tagged pavement. */
  rampApproach?: true;
  /** A deck built against its neighbours: its parapets and side faces are clipped where they
   * would stand on another fused deck's pavement. */
  fused?: true;
  /** A weighted deck that keeps its own height where the ground rises flush with its tread. */
  held?: boolean;
  /** Where a ramp deck stands on a retaining wall however high, closed across where that ends. */
  retains?: (x: number, z: number) => boolean;
  /** At a board seam that crosses the deck askew, corners past it take the end's slid corner. */
  slidesAtSeam?: true;
  /** Where a fused deck's tread keeps its surface instead of rising to meet the ground. */
  holdsLevel?: (x: number, z: number) => boolean;
  /** Which of the deck's edge segments carry a parapet (by midpoint); all, if absent. */
  parapetAt?: (x: number, z: number) => boolean;
  /** The tread's colour, where it is not what the class gives. */
  tread?: string;
  /** Original directed centerline before resampling a measured deck or its approach. */
  sourceAxis?: P2[];
  /** Verified against the full OSM bridge before clipping. */
  bridgeLayer?: number;
  crossSection?: { width: number; lanes: number; opposing: number };
  /** A ramp's end that the street's approach fill or deck already paves (ramp-decks.ts): a ground
   * run, so nothing is meshed for it, and a car on it rides that surface. */
  atStreetGrade?: true;
  /** Drawn by a landmark model. Kept for placement clearance and road crossings. */
  replaced?: boolean;
  /** An illustrative bed (scene metres) for track under a deck (city/undercroft.ts). The run
   * draws flat on it, never carves the ground and never lifts a crossing deck. */
  bedAt?: (x: number, z: number) => number;
  /** Terminal cross-sections of a ground track continued by the neighbouring board. */
  trackJoins?: TrackJoins;
  /** Draw the track and its freight treads only this far in from each end ([start, end], or one
   * depth for both): a covered span seen into its portals' recesses. 0 draws none. */
  drawEnds?: number | readonly [number, number];
  /** Points where this run takes over another's drawing: any other run ending within 0.05 m of one
   * leaves its last `m` metres there undrawn (treads kept), so the two meet end to end, not doubled. */
  trimOthers?: readonly { at: P2; m: number }[];
  /** A deck drawn this far over its level (m): a walkway lying level across a road deck flickers. */
  treadLift?: number;
  /** Distances at these endpoints on the illustrative westbound freight route. */
  freightS?: [number, number];
}

export type TerrainCity = VData & {
  golfTees?: { id: string; anchor: P2; sharedDatum: number | null; faces: [number, number, number][][] }[];
  golfBowls?: [number, number, number][][]; // x, z, inferred depth below the drawn terrain
  /** Short stretches of road painted under a deck's toe: surface only, no markings. */
  groundStubs?: { cls: string; sub?: string; name?: string | null; pts: P2[] }[];
  terrainTransport?: { version: 1; roads: TransportRun[]; rail: TransportRun[]; railFallback?: TransportRun[] };
  /** Physical tracks assigned to the row renderer after resolving fitted structures. */
  rowRail?: RowRailRun[];
};

const widths: Record<string, number> = { motorway: 14, trunk: 14, primary: 13, secondary: 11,
  tertiary: 9, residential: 7, service: 4, pedestrian: 4, footway: 2, steps: 2, path: 2 };

type RoadDimensions = { cls: string; sub?: string | null; name?: string | null; pts?: P2[] };

// These two separately mapped carriageways merge at the west end of the
// railway span. Each carries two through lanes beside the Mangum sidewalk.
export function dividedIvanAllen(road: RoadDimensions) {
  return road.cls === 'secondary' && road.name === 'Ivan Allen Junior Boulevard' &&
    !!road.pts?.length && road.pts.every(([x]) => x <= -648.5);
}

/** Ansley Park, roughly Peachtree Street to Piedmont Park and 15th Street to I-85, in scene metres. */
export const inAnsley = (x: number, z: number) => x > 800 && x < 1750 && z > -4750 && z < -3700;

// Peachtree Circle runs just west of the house-style box (x 770–835), so the street table reaches further west.
export const inAnsleyStreets = (x: number, z: number) => x > 740 && x < 1750 && z > -4750 && z < -3700;

/**
 * Ansley Park's wide streets (Sam, 2026-11-23). OSM carries no width here, so these are inferred
 * curb-to-curb widths measured on aerial imagery against its scale bar (about ±1 m), including
 * curbside parking; see docs/ansley-street-widths.md. Narrower Ansley drives keep the 7 m default.
 */
export const ANSLEY_WIDTHS: Record<string, number> = {
  'Peachtree Circle Northeast': 12, 'The Prado Northeast': 12, 'South Prado Northeast': 12,
  '15th Street Northeast': 10, '17th Street Northeast': 10,
};

export function roadWidth(road: RoadDimensions) {
  const profile = streetProfile(road);
  if (profile) return profile.width;
  if (dividedIvanAllen(road)) return 7.2;
  const ansley = road.cls === 'residential' && road.name ? ANSLEY_WIDTHS[road.name] : undefined;
  if (ansley && road.pts?.some(([x, z]) => inAnsleyStreets(x, z))) return ansley;
  if (road.cls === 'motorway' && road.sub === 'link') return 6.5;
  return widths[road.cls] ?? 4;
}

/** Centre a representative car or bus in the right half of the painted
 * tread. On a profiled one-way prefer the nearest through lane to that
 * centre. Two-way profiles keep the inner through lane in each direction. */
export function travelLaneOffset(road: RoadDimensions, reverse: boolean) {
  const right = roadWidth(road) / 4;
  const profile = streetProfile(road);
  if (!profile) return right;
  const direction = reverse ? 'reverse' : 'forward';
  const sign = reverse ? -1 : 1;
  const target = profile.lanes.every(lane => lane.direction === direction) ? sign * right : 0;
  const lane = throughLane(profile, direction, target);
  return lane ? lane.offset * sign : right;
}

/** A deck's tread above its surveyed height, metres. */
export const DECK_LIFT = .12;
