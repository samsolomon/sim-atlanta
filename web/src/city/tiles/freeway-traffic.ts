import type { Build } from '../../core/slice';
import { Line, rng, type P2 } from '../../vignette/geom';
import { connectorCourses, CONNECTOR_TRAFFIC_CAP } from '../connector-traffic';
import { connectorTrafficRouteSteps, type TrafficLane } from '../connector-traffic-routes';
import { dressSlots, slotsFor, visibleLength, type Slot, type TrafficCourse } from '../road-traffic';
import type { VRoad } from '../../vignette/world';
import type { TerrainCity } from '../../terrain/transport-data';
import { streetBounds } from './street';
import paths from './freeway-paths.json';

type Bounds = TerrainCity['bounds'];
/** Downtown and every row round it. The lanes that carry on are worked out on the whole board once, whatever is mounted. */
const host: Bounds = { minX: -1000, maxX: 3500, minZ: -6500, maxZ: 1500 };
/** Downtown's own road surface ends at x 1800. From there a car rides the viaduct over East S1, then the strip north of z -6500. */
const WEST = 1800, SEAM = -6500;
/** R16, the row west of East S1. It unloads first when the camera is at the line, and its far form stands in. */
const R16: Bounds = { minX: -1000, maxX: WEST, minZ: SEAM, maxZ: -5700 };
const SEED = 97153;

/**
 * A stretch of a lane, in metres along it. Without `drawn` it is downtown's road; `open` is the end that runs on past the map's edge.
 * While `cached` holds, the layer's own road heights serve and `height` is not asked.
 */
export interface Span { from: number; to: number; drawn?(): boolean; open?: 'from' | 'to'; cached?(): boolean; height?(s: number): number | null }
export interface ThroughCourse extends TrafficCourse { height(s: number): number }
/** The fleet on one layer's boards: where each lane shows, and the most of these cars there at once. */
export interface Through { fleet: ThroughFleet; spans: ReadonlyMap<TrafficCourse, Span[]>; cars: number }
/**
 * High's highway cars that carry on past x 1820, both ways. Dealt once on the whole board, so a car keeps its clock,
 * model and paint while boards load. Its lane decides its road: two of the five each way are GA 400's, which gives
 * that road 40 to 42 % of them (84,100 of 204,000 vehicles a day reported, 41 %).
 */
export interface ThroughFleet {
  courses: ThroughCourse[];
  slots: Slot[];
  variants: ReturnType<typeof dressSlots>['variantCounts'];
  bounds: Bounds;
  /** Whether an ordinary downtown lane is one of these, so that no car is dealt twice. */
  owns(lane: Pick<TrafficLane, 'line'>): boolean;
  on(boards: readonly Bounds[]): Through;
}
/** What is on screen now past downtown's roads, and in R16: its board, or the far form that stands in. */
export interface Drawn { viaduct(): boolean; strip(): boolean; west(): boolean; westBoard(): boolean; westHeight(x: number, z: number, road: VRoad): number | null }

/** The stretches of a line inside any of the boxes, joined where they meet. */
export function inside(line: Line, from: number, to: number, boxes: readonly Bounds[]) {
  const out: Span[] = [];
  const first = Math.floor(line.vertexAt(from)), cuts: number[] = [];
  for (let i = first; i < line.pts.length - 1 && line.cum[i] < to; i++) {
    const [ax, az] = line.pts[i], [bx, bz] = line.pts[i + 1], length = line.cum[i + 1] - line.cum[i];
    cuts.length = 0;
    cuts.push(0, 1);
    for (const b of boxes) for (const t of [(b.minX - ax) / (bx - ax), (b.maxX - ax) / (bx - ax), (b.minZ - az) / (bz - az), (b.maxZ - az) / (bz - az)])
      if (t > 0 && t < 1) cuts.push(t);
    cuts.sort((a, b) => a - b);
    for (let j = 1; j < cuts.length; j++) {
      const t = (cuts[j - 1] + cuts[j]) / 2, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (!boxes.some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ)) continue;
      const a = Math.max(from, line.cum[i] + cuts[j - 1] * length), b = Math.min(to, line.cum[i] + cuts[j] * length);
      const last = out.at(-1);
      if (b <= a) continue;
      if (last && a - last.to < .01) last.to = b; else out.push({ from: a, to: b });
    }
  }
  return out;
}

