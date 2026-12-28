import type { Pattern, Service, TrainState } from '../model/types';
import { projectedSource, serviceDays, serviceRuns, serviceRunsRegular, type ServiceDay } from './time';

export const TURNBACK_ID_MARKER = ':turnback:';
export const PUBLIC_TERMINAL_ID_MARKER = ':terminal:';

export interface Terminal {
  routeId: string;
  /** Stop IDs are directional. Bearings verify the path's approach or exit. */
  arrival: { stop: string; bearing: number };
  departure?: { stop: string; bearing: number };
  /** Least time required to move between the two drawn berths. */
  minSeconds: number;
}

export const LINDBERGH: Terminal = {
  routeId: 'marta:route:RED',
  arrival: { stop: 'marta:stop:907823', bearing: 180 },
  departure: { stop: 'marta:stop:907775', bearing: 0 },
  minSeconds: 120,
};

export interface TerminalCall {
  id: string;
  pathId: string;
  s: number;
  /** First or last second the published trip is drawn, on the GTFS service day. */
  visibleAt: number;
  /** The published arrival or departure second, including any origin dwell. */
  time: number;
}

export interface Turnback {
  id: string;
  arrival: TerminalCall;
  departure?: TerminalCall;
}

/** Latest eligible arrival wins each departure, in departure order. Both ends are
 * consumed once. The stop and direction filter has already excluded through trips. */
export function matchTurnbacks(arrivals: TerminalCall[], departures: TerminalCall[], minSeconds: number, idMarker = TURNBACK_ID_MARKER): Turnback[] {
  const turns = arrivals.map((arrival): Turnback => ({
    id: arrival.id.replace(':trip:', idMarker),
    arrival,
  }));
  const minimumGap = Math.max(0, minSeconds);
  for (const departure of departures.sort((a, b) => a.time - b.time)) {
    let best: Turnback | undefined;
    for (const turn of turns) {
      if (turn.departure || departure.visibleAt - turn.arrival.visibleAt < minimumGap ||
        departure.time - turn.arrival.time > 15 * 60) continue;
      if (!best || turn.arrival.time > best.arrival.time) best = turn;
    }
    if (best) best.departure = departure;
  }
  return turns;
}

interface Table {
  feed: string;
  tz: string;
  end: number;
  patterns: Pattern[];
  services: Service[];
  trips: readonly [number, number, number, string][];
}

export interface TurnbackDay {
  secs: number;
  serviceDay: ServiceDay;
  turns: readonly Turnback[];
  train: Pick<TrainState, 'routeId' | 'lengthM' | 'vehicleType' | 'headsign' | 'projectedFrom'>;
  source: string;
  asOf: string;
}

export type TurnbackReader = (date: Date) => TurnbackDay[];

/** Index just the configured terminal patterns. Calendar decisions are cached for
 * the same two service days the ordinary timetable can draw. */
export function terminalTurnbacks(table: Table, terminal: Terminal, train: TurnbackDay['train'],
  source: string, asOf: string, projection: TrainState['projectedFrom'],
  headingAt: (pathId: string, s: number) => number | undefined, idMarker?: string): TurnbackReader {
  const endpoints = table.patterns.map(p => {
    if (p.routeId !== terminal.routeId || p.stops.length < 2) return;
    const last = p.stops.length - 1;
    const matches = (index: number, end: Terminal['arrival']) => {
      if (p.stops[index] !== end.stop) return false;
      const heading = headingAt(p.pathId, p.dist[index]);
      return heading !== undefined && Math.abs((heading - end.bearing + 540) % 360 - 180) < 90;
    };
    if (matches(last, terminal.arrival))
      return { arrival: true, visibleAt: p.arr[last], time: p.arr[last], s: p.dist[last], pathId: p.pathId };
    if (terminal.departure && matches(0, terminal.departure))
      return { arrival: false, visibleAt: 0, time: p.dep[0], s: p.dist[0], pathId: p.pathId };
  });
  const trips = table.trips.filter(([pi]) => endpoints[pi]);
  const cache = new Map<number, Omit<TurnbackDay, 'secs' | 'serviceDay'>>();
  return date => {
    const days = serviceDays(date, table.tz);
    for (const day of cache.keys()) if (!days.some(d => d.ymd === day)) cache.delete(day);
    return days.map(day => {
      let plan = cache.get(day.ymd);
      if (!plan) {
        const projected = day.ymd > table.end;
        const src = projectedSource(day, table.end);
        const services = table.services.map(s => projected ? serviceRunsRegular(s, src) : serviceRuns(s, day));
        const arrivals: TerminalCall[] = [], departures: TerminalCall[] = [];
        const seen = new Set<string>();
        for (const [pi, si, start] of trips) {
          if (!services[si]) continue;
          const p = endpoints[pi]!;
          const id = `${table.feed}:trip:${pi}-${start}-${day.ymd}`;
          if (seen.has(id)) continue;
          seen.add(id);
          (p.arrival ? arrivals : departures).push({
            id, pathId: p.pathId, s: p.s, visibleAt: start + p.visibleAt, time: start + p.time,
          });
        }
        plan = {
          turns: matchTurnbacks(arrivals, departures, terminal.minSeconds, idMarker),
          train: projected ? { ...train, projectedFrom: projection } : train,
          source, asOf,
        };
        cache.set(day.ymd, plan);
      }
      return { ...plan, secs: day.secs, serviceDay: day };
    });
  };
}
