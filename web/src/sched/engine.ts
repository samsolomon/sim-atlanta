import type { Pattern, Projection, Route, RoutesFile, Stop, TimetableFile, TrainState, VehicleType } from '../model/types';
import { terminalTurnbacks, TURNBACK_ID_MARKER, type Terminal, type TurnbackReader } from './turnback';
import { feedEnd, projectedSource, serviceDays, serviceRuns, serviceRunsRegular, weekdayOf, type ServiceDay } from './time';

declare const __CITY_STRIP__: boolean;

/** The publisher a feed's projected trips name on their card. */
const AGENCY: Record<string, string> = { marta: 'MARTA', 'marta-bus': 'MARTA', amtrak: 'Amtrak' };

const SCHEDULED_TRIP_ID = /^(.+):trip:(\d+)-(\d+)-(\d+)$/;

export interface PathGeom {
  coords: Float64Array;
  cum: Float64Array;
}

interface CompiledTimetable {
  feed: string;
  tz: string;
  source: string;
  asOf: string;
  patterns: Pattern[];
  services: TimetableFile['timetables'][number]['services'];
  /** Trips sorted by start: [pattern, service, start, shortName]. */
  trips: [number, number, number, string][];
  /** Duration (seconds) of each pattern. */
  duration: number[];
  maxDuration: number;
  /** Last published service date (YYYYMMDD). Later days repeat the last published week. */
  end: number;
  /** When the last published day's last trip ends, in seconds after that day's midnight
   * (02:11 on the next calendar day is 94 260). */
  lastEndSecs: number;
  /** Shared by every projected trip of this feed. */
  projection: Projection;
}

/** Ease so trains accelerate out of and brake into stations (zero speed at both ends). */
export function ease(f: number) {
  return f - Math.sin(2 * Math.PI * f) / (2 * Math.PI);
}

/** Position (metres along path) of a pattern `elapsed` seconds after the trip started. */
export function distanceAt(p: Pattern, elapsed: number): { s: number; nextStop: number; atStop?: number } {
  const n = p.arr.length;
  if (elapsed <= p.dep[0]) {
    const atOrigin = elapsed >= p.arr[0] && (elapsed < p.dep[0] || elapsed === p.arr[0]);
    return { s: p.dist[0], nextStop: 1, atStop: atOrigin ? 0 : undefined };
  }
  for (let k = 0; k < n - 1; k++) {
    if (elapsed < p.arr[k + 1]) {
      const span = p.arr[k + 1] - p.dep[k];
      const f = span > 0 ? Math.min(1, Math.max(0, (elapsed - p.dep[k]) / span)) : 1;
      return { s: p.dist[k] + ease(f) * (p.dist[k + 1] - p.dist[k]), nextStop: k + 1,
        atStop: elapsed === p.arr[k] && elapsed === p.dep[k] ? k : undefined };
    }
    if (elapsed < p.dep[k + 1]) return { s: p.dist[k + 1], nextStop: Math.min(k + 2, n - 1), atStop: k + 1 };
  }
  return { s: p.dist[n - 1], nextStop: n - 1, atStop: elapsed === p.arr[n - 1] ? n - 1 : undefined };
}

/** Point and heading at `s` metres along a path. */
export function pointAt(g: PathGeom, s: number): { lon: number; lat: number; heading: number } {
  const cum = g.cum;
  const last = cum.length - 1;
  if (s <= 0) s = 0;
  if (s >= cum[last]) s = cum[last];
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const i = Math.min(lo, last - 1);
  const seg = cum[i + 1] - cum[i];
  const f = seg > 0 ? (s - cum[i]) / seg : 0;
  const x0 = g.coords[2 * i];
  const y0 = g.coords[2 * i + 1];
  const x1 = g.coords[2 * i + 2];
  const y1 = g.coords[2 * i + 3];
  const k = Math.cos((y0 * Math.PI) / 180);
  const heading = ((Math.atan2((x1 - x0) * k, y1 - y0) * 180) / Math.PI + 360) % 360;
  return { lon: x0 + f * (x1 - x0), lat: y0 + f * (y1 - y0), heading };
}

export class Schedule {
  readonly routes = new Map<string, Route>();
  readonly stops = new Map<string, Stop>();
  readonly vehicleTypes = new Map<string, VehicleType>();
  private paths = new Map<string, PathGeom>();
  private tables: CompiledTimetable[] = [];

