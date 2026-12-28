import { arterialTrafficRoutes, type ArterialCorridor } from './arterial-traffic-routes';
import { fleetSteps, RoadTraffic, type RoadTrafficOptions, type TrafficCourse } from './road-traffic';
import { arterialTurns, arterialTurnSteps } from './arterial-turns';
import type { Build } from '../core/slice';
import type { P2 } from '../vignette/geom';

export const ARTERIAL_TRAFFIC_CAP = { low: 24, high: 60 } as const;
export interface ArterialTrafficOptions extends Omit<RoadTrafficOptions, 'fleet'> {
  /** Resolved corridors from the optional downtown arterial bake. */
  arterials?: readonly ArterialCorridor[];
}

const signalsOf = (opts: ArterialTrafficOptions) => (opts.city as { points?: Record<string, P2[]> }).points?.traffic_signals ?? [];

export class ArterialTraffic extends RoadTraffic {
  /** `courses`: the turns already worked out (ArterialTraffic.steps), or computed here. */
  constructor(opts: ArterialTrafficOptions, courses?: TrafficCourse[]) {
    super({ ...opts, electric: 'arterial', fleet: 'downtown' }, courses ?? arterialTurns(arterialTrafficRoutes(opts.arterials ?? [], opts.city.bounds), opts.arterials ?? [], signalsOf(opts)),
      ARTERIAL_TRAFFIC_CAP[opts.quality], 31601, 'Illustrative downtown arterial traffic');
  }

  /** The same layer as a build that yields between courses' turns (core/slice.ts), then constructs. */
  static *steps(opts: ArterialTrafficOptions): Build<ArterialTraffic> {
    yield* fleetSteps('downtown', opts.quality);
    const routes = arterialTrafficRoutes(opts.arterials ?? [], opts.city.bounds);
    yield 'arterial routes';
    const courses = yield* arterialTurnSteps(routes, opts.arterials ?? [], signalsOf(opts));
    yield 'arterial turns';
    return new ArterialTraffic(opts, courses);
  }
}
