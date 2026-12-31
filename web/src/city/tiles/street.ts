import type { CourseSignal } from '../traffic-signals';
import type { TrafficCourse } from '../road-traffic';
import type { VRoad } from '../../vignette/world';
import { cost, limits, type Selection, type Tier } from './selection';

// Hold both moving fleets and a cold replacement through R16.
// Upgrade before sharp terrain competes for the remaining tree budget.
export function streetCost(tier: Tier, near: boolean) {
  return tier === 'low'
    ? cost(308_505, near ? 6_400 : 0, 6)
    : cost(3 * 1024 ** 2, 72_000, near ? 40 : 10);
}

export function reserveStreet(ledger: Selection, near: boolean) {
  if (ledger.tier === 'low' && near) return fitLowStreet(ledger);
  return ledger.charge('street',streetCost(ledger.tier,near));
}

// Retain the 24 slots, profiles and draws across host swaps. Only the
// triangles can yield, since each frame submits fresh instance counts.
export function fitLowStreet(ledger: Selection, incoming = 0) {
  const ticket = streetCost('low',true);
  const other = ledger.total().triangles - ledger.reservedTriangles('street');
  // Preserve the opening margin through the spring east-row handover.
  const room = limits.low.triangles - 5_000 - other - incoming;
  ticket.triangles = Math.max(0,Math.min(ticket.triangles,400*Math.floor(room/400)));
  return ledger.charge('street',ticket);
}

export interface StreetPlan {
  courses: TrafficCourse[];
  compactFleet?: boolean;
  reserveMovement?: (course: TrafficCourse) => boolean;
  triangleLimit?(): number;
  headsChanged?(active: readonly TrafficCourse[]): void;
  mastAt?(signal: CourseSignal): [number,number] | null;
  /** Independently dealt through courses drawn in this layer's passenger batches. */
  mainline?: StreetPlan;
  through?: {
    bounds: typeof streetBounds;
    hostOpacity(x:number,z:number,truck?:boolean): number;
    tread(course:TrafficCourse,s:number,x:number,z:number): number | null | undefined;
  };
  bounds?: typeof streetBounds;
  hostFade?(road: VRoad, x: number, z: number, half: number): number;
  seed: number;
  ratio: number;
  target(): { x: number; z: number };
  revision(): number;
  height(x: number, z: number, road: VRoad): number | null;
}

// Keep these plan estimates stable as host rows mount and unmount.
// Calibrate the fractions against the density gate before opening roads.
export function streetPlan(layer: 'midtown' | 'connector', tier: Tier,
    inputs: Omit<StreetPlan,'seed' | 'ratio'>): StreetPlan {
  const arterial = layer === 'midtown';
  return { ...inputs, seed: arterial ? 61924 : 97153,
    ratio: tier === 'low' ? .02 : (arterial ? .08 : .04) };
}

// Direction and lane shares are inferred by the route owner. AADT is the
// reported corridor total and must be divided only once.
export function streetCourse(course: Omit<TrafficCourse,'dailyFlow'>, aadt: number, share: number) {
  if (!(aadt > 0 && Number.isFinite(aadt) && share > 0 && share <= 1)) throw Error('Invalid street flow');
  return { ...course, dailyFlow: aadt * share };
}

export const streetBounds = { minX: -1000, minZ: -11300, maxX: 3500, maxZ: -6500 };
// Eye distance controls projected body size. The outer fade uses target distance.
export function useDistantBody(distance: number, distant = false) {
  return distance > (distant ? 400 : 450);
}
export function streetFade(tier: Tier, distance: number, truck: boolean) {
  const limit = tier === 'low' ? 800 : 1200;
  return truck ? 1 : Math.max(0, Math.min(1, (limit-distance)/80));
}
