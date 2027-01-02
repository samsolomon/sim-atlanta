import { serviceDays } from '../sched/time';

export type TrafficDirection = 'inbound' | 'outbound';

/**
 * A directed lane segment is inbound when its end is closer to Five Points
 * than its start. Points are [x, z] in City metres from Five Points.
 * Equal-distance segments use the outbound profile.
 */
export function freewaySegmentDirection(
  from: readonly [number, number],
  to: readonly [number, number],
): TrafficDirection {
  return to[0] ** 2 + to[1] ** 2 < from[0] ** 2 + from[1] ** 2 ? 'inbound' : 'outbound';
}

export interface TrafficConditions {
  /** Vehicles per kilometre per lane. */
  density: number;
  speedMph: number;
}

interface Anchor {
  hour: number;
  inbound: readonly [density: number, speedMph: number];
  outbound: readonly [density: number, speedMph: number];
}

const quiet = [4, 60] as const;
const midnight: Anchor = { hour: 0, inbound: quiet, outbound: quiet };

// Illustrative only. 30 is the mean across directions at the two weekday peaks.
const weekday: readonly Anchor[] = [
  midnight,
  { hour: 4, inbound: quiet, outbound: quiet },
  { hour: 8, inbound: [39, 21], outbound: [21, 30] },
  { hour: 12, inbound: [15, 55], outbound: [15, 55] },
  { hour: 17, inbound: [27, 25], outbound: [33, 21] },
  { hour: 20, inbound: [12, 55], outbound: [14, 55] },
  { hour: 23, inbound: [6, 60], outbound: [6, 60] },
  { ...midnight, hour: 24 },
];

const weekend: readonly Anchor[] = [
  midnight,
  { hour: 4, inbound: quiet, outbound: quiet },
  { hour: 12, inbound: [12.5, 55], outbound: [12.5, 55] },
  { ...midnight, hour: 24 },
];

// Data for a later street model. Each multiplier scales the weekday 17:00
// between-signal density range. Queue size is in vehicles per lane at red.
function streetDensityMultipliers(profile: readonly Anchor[]) {
  return profile.map(({ hour, inbound, outbound }) => ({
    hour,
    multiplier: (inbound[0] + outbound[0]) / 60,
  }));
}

export const streetTrafficProfile = {
  betweenSignalsVehPerKmPerLaneAt17: [15, 20],
  redQueueVehiclesPerLaneAt17: [4, 8],
  weekday: streetDensityMultipliers(weekday),
  weekend: streetDensityMultipliers(weekend),
} as const;

/** Blend weight for the incoming state, given progress through a transition (0 to 1). */
export function trafficHourBlend(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return t * t * (3 - 2 * t);
}

/** Sample illustrative freeway traffic at the scene instant, in Atlanta civil time. */
export function freewayTrafficAt(now: Date, direction: TrafficDirection): TrafficConditions {
  const [today] = serviceDays(now, 'America/New_York');
  const hour = today.secs / 3600;
  const profile = today.weekday >= 5 ? weekend : weekday;
  const next = profile.findIndex((anchor) => hour < anchor.hour);
  const from = profile[next - 1];
  const to = profile[next];
  const weight = trafficHourBlend((hour - from.hour) / (to.hour - from.hour));
  const [startDensity, startSpeed] = from[direction];
  const [endDensity, endSpeed] = to[direction];
  return {
    density: startDensity + (endDensity - startDensity) * weight,
    speedMph: startSpeed + (endSpeed - startSpeed) * weight,
  };
}