  constructor(rf: RoutesFile, tf: TimetableFile, vts: VehicleType[]) {
    for (const r of rf.routes) this.routes.set(r.id, r);
    for (const s of rf.stops) this.stops.set(s.id, s);
    for (const v of vts) this.vehicleTypes.set(v.id, v);
    for (const p of rf.paths) {
      this.paths.set(p.id, { coords: Float64Array.from(p.coords), cum: Float64Array.from(p.cum) });
    }
    for (const t of tf.timetables) {
      const duration = t.patterns.map((p) => t.feed === 'marta-bus' ? p.dep[p.dep.length - 1] : p.arr[p.arr.length - 1]);
      const source = `${t.feed}-gtfs`;
      const trips = [...t.trips].sort((a, b) => a[2] - b[2]);
      // A feed with no calendar at all has nothing to project.
      const end = feedEnd(t.services) || 99_991_231;
      const endDay = { ymd: end, weekday: weekdayOf(end) };
      let lastEndSecs = 0;
      for (const [pi, si, start] of trips)
        if (serviceRuns(t.services[si], endDay)) lastEndSecs = Math.max(lastEndSecs, start + duration[pi]);
      this.tables.push({
        feed: t.feed,
        tz: t.timezone,
        source,
        asOf: tf.sourceAsOf[source] ?? '',
        patterns: t.patterns,
        services: t.services,
        trips,
        duration,
        maxDuration: Math.max(0, ...duration),
        end,
        lastEndSecs,
        projection: { feed: t.feed, agency: AGENCY[t.feed] ?? t.feed.toUpperCase(), ended: end },
      });
    }
  }

  path(id: string): PathGeom | undefined {
    return this.paths.get(id);
  }

  /** Distances (path metres) at which this path's timetable patterns call at a stop; the
   * positions scheduled trains actually stop at, which can differ from the stop coordinate. */
  stopDistances(pathId: string, stopId: string): number[] {
    const out = new Set<number>();
    for (const t of this.tables) for (const p of t.patterns) {
      if (p.pathId !== pathId) continue;
      p.stops.forEach((id, i) => { if (id === stopId) out.add(p.dist[i]); });
    }
    return [...out];
  }

  /**
   * Paths a route's trains run on, optionally limited to patterns whose headsign names
   * a direction (MARTA: "RED SOUTHBOUND TO AIRPORT STATION").
   */
  pathsFor(routeId: string, direction?: 'N' | 'S' | 'E' | 'W'): string[] {
    const word = direction && { N: 'NORTH', S: 'SOUTH', E: 'EAST', W: 'WEST' }[direction];
    const out = new Set<string>();
    for (const t of this.tables)
      for (const p of t.patterns)
        if (p.routeId === routeId && (!word || p.headsign.toUpperCase().includes(word))) out.add(p.pathId);
    return out.size || !word ? [...out] : this.pathsFor(routeId);
  }

  /** The published final stop of this trip, including when the train is already at it. */
  lastStopName(tripId: string): string | undefined {
    const id = tripId.match(SCHEDULED_TRIP_ID);
    const table = id && this.tables.find(t => t.feed === id[1]);
    const stop = id && table && table.patterns[Number(id[2])]?.stops.at(-1);
    return stop ? this.stops.get(stop)?.name : undefined;
  }

