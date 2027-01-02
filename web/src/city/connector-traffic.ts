import { capitolTunnelFloorAt } from '../terrain/capitol-tunnel';
import { onStudyTread, usesExit250 } from '../../../pipeline/prototypes/highway-four/contact';
import { connectorTrafficRoutes, connectorTrafficRouteSteps, type TrafficLane } from './connector-traffic-routes';
import { RoadTraffic, slotsFor, type RoadTrafficOptions, type TrafficCourse } from './road-traffic';
import type { Build } from '../core/slice';
import type { ThroughFleet } from './tiles/freeway-traffic';

export const CONNECTOR_TRAFFIC_CAP = { low: 48, high: 120 } as const;
export const CONNECTOR_TRAFFIC_SEED = 80375;
export const CONNECTOR_AADT = 237_000; // GDOT station 121-5472, 2025 calculated, both directions.
/** A loaded board and the ground/deck sampler used to render its roads. */
export type ConnectorBoard = Pick<RoadTrafficOptions, 'city' | 'roadHeight'>;
export type ConnectorTrafficOptions = Omit<RoadTrafficOptions, 'fleet' | 'through'> & { neighbors?: ConnectorBoard[];
  /** High camera builds: the cars that carry on past x 1820 into the strip. */
  through?: ThroughFleet };

// Illustrative weekday bottleneck at the Fifth Street crossing. Find its chainage on
// each through lane so reversing direction also reverses approach and departure.
function fifthStreetPeak(lane: TrafficLane) {
  for (let i = 1; i < lane.line.pts.length; i++) {
    const [x, z] = lane.line.pts[i - 1], [xx, zz] = lane.line.pts[i];
    if (zz === z) continue;
    const f = (-2555 - z) / (zz - z);
    if (f < 0 || f > 1 || Math.abs(x + f * (xx - x) - 66) > 55) continue;
    const center = lane.line.cum[i - 1] + f * (lane.line.cum[i] - lane.line.cum[i - 1]);
    const radius = Math.min(1400, center, lane.line.length - center);
    if (radius > 90) return { center, radius, hour: lane.direction === 'northbound' ? 17 : 8 };
  }
}

export const connectorCourses = (lanes: TrafficLane[]): (TrafficLane & TrafficCourse)[] => lanes.map(lane => ({ ...lane,
  rush: fifthStreetPeak(lane), speedMps: 18, dailyFlow: CONNECTOR_AADT * .5 * lane.share, truckShare: .07, semiShare: .7 }));

export class ConnectorTraffic extends RoadTraffic {
  /** The routes the constructor would build, as steps, for a rejoin spread over frames. */
  static routeSteps(opts: ConnectorTrafficOptions) {
    return connectorTrafficRouteSteps(opts.city, (opts.neighbors ?? []).map(board => board.city));
  }

  /** With through cars: which of its own stay beside them, worked out a slice a frame for the constructor to pick up. */
  static *dealSteps(opts: ConnectorTrafficOptions, routes: TrafficLane[]): Build<void> {
    const peak = Math.max(...opts.hourly.weekday, ...opts.hourly.weekend);
    if (!opts.through || !(peak > 0)) return;
    const through = opts.through.on([opts, ...opts.neighbors ?? []].map(board => board.city.bounds)), courses = connectorCourses(routes);
    yield* through.prepare(slotsFor(courses, CONNECTOR_TRAFFIC_CAP[opts.quality], peak, CONNECTOR_TRAFFIC_SEED, opts.quality), courses);
  }

  constructor(opts: ConnectorTrafficOptions, routes?: TrafficLane[]) {
    const neighbors = opts.neighbors ?? [];
    const lanes = routes ?? connectorTrafficRoutes(opts.city, neighbors.map(board => board.city));
    const fleet = opts.through;
    const courses = connectorCourses(lanes);
    const boards = [opts, ...neighbors];
    const through = fleet?.on(boards.map(board => board.city.bounds));
    const bounds = { ...opts.city.bounds };
    for (const { city } of neighbors) {
      bounds.minX = Math.min(bounds.minX, city.bounds.minX);
      bounds.maxX = Math.max(bounds.maxX, city.bounds.maxX);
      bounds.minZ = Math.min(bounds.minZ, city.bounds.minZ);
      bounds.maxZ = Math.max(bounds.maxZ, city.bounds.maxZ);
    }
    // A joined board can be L-shaped. Resolve each axle against the board under it;
    // the bounding rectangle alone includes empty space outside the diorama.
    const roadHeight: ConnectorBoard['roadHeight'] = (x, z, run) => {
      // At a Capitol Gateway mouth the board is cut away from the apron in: cars drive on the
      // tube's floor there, stay in view a few lengths in, then vanish (covered).
      const mouth = capitolTunnelFloorAt(x, z);
      if (mouth !== null) return mouth;
      if (run.tunnel) return null;
      for (const board of boards) {
        const b = board.city.bounds;
        if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)
          return board.roadHeight(x, z, run);
      }
      return null;
    };
    const northRowMounted = neighbors.some(board => board.city.bounds.minZ === -6500);
    super({ ...opts, through, electric: 'freeway', fleet: 'connector', reserveMovement: northRowMounted && opts.quality === 'low' ? usesExit250 : undefined,
      fitWheelPlane: northRowMounted ? (road, x, z) => onStudyTread(road.pts, x, z) : undefined, city: { ...opts.city, bounds }, roadHeight }, courses,
      CONNECTOR_TRAFFIC_CAP[opts.quality], CONNECTOR_TRAFFIC_SEED, 'Illustrative Connector traffic');
  }
}
