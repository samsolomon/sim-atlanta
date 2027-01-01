import { runSync } from '../core/slice';
import type { BusState, Pattern, RoutesFile, TimetableFile } from '../model/types';
import { Schedule } from './engine';
import { BayWindows, type BayGeometry, type RunBayWork } from './bay-windows';
import { serviceDays } from './time';

type Calls = Pick<Pattern, 'stops' | 'dist'>;
type BusPattern = Omit<Pattern, keyof Calls | 'dep'> & { calls: number; dep: number[] | null };
type BusTable = Omit<TimetableFile['timetables'][number], 'patterns'> & { patterns: BusPattern[] };

export interface BusTimetablePack {
  routes: RoutesFile;
  calls: Calls[];
  timetable: Omit<TimetableFile, 'timetables'> & { timetables: BusTable[] };
}

const isBay = (name: string) => /LINDBERGH CENTER STATION\s*-\s*BAY\s+[A-Z]$/i.test(name);

export class BusTimetable {
  private readonly schedule: Schedule;
  private readonly timetables: TimetableFile['timetables'];
  private bayWindows?: BayWindows;
  private bayGeometry?: BayGeometry;

  constructor(pack: BusTimetablePack, private readonly runBayWork: RunBayWork = runSync) {
    const timetables = this.timetables = pack.timetable.timetables.map(table => ({
      ...table,
      patterns: table.patterns.map(({ calls, dep, ...p }) => {
        const points = pack.calls[calls];
        if (!points || points.stops.length !== p.arr.length || points.dist.length !== p.arr.length ||
            (dep && dep.length !== p.arr.length)) throw new Error('Invalid bus timetable pattern');
        return { ...p, ...points, dep: dep ?? p.arr };
      }),
    }));
    this.schedule = new Schedule(pack.routes, { ...pack.timetable, timetables }, []);
  }

  isProjected(date: Date) {
    return this.schedule.projectionsAt(date).length > 0;
  }

  prepareBays(date: Date, geometry: BayGeometry, signal?: AbortSignal) {
    const timezone = this.timetables[0]?.timezone;
    if (!timezone || signal?.aborted) return;
    if (!this.bayWindows || this.bayGeometry !== geometry) {
      const windows = this.bayWindows = new BayWindows(this.schedule, this.timetables,
        [...this.schedule.stops.values()].filter(stop => isBay(stop.name)), geometry, this.runBayWork, signal);
      this.bayGeometry = geometry;
      signal?.addEventListener('abort', () => {
        if (this.bayWindows !== windows) return;
        this.bayWindows = undefined;
        this.bayGeometry = undefined;
      }, { once: true });
    }
    const [day] = serviceDays(date, timezone);
    this.bayWindows.requestDay(day);
    return day;
  }

  at(date: Date, priority?: string | null, visible?: (lon: number, lat: number, prioritized: boolean) => boolean,
    geometry?: BayGeometry, signal?: AbortSignal): BusState[] {
    const buses: BusState[] = [];
    const busId = (id: string) => id.replace('marta-bus:trip:', 'marta:bus:trip:');
    const trips = this.schedule.trainsAt(date, undefined, visible && ((lon, lat, stopId, id) => {
      const stop = stopId ? this.schedule.stops.get(stopId) : undefined;
      const bay = stop && isBay(stop.name) ? stop : undefined;
      return visible(bay?.lon ?? lon, bay?.lat ?? lat, busId(id) === priority);
    }));
    const day = geometry && this.prepareBays(date, geometry, signal);
    for (const trip of trips) {
      if (geometry && trip.inferredLayover &&
          (!day || !this.bayWindows?.shows(day, trip.id, busId(trip.id) === priority))) continue;
      const { tier, source, asOf } = trip.s;
      const stop = trip.scheduledStop && this.schedule.stops.get(trip.scheduledStop);
      const next = trip.nextStop ? this.schedule.stops.get(trip.nextStop) : undefined;
      const stopName = next?.name.replace(/\s*-\s*BAY\s+[A-Z]$/i, '')
        .replace(/^LINDBERGH CENTER STATION$/i, 'Lindbergh Center Station');
      const stopPosition = stop && isBay(stop.name) ? stop : undefined;
      buses.push({
        id: busId(trip.id),
        at: null,
        position: { value: { lon: stopPosition?.lon ?? trip.lon, lat: stopPosition?.lat ?? trip.lat }, tier: trip.inferredLayover ? 'inferred' : tier, source, asOf },
        routeId: { value: trip.routeId.replace('marta-bus:route:', 'marta:route:'), tier, source, asOf },
        bearing: { value: trip.heading, tier, source, asOf },
        timetable: {
          inferredLayover: trip.inferredLayover,
          destination: trip.headsign ? { value: trip.headsign, tier, source, asOf } : undefined,
          nextStop: stopName ? { value: stopName, tier, source, asOf } : undefined,
          bay: stopPosition ? { value: stopPosition.id, tier, source, asOf } : undefined,
          projectedFrom: trip.projectedFrom,
        },
      });
    }
    return buses;
  }
}