  /**
   * The stops still ahead of a train, for the A2c "All stops" list. A timetable trip gives each
   * stop's scheduled arrival (seconds from `date`); a live train has no prediction past its next
   * stop, so its later stops come without times, in timetable order.
   */
  stopsAhead(t: Pick<TrainState, 'id' | 'pathId' | 'nextStop' | 'nextStopName'>, date: Date): { stopId: string; name: string; inSec: number | null }[] {
    const named = (id: string) => this.stops.get(id)?.name ?? id;
    // A live train names its next stop ("FIVE POINTS STATION") rather than giving its id.
    const norm = (x: string) => x.toLowerCase().replace(/\s+station\b.*$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const isNext = (id: string) => id === t.nextStop || (!t.nextStop && !!t.nextStopName && norm(named(id)) === norm(t.nextStopName));
    const m = t.id.match(SCHEDULED_TRIP_ID);
    const table = m && this.tables.find((x) => x.feed === m[1]);
    if (m && table) {
      const p = table.patterns[Number(m[2])];
      const day = serviceDays(date, table.tz).find((d) => d.ymd === Number(m[4]));
      if (p && day) {
        const elapsed = day.secs - Number(m[3]);
        // The next stop still ahead (a stop can repeat in a loop pattern), never one already served.
        const from = p.stops.findIndex((id, k) => isNext(id) && p.arr[k] >= elapsed - 1);
        if (from < 0) return [];
        return p.stops.slice(from).map((id, k) => ({ stopId: id, name: named(id), inSec: Math.max(0, Math.round(p.arr[from + k] - elapsed)) }));
      }
    }
    for (const table of this.tables) {
      const p = table.patterns.find((x) => x.pathId === t.pathId && x.stops.some(isNext));
      if (p) return p.stops.slice(p.stops.findIndex(isNext)).map((id) => ({ stopId: id, name: named(id), inSec: null }));
    }
    return [];
  }

  /**
   * The expired timetables standing in for `date`: a feed counts once no trip of its last
   * published day can still be running (MARTA's last runs until 02:11 the next morning), or a
   * projected trip has already started. Empty while every feed's real schedule covers `date`.
   */
  projectionsAt(date: Date): Projection[] {
    const out: Projection[] = [];
    for (const t of this.tables) {
      const [today, yesterday] = serviceDays(date, t.tz);
      if (today.ymd <= t.end) continue;
      const realStillRunning = yesterday.ymd === t.end && yesterday.secs <= t.lastEndSecs;
      if (!realStillRunning || this.firstProjectedStart(t, today) <= today.secs) out.push(t.projection);
    }
    return out;
  }

  private firstStarts = new Map<string, number>();
  /** The earliest projected trip start on a service day past the feed's end. */
  private firstProjectedStart(t: CompiledTimetable, day: ServiceDay): number {
    const key = `${t.feed}:${day.weekday}`;
    let first = this.firstStarts.get(key);
    if (first === undefined) {
      const src = projectedSource(day, t.end);
      first = t.trips.find(([, si]) => serviceRunsRegular(t.services[si], src))?.[2] ?? Infinity;
      this.firstStarts.set(key, first);
    }
    return first;
  }

  turnbacks(terminal: Terminal): TurnbackReader {
    if (!__CITY_STRIP__ && import.meta.env.MODE !== 'test') return () => [];
    return this.terminalReader(terminal, TURNBACK_ID_MARKER);
  }

  terminalReader(terminal: Terminal, idMarker: string): TurnbackReader {
    const route = this.routes.get(terminal.routeId);
    const table = this.tables.find(t => terminal.routeId.startsWith(t.feed + ':'));
    if (!route || !table) return () => [];
    return terminalTurnbacks(table, terminal, {
      routeId: route.id,
      vehicleType: route.vehicleType,
      lengthM: this.consistLength(route.vehicleType),
      headsign: this.stops.get(terminal.arrival.stop)?.name ?? route.longName,
    }, table.source, table.asOf, table.projection, (id, s) => {
      const path = this.path(id);
      if (path) return pointAt(path, s).heading;
    }, idMarker);
  }

  /** Timetable occupation of the two King Memorial mains around the switch. The corridor
   * bounds include half a consist at each end, so a through train clears before the shuttle moves. */
  kingTerminalTraffic(day: ServiceDay, terminal: Terminal) {
    const east: [number, number][] = [], west: [number, number][] = [];
    const table = this.tables.find(t => t.feed === 'marta');
    if (!table) return { east, west };
    const active = table.services.map(s => day.ymd > table.end
      ? serviceRunsRegular(s, projectedSource(day, table.end))
      : serviceRuns(s, day));
    const intervals = table.patterns.map(p => {
      if (p.routeId !== 'marta:route:BLUE' && p.routeId !== terminal.routeId) return;
      if (p.routeId === terminal.routeId && (p.stops[0] === terminal.departure?.stop || p.stops.at(-1) === terminal.arrival.stop)) return;
      const path = this.path(p.pathId);
      if (!path) return;
      const a = nearestOnPath(path, -84.3767, 33.74964);
      const b = nearestOnPath(path, -84.37195, 33.75107);
      if (a.off > 30 || b.off > 30 || Math.abs(a.s - b.s) < 300) return;
      const first = Math.min(a.s, b.s) - 70, last = Math.max(a.s, b.s) + 70;
      if (p.dist[0] > last || p.dist.at(-1)! < first) return;
      const at = (s: number) => {
        let lo = 0, hi = p.arr.at(-1)!;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (distanceAt(p, mid).s < s) lo = mid + 1;
          else hi = mid;
        }
        return lo;
      };
      return { enter: at(first) - 4, leave: at(last) + 4, eastbound: a.s < b.s };
    });
    for (const [pi, si, start] of table.trips) {
      const interval = intervals[pi];
      if (interval && active[si]) (interval.eastbound ? east : west).push([start + interval.enter, start + interval.leave]);
    }
    return { east, west };
  }