/** Where a line crosses x or z, in metres along it: the last place, or the first. */
function crossing(line: Line, axis: 0 | 1, at: number, last: boolean) {
  const n = line.pts.length;
  for (let k = 1; k < n; k++) {
    const i = last ? n - k : k;
    const a = line.pts[i - 1][axis], b = line.pts[i][axis];
    if ((a < at) !== (b < at)) return line.cum[i - 1] + (at - a) / (b - a) * (line.cum[i] - line.cum[i - 1]);
  }
  throw Error('Highway lane misses ' + at);
}

export function* throughFleet(drawn: Drawn): Build<ThroughFleet> {
  const lanes = connectorCourses(yield* connectorTrafficRouteSteps({ bounds: host } as TerrainCity));
  // Each strip lane and the downtown lanes that reach it at z -6500.
  const groups = paths.map(({ name, points }) => {
    const out = points[0][0] < WEST + 2, strip = new Line(points.map(([x, z]): P2 => [x, z]));
    const seamX = strip.at(crossing(strip, 1, SEAM, false)).x;
    const feeds = lanes.filter(({ line: { pts } }) => {
      const [x, z] = pts[out ? pts.length - 1 : 0];
      return z < SEAM + .1 && Math.abs(x - seamX) < .5;
    });
    if (!feeds.length) throw Error(`No downtown lane meets ${name} at ${seamX}`);
    return { name, out, points, feeds };
  });
  const ends: P2[] = [], parts = new Map<ThroughCourse, { own: [number, number]; viaduct: Span; strip: Span; meet: number }>();
  const routes = groups.map(({ name, out, points, feeds }) => feeds.map(lane => {
    const all = lane.line, cut = crossing(all, 0, WEST, out), i = Math.floor(all.vertexAt(cut)), p = all.at(cut), edge: P2 = [p.x, p.z];
    ends.push(edge, all.pts[out ? all.pts.length - 1 : 0]);
    const past = points.map(([x, z]): P2 => [x, z]);
    const pts = out ? [...all.pts.slice(0, i + 1), edge, ...past] : [...past, edge, ...all.pts.slice(i + 1)];
    const line = new Line(pts);
    const road = { name, cls: 'motorway', sub: null, pts: line.pts, bridge: true, tunnel: false };
    const roads = line.pts.slice(1).map((_, k) => out ? lane.roads[k <= i ? k : -1] ?? road : lane.roads[k < past.length ? -1 : i + k - past.length] ?? road);
    const meet = line.cum[out ? i + 1 : past.length], seam = crossing(line, 1, SEAM, out), first = out ? i + 2 : 0;
    const course: ThroughCourse = { ...lane, line, roads, fadeStartM: out ? 18 : 0, fadeEndM: out ? 0 : 18,
      rush: lane.rush && { ...lane.rush, center: lane.rush.center + (out ? 0 : meet - cut) },
      height(s) {
        const t = Math.min(points.length - 1, Math.max(0, line.vertexAt(s) - first)), k = Math.min(Math.floor(t), points.length - 2);
        return points[k][2] + (points[k + 1][2] - points[k][2]) * (t - k);
      } };
    parts.set(course, { meet, own: out ? [0, meet] : [meet, line.length],
      viaduct: { from: Math.min(meet, seam), to: Math.max(meet, seam), drawn: () => drawn.viaduct(), height: course.height },
      strip: { from: out ? seam : 0, to: out ? line.length : seam, drawn: () => drawn.strip(), height: course.height, open: out ? 'to' : 'from' } });
    return course;
  }));
  const courses = routes.flat();
  yield 'through lanes';
  // The layer's cap over the whole board and the strip, at the busiest hour.
  const vehicles = (c: TrafficCourse) => c.dailyFlow * visibleLength(c);
  const ending = new Set(groups.flatMap(g => g.feeds));
  const total = [...lanes.filter(l => !ending.has(l)), ...courses].reduce((sum, c) => sum + vehicles(c), 0);
  // One period for all: two of these cars stay the same distance apart for good, so none can run into another.
  const period = Math.ceil(Math.max(...courses.map(c => c.line.length)) + 40);
  const random = rng(SEED);
  const slots: Slot[] = [], variants: ThroughFleet['variants'] = new Map();
  for (const c of courses) c.offstageM = period - c.line.length;
  const gates = routes.map((list): TrafficCourse => {
    const flow = list.reduce((sum, c) => sum + c.dailyFlow, 0), cars = CONNECTOR_TRAFFIC_CAP.high * flow / total;
    return { ...list[0], dailyFlow: cars * 3600 * list[0].speedMps };
  });
  // Dealt lane by lane where they cross x 1800, then each car gets one of the roads its lane leads to downtown.
  slots.push(...slotsFor(gates, Infinity, 1, SEED, 'high'));
  const dressed = dressSlots(slots, { electric: 'freeway', fleet: 'connector', quality: 'high' }, new Set());
  for (const [kind, n] of dressed.variantCounts) variants.set(kind, n);
  for (const slot of slots) {
    const list = routes[gates.indexOf(slot.lane)];
    let pick = random() * list.reduce((sum, c) => sum + c.dailyFlow, 0);
    const course = list.find(c => (pick -= c.dailyFlow) < 0) ?? list[list.length - 1];
    slot.lane = course;
    slot.phase = (slot.phase + parts.get(course)!.meet) % period;
  }
  const fleet: ThroughFleet = {
    courses, slots, variants,
    // A car length beyond the two outer clipping planes, and the whole board to the south.
    bounds: { minX: host.minX, minZ: streetBounds.minZ - 20, maxX: streetBounds.maxX + 20, maxZ: host.maxZ },
    owns: ({ line: { pts } }) => [pts[0], pts[pts.length - 1]].some(([x, z]) => ends.some(e => Math.hypot(e[0] - x, e[1] - z) < .2)),
    on(boards) {
      const spans = new Map<TrafficCourse, Span[]>(), isR16 = (b: Bounds) => b.minX === R16.minX && b.minZ === R16.minZ;
      const loaded = boards.some(isR16), others = boards.filter(b => !isR16(b));
      for (const [course, { own, viaduct, strip }] of parts) {
        // R16 comes and goes with the camera, before this layer is dealt again. Its stretch follows what is drawn there.
        const west = inside(course.line, ...own, [R16]).map((span): Span => ({ ...span, drawn: () => drawn.west(),
          cached: () => loaded && drawn.westBoard(),
          height: s => { const p = course.line.at(s); return drawn.westHeight(p.x, p.z, course.roads[Math.min(course.roads.length - 1, Math.floor(course.line.vertexAt(s)))]); } }));
        const list = [...inside(course.line, ...own, others), ...west, viaduct, strip].sort((a, b) => a.from - b.from);
        if (list[0].from < .01) list[0].open = 'from';      // the lane's own ends keep the fade every lane has
        if (list[list.length - 1].to > course.line.length - .01) list[list.length - 1].open = 'to';
        spans.set(course, list);
      }
      // They keep their distances, so one period shows every count there will be. Each 40 m is enough for it.
      // Until the strip has loaded, its share stays downtown. City deals the layer again when it loads.
      const strip = drawn.strip();
      let cars = 0;
      for (let at = 0; at < period; at += 40) {
        let n = 0;
        for (const { lane, phase } of slots) {
          const s = (at + phase) % period;
          if (spans.get(lane)!.some(span => s >= span.from && s <= span.to && (strip || span !== parts.get(lane as ThroughCourse)!.strip))) n++;
        }
        cars = Math.max(cars, n);
      }
      return { fleet, spans, cars };
    },
  };
  return fleet;
}