  private consistLength(vehicleType: string): TrainState['lengthM'] {
    const vt = this.vehicleTypes.get(vehicleType);
    return { value: vt ? vt.lengthM * vt.typicalUnits : 100, tier: 'illustrative', source: 'vehicle-types', asOf: '' };
  }

  /** Every train the timetables say should be on the line at `date`. Past a feed's end its
   * trips repeat the last published week and carry the `inferred` tier, never `scheduled`. */
  trainsAt(date: Date, feed?: string, include?: (lon: number, lat: number, stop: string | undefined, id: string) => boolean): TrainState[] {
    const out: TrainState[] = [];
    for (const t of this.tables) {
      if (feed && t.feed !== feed) continue;
      for (const day of serviceDays(date, t.tz)) {
        // Past the feed's end, the same weekday of its last published week, without exceptions.
        const projected = day.ymd > t.end;
        const src = projectedSource(day, t.end);
        const runs = t.services.map((s) => (projected ? serviceRunsRegular(s, src) : serviceRuns(s, day)));
        // Trips are sorted by start; only those that started within maxDuration can be running.
        const earliest = day.secs - t.maxDuration;
        let i = lowerBound(t.trips, earliest);
        for (; i < t.trips.length; i++) {
          const [pi, si, start, short] = t.trips[i];
          if (start > day.secs) break;
          if (!runs[si]) continue;
          const elapsed = day.secs - start;
          const p = t.patterns[pi];
          if (elapsed > t.duration[pi] ||
              (p.layoverFrom != null && elapsed === t.duration[pi])) continue;
          const geom = this.paths.get(p.pathId);
          const route = this.routes.get(p.routeId);
          if (!geom || !route) continue;
          const { s, nextStop, atStop } = distanceAt(p, elapsed);
          const pt = pointAt(geom, s);
          const id = `${t.feed}:trip:${pi}-${start}-${day.ymd}`;
          const scheduledStop = atStop === undefined ? undefined : p.stops[atStop];
          if (include && !include(pt.lon, pt.lat, scheduledStop, id)) continue;
          out.push({
            id,
            routeId: route.id,
            pathId: p.pathId,
            s: { value: s, tier: projected ? 'inferred' : 'scheduled', source: t.source, asOf: t.asOf },
            heading: pt.heading,
            lon: pt.lon,
            lat: pt.lat,
            lengthM: this.consistLength(route.vehicleType),
            vehicleType: route.vehicleType,
            headsign: p.headsign,
            nextStop: p.stops[nextStop],
            scheduledStop,
            ...(p.layoverFrom != null && elapsed > p.layoverFrom ? { inferredLayover: true } : {}),
            label: short || undefined,
            ...(projected ? { projectedFrom: t.projection } : {}),
          });
        }
      }
    }
    return out;
  }
}

function lowerBound(trips: [number, number, number, string][], start: number) {
  let lo = 0;
  let hi = trips.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trips[mid][2] < start) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Nearest point on a path to (lon, lat): metres along the path and metres away from it. */
export function nearestOnPath(g: PathGeom, lon: number, lat: number): { s: number; off: number } {
  const k = Math.cos((lat * Math.PI) / 180);
  const best = { s: 0, off: Infinity };
  const n = g.cum.length;
  for (let i = 0; i < n - 1; i++) {
    const ax = (g.coords[2 * i] - lon) * k;
    const ay = g.coords[2 * i + 1] - lat;
    const dx = (g.coords[2 * i + 2] - lon) * k - ax;
    const dy = g.coords[2 * i + 3] - lat - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
    const off = Math.hypot(ax + t * dx, ay + t * dy) * 111_195;
    if (off < best.off) {
      best.s = g.cum[i] + t * (g.cum[i + 1] - g.cum[i]);
      best.off = off;
    }
  }
  return best;
}
