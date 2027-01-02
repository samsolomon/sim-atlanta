import { runSync, type Build } from '../../core/slice';
import { Line, type P2 } from '../../vignette/geom';
import { connectorCourses, CONNECTOR_TRAFFIC_CAP, CONNECTOR_TRAFFIC_SEED } from '../connector-traffic';
import { connectorTrafficRouteSteps, type TrafficLane } from '../connector-traffic-routes';
import { offstage, rushDistance, slotsFor, visibleLength, type Slot, type TrafficCourse } from '../road-traffic';
import { dealLooks, FIRST_PAINT, fleetFor } from '../traffic-bodies';
import type { VRoad } from '../../vignette/world';
import type { TerrainCity } from '../../terrain/transport-data';
import { streetBounds } from './street';
import paths from './freeway-paths.json';

type Bounds = TerrainCity['bounds'];
/** Downtown and every row round it. The lanes that carry on are worked out on the whole board once, whatever is mounted. */
const host: Bounds = { minX: -1000, maxX: 3500, minZ: -6500, maxZ: 1500 };
/** Downtown's own road surface ends at x 1800. From there a car rides the viaduct over East S1, then the strip north of z -6500. */
const WEST = 1800, SEAM = -6500;
const DOWNTOWN: Bounds = { minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 };
/** R16, the row west of East S1. It unloads first when the camera is at the line, and its far form stands in. */
const R16: Bounds = { minX: -1000, maxX: WEST, minZ: SEAM, maxZ: -5700 };
/** The part of that far form with I-85's own deck, where its cars still drive. They dissolve at its landing. */
const DECK: Bounds = { ...R16, minX: 1520 };
const SEED = 97210;
/** The crossing lanes pass x 1800 just north of this, and nothing else of downtown's does. */
const PAST_Z = -6340;

/**
 * A stretch of a lane, in metres along it. Without `drawn` it is downtown's road; `open` is the end that runs on past the map's edge.
 * While `cached` holds, the layer's own road heights serve and `height` is not asked.
 */
export interface Span { from: number; to: number; drawn?(): boolean; open?: 'from' | 'to'; cached?(): boolean; height?(s: number): number | null }
export interface ThroughCourse extends TrafficCourse { height(s: number): number }
/** The most of these cars past x 1800 at once. They come on top of the layer's own cap. */
export const PAST_LINE_CAP = 24;
/** The fleet on one layer's boards: where each lane shows, and which of the layer's own cars stay beside it. */
export interface Through {
  fleet: ThroughFleet;
  spans: ReadonlyMap<TrafficCourse, Span[]>;
  /** What `keep` weighs for these cars on these lanes. */
  deal(slots: readonly Slot[], lanes: readonly TrafficCourse[]): Deal;
  /** Work out ahead, a slice a frame, what `keep` will be asked. It looks at where the cars are, not at their models. */
  prepare(slots: readonly Slot[], lanes: readonly TrafficCourse[]): Build<void>;
  /** At once if prepared for the same cars and lanes; otherwise it does the whole of it now. */
  keep(slots: readonly Slot[], lanes: readonly TrafficCourse[]): Slot[];
}
export interface Deal {
  dealt: readonly Slot[];
  lanes: readonly TrafficCourse[];
  through: readonly Slot[];
  ours(lane: TrafficCourse): { x: Float64Array; z: Float64Array; in(i: number): boolean } | undefined;
  owns: ThroughFleet['owns'];
  /** The most of the layer's own cars that may stay. */
  room: number;
}
/** Which cars stay, by their place in the deal, then which come back and on what lane. */
export interface Choice { stay: number[]; back: { car: number; lane: number }[]; /** How many times a car, or a group of them, was weighed. */ weighed: number }
/**
 * High's highway cars that carry on past x 1820, both ways. Dealt once on the whole board, so a car keeps its clock,
 * model and paint while boards load. Its lane decides its road: two of the five each way are GA 400's, which gives
 * that road 40 to 42 % of them (84,100 of 204,000 vehicles a day reported, 41 %).
 */
export interface ThroughFleet {
  courses: ThroughCourse[];
  slots: Slot[];
  bounds: Bounds;
  /** North of this and past x 1800, a car is on the strip: the layer's own clip planes don't cut it. */
  edgeZ: number;
  /** Whether a layer's own lane is one of these, or what the loaded boards leave of one from R16's south edge up. */
  owns(lane: Pick<TrafficLane, 'line'>): boolean;
  on(boards: readonly Bounds[]): Through;
}
/** What is on screen now past downtown's roads, and in R16: its board, or the far form that stands in. */
export interface Drawn { viaduct(): boolean; strip(): boolean; west(): boolean; westBoard(): boolean; westHeight(x: number, z: number, road: VRoad): number | null }

/** The stretches of a line inside any of the boxes, joined where they meet. */
export function inside(line: Line, from: number, to: number, boxes: readonly Bounds[]) {
  const out: Span[] = [];
  const first = Math.floor(line.vertexAt(from)), cuts: number[] = [];
  let home: Bounds | undefined;
  for (let i = first; i < line.pts.length - 1 && line.cum[i] < to; i++) {
    const [ax, az] = line.pts[i], [bx, bz] = line.pts[i + 1], length = line.cum[i + 1] - line.cum[i];
    cuts.length = 0;
    cuts.push(0, 1);
    // Nearly every stretch stays in the box the last one was in.
    const holds = (b: Bounds) => ax >= b.minX && ax <= b.maxX && az >= b.minZ && az <= b.maxZ && bx >= b.minX && bx <= b.maxX && bz >= b.minZ && bz <= b.maxZ;
    if (!home || !holds(home)) home = boxes.find(holds);
    const last = out.at(-1);
    if (home && last && line.cum[i] > from && line.cum[i + 1] < to && line.cum[i] - last.to < .01) { last.to = line.cum[i + 1]; continue; }
    if (!home) for (const b of boxes) for (const t of [(b.minX - ax) / (bx - ax), (b.maxX - ax) / (bx - ax), (b.minZ - az) / (bz - az), (b.maxZ - az) / (bz - az)])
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

/** Whether a point is on a line, to .2 m. Stretches of it far from the point are skipped whole. */
function nearLine({ pts }: Line) {
  const boxes: (Bounds & { first: number; last: number })[] = [];
  for (let first = 1; first < pts.length; first += 32) {
    const last = Math.min(pts.length - 1, first + 31), part = pts.slice(first - 1, last + 1), x = part.map(p => p[0]), z = part.map(p => p[1]);
    boxes.push({ first, last, minX: Math.min(...x) - .2, maxX: Math.max(...x) + .2, minZ: Math.min(...z) - .2, maxZ: Math.max(...z) + .2 });
  }
  return ([x, z]: P2) => boxes.some(b => {
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
    for (let i = b.first; i <= b.last; i++) {
      const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      if (Math.hypot(ax + t * dx - x, az + t * dz - z) < .2) return true;
    }
    return false;
  });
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

/** The step that ends its frame, and how long it works before it does. */
export const HIGHWAY_DEAL = 'highway deal', DEAL_SLICE_MS = 3;
const CELL = 1000, CELLS = 256;
/** Each road as a whole, in four cells no square kilometre uses, or small errors along it add up: I-85, I-75, I-20 and the Connector. */
const roadCell = (x: number, z: number) => x > 300 && z < -4400 ? 0 : x < 120 && z < -4250 ? 1 : z > 880 && (x > 420 || x < -180) ? 2 : 3;
/** Shares of the busiest hour at which the roads are compared, since a car stays home below its own. */
const HOURS = [1, .8, .62, .48, .37, .29, .24, .2, .16, .12, .08];
/**
 * The layer's own cars beside the through cars. Every car on a lane that carries on goes, and then whichever
 * leaves each road and each square kilometre closest to the cars it had in sight, by day and by night. Where that leaves a square short,
 * a car that went comes back on another lane there. Roads no through car uses keep exactly theirs. Never more than
 * `room` stay, so that all together never pass the two caps.
 *
 * Cars on one lane that come out at the same hours weigh the same, so each such group is weighed once and its first car
 * goes. Car by car, the work grew with the square of the cars: 7 to 12 ms at a board's load with today's, 0.7 s with 19 times as many.
 * After `sliceMs` of work it ends the frame (HIGHWAY_DEAL), which changes nothing in the result.
 */
export function* balance({ dealt, lanes, through, ours, owns, room }: Deal, sliceMs = DEAL_SLICE_MS): Build<Choice> {
  let since = performance.now(), weighed = 0;
  const due = () => performance.now() - since >= sliceMs;
  interface Share { at: number[]; part: number[]; gain: number[] }
  const shares = new Map<TrafficCourse, Share>(), cells = new Float64Array(CELLS);
  const share = (lane: TrafficCourse) => {
    let got = shares.get(lane);
    if (!got) {
      const { pts, cum, length } = lane.line, period = length + offstage(lane), places = ours(lane);
      cells.fill(0);
      const put = (x: number, z: number, metres: number) => {
        if (x > WEST && z < PAST_Z) return;
        cells[(Math.floor(x / CELL) + 8) * 16 + Math.floor(z / CELL) + 12] += metres / period;
        cells[roadCell(x, z)] += metres / period;
      };
      if (places) places.x.forEach((x, i) => { if (places.in(i)) put(x, places.z[i], 20); });
      else for (let i = 1; i < pts.length; i++) if (!lane.roads[i - 1].tunnel) put((pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2, cum[i] - cum[i - 1]);
      const at = [...cells.keys()].filter(k => cells[k] > 0);
      shares.set(lane, got = { at, part: at.map(k => cells[k]), gain: HOURS.map(() => 0) });
    }
    return got;
  };
  // Cars over (or under) each square's own count, for each share of the busiest hour.
  const over = HOURS.map(() => new Float64Array(CELLS));
  const add = ({ lane, threshold }: Slot, sign: number) => {
    const { at, part } = share(lane);
    HOURS.forEach((hour, h) => { if (threshold < hour) at.forEach((k, i) => { over[h][k] += sign * part[i]; }); });
  };
  // What taking a car off each lane (1), or putting one on (-1), brings the squares closer, for each share.
  const weigh = (sign: number) => {
    for (const { at, part, gain } of shares.values()) for (let h = 0; h < HOURS.length; h++) {
      let sum = 0;
      for (let i = 0; i < at.length; i++) sum += part[i] * (sign * 2 * over[h][at[i]] - part[i]);
      gain[h] = sum;
    }
  };
  const worth = (threshold: number, { gain }: Share) => {
    let sum = 0;
    for (let h = 0; h < HOURS.length; h++) if (threshold < HOURS[h]) sum += gain[h];
    return sum;
  };
  for (const slot of through) {
    add(slot, 1);
    if (due()) { yield HIGHWAY_DEAL; since = performance.now(); }
  }
  // How many of HOURS a car is out for.
  const hours = (threshold: number) => { let h = 0; while (h < HOURS.length && threshold < HOURS[h]) h++; return h; };
  interface Group { lane: TrafficCourse; threshold: number; cars: number[]; next: number }
  const groups: Group[] = [], byLane = new Map<TrafficCourse, Group[]>(), stays = new Uint8Array(dealt.length), gone: number[] = [];
  let count = 0;
  for (const [car, slot] of dealt.entries()) {
    const { lane, threshold } = slot;
    if (owns(lane)) { gone.push(car); add(slot, -1); }
    else {
      const list = byLane.get(lane) ?? byLane.set(lane, []).get(lane)!, h = hours(threshold);
      if (!list[h]) groups.push(list[h] = { lane, threshold, cars: [], next: 0 });
      list[h].cars.push(car);
      stays[car] = 1;
      count++;
    }
    if (due()) { yield HIGHWAY_DEAL; since = performance.now(); }
  }
  for (;;) {
    let best: Group | undefined, most = count > room ? -Infinity : 1e-9;
    weigh(1);
    for (const group of groups) {
      if (group.next === group.cars.length) continue;
      // A lane first looked at here counts as nothing until the next round, as it always has: which cars stay hangs on it.
      const n = worth(group.threshold, share(group.lane));
      weighed++;
      // Of equals, the car dealt first.
      if (n > most || (best && n === most && group.cars[group.next] < best.cars[best.next])) { most = n; best = group; }
    }
    if (!best) break;
    const car = best.cars[best.next++];
    stays[car] = 0;
    count--;
    add(dealt[car], -1);
    if (due()) { yield HIGHWAY_DEAL; since = performance.now(); }
  }
  const others: [number, TrafficCourse, Share][] = [], back: Choice['back'] = [];
  for (const [i, lane] of lanes.entries()) {
    if (owns(lane)) continue;
    others.push([i, lane, share(lane)]);
    if (due()) { yield HIGHWAY_DEAL; since = performance.now(); }
  }
  while (count + back.length < room) {
    let best = -1, onto: [number, TrafficCourse, Share] | undefined, most = 1e-9;
    weigh(-1);
    const seen = new Set<number>();
    for (const [at, car] of gone.entries()) {
      // Any other car out for the same hours is worth the same on each lane.
      const { threshold } = dealt[car], h = hours(threshold);
      if (seen.has(h)) continue;
      seen.add(h);
      for (const other of others) {
        const n = worth(threshold, other[2]);
        weighed++;
        if (n > most) { most = n; best = at; onto = other; }
      }
    }
    if (!onto) break;
    const [car] = gone.splice(best, 1);
    back.push({ car, lane: onto[0] });
    add({ ...dealt[car], lane: onto[1] }, 1);
    if (due()) { yield HIGHWAY_DEAL; since = performance.now(); }
  }
  return { stay: [...stays.keys()].filter(car => stays[car]), back, weighed };
}
/** The cars a choice leaves. */
function chosen({ stay, back }: Choice, dealt: readonly Slot[], lanes: readonly TrafficCourse[]) {
  return [...stay.map(car => dealt[car]), ...back.map(({ car, lane }): Slot => {
    const slot = dealt[car], onto = lanes[lane];
    return { ...slot, lane: onto, phase: slot.phase / (slot.lane.line.length + offstage(slot.lane)) * (onto.line.length + offstage(onto)) };
  })];
}

/** `times` today's cars, for tests: City has the one density. */
export function* throughFleet(drawn: Drawn, times = 1): Build<ThroughFleet> {
  const cap = CONNECTOR_TRAFFIC_CAP.high * times;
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
  const parts = new Map<ThroughCourse, { own: [number, number]; viaduct: Span; strip: Span; meet: number }>();
  const routes = groups.map(({ name, out, points, feeds }) => feeds.map(lane => {
    const all = lane.line, cut = crossing(all, 0, WEST, out), i = Math.floor(all.vertexAt(cut)), p = all.at(cut), edge: P2 = [p.x, p.z];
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
  const feeding = new Set<TrafficCourse>(groups.flatMap(g => g.feeds));
  // Four in five of what the layer deals these lanes on the whole board. The rest of their places downtown go to
  // other cars (balance), which leaves room for the cars past the line under the two caps.
  const total = lanes.reduce((sum, c) => sum + c.dailyFlow * visibleLength(c), 0);
  // One period for all: two of these cars stay the same distance apart for good, so none can run into another.
  const period = Math.ceil((Math.max(...courses.map(c => c.line.length)) + 40) / 20) * 20;
  const slots: Slot[] = [];
  for (const c of courses) c.offstageM = period - c.line.length;
  const gates = routes.map((list): TrafficCourse => {
    const flow = list.reduce((sum, c) => sum + c.dailyFlow, 0), cars = .8 * cap * flow / total;
    return { ...list[0], dailyFlow: cars * 3600 * list[0].speedMps };
  });
  // Dealt lane by lane where they cross x 1800, then each car gets one of the roads its lane leads to downtown.
  slots.push(...slotsFor(gates, Infinity, 1, SEED, 'high'));
  // The quiet hours the layer deals these lanes, spread evenly along each, so that no hour leaves one bare.
  const quiet = slotsFor(lanes, cap, 1, CONNECTOR_TRAFFIC_SEED, 'high').filter(s => feeding.has(s.lane)).map(s => s.threshold).sort((a, b) => a - b);
  slots.forEach((slot, i) => {
    const at = (i * .6180339887 + .5) % 1 * (quiet.length - 1), k = Math.floor(at);
    slot.threshold = quiet[k] + (at - k) * (quiet[k + 1] - quiet[k]);
  });
  // One plain body each, for good. The electric and work bodies show only while the whole layer has a draw to spare,
  // so a board that loads could change such a car in plain sight.
  dealLooks(slots, fleetFor('connector', 'high'), FIRST_PAINT.connector);
  // Evenly again, rather than by chance, so that every road downtown gets its share.
  const nth = gates.map(() => 0);
  for (const slot of slots) {
    const g = gates.indexOf(slot.lane), list = routes[g];
    let pick = (nth[g]++ * .6180339887 + g * .37) % 1 * list.reduce((sum, c) => sum + c.dailyFlow, 0);
    const course = list.find(c => (pick -= c.dailyFlow) < 0) ?? list[list.length - 1];
    slot.lane = course;
    slot.phase = (slot.phase + parts.get(course)!.meet) % period;
  }
  // Shift each lane's cars as one, to where they best even out how many show at once: past x 1800, with every
  // board, without R16, and with downtown alone.
  const windows = new Map(courses.map(c => {
    const { own, viaduct, strip } = parts.get(c)!, past = { from: Math.min(viaduct.from, strip.from), to: Math.max(viaduct.to, strip.to) };
    const on = (boxes: Bounds[]) => [past, ...inside(c.line, ...own, boxes)];
    return [c as TrafficCourse, [[past], on([host]), on([DECK, { ...host, minZ: R16.maxZ }]), on([DECK, DOWNTOWN])]];
  }));
  const steps = period / 20, shown = Array.from({ length: 4 }, () => new Int16Array(steps));
  const put = (cars: Slot[], by: number, n: number) => {
    for (const { lane, phase } of cars) windows.get(lane)!.forEach((spans, w) => {
      for (const { from, to } of spans)
        for (let at = Math.ceil((from - phase - by) / 20); at * 20 + phase + by <= to; at++) shown[w][((at % steps) + steps) % steps] += n;
    });
  };
  for (const slot of slots) put([slot], 0, 1);
  for (let pass = 0; pass < 3; pass++) for (const list of routes) {
    const cars = slots.filter(s => list.includes(s.lane as ThroughCourse));
    let least = Infinity, shift = 0;
    put(cars, 0, -1);
    for (let k = 0; k < 24; k++) {
      const by = k / 24 * period / cars.length;
      put(cars, by, 1);
      let n = 0;
      shown.forEach((row, w) => { for (const c of row) n += c * c * (w ? 1 : 4); });
      put(cars, by, -1);
      if (n < least) { least = n; shift = by; }
    }
    put(cars, shift, 1);
    for (const slot of cars) slot.phase = (slot.phase + shift) % period;
    yield 'through lane';
  }
  // Every 20 m of each lane: where it is, whether the sky is over it, and how far a car due there has got in the rush.
  const past = (x: number, z: number) => x > WEST && z < PAST_Z;
  const within = (boxes: readonly Bounds[], x: number, z: number) => boxes.some(b => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ);
  const samples = new Map(courses.map(course => {
    const { line, roads } = course, n = Math.floor(line.length / 20) + 1, x = new Float64Array(n), z = new Float64Array(n), open = new Uint8Array(n), rush = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      const p = line.at(i * 20);
      x[i] = p.x; z[i] = p.z;
      open[i] = +!roads[Math.min(roads.length - 1, Math.floor(line.vertexAt(i * 20)))].tunnel;
      rush[i] = Math.min(n - 1, Math.round((course.rush ? rushDistance(i * 20, course, course.rush.hour) : i * 20) / 20));
    }
    return [course, { x, z, open, rush }];
  }));
  yield 'through samples';
  const mine = [...feeding].map(lane => nearLine(lane.line));
  const known = new WeakMap<object, boolean>();
  yield 'through ends';
  let latest: { key: string; through: Through } | undefined;
  const fleet: ThroughFleet = {
    courses, slots,
    // A car length beyond the two outer clipping planes, and the whole board to the south.
    bounds: { minX: host.minX, minZ: streetBounds.minZ - 20, maxX: streetBounds.maxX + 20, maxZ: host.maxZ },
    edgeZ: PAST_Z,
    owns(lane) {
      // A board's edge cuts a lane short, so look at its two ends: one is on these lanes, in R16 or beyond. Further
      // south a layer deals the same road many more cars than these, and balance keeps the two together at its count.
      let owned = known.get(lane);
      if (owned === undefined) {
        const { pts } = lane.line;
        known.set(lane, owned = [pts[0], pts[pts.length - 1]].some(p => p[1] < R16.maxZ + .1 && mine.some(near => near(p))));
      }
      return owned;
    },
    on(boards) {
      // City asks a step ahead of the layer that uses it, so the two don't share a frame.
      const key = boards.map(b => [b.minX, b.minZ, b.maxX, b.maxZ].join()).join(' ');
      if (latest?.key === key) return latest.through;
      const spans = new Map<TrafficCourse, Span[]>(), isR16 = (b: Bounds) => b.minX === R16.minX && b.minZ === R16.minZ;
      const loaded = boards.some(isR16), others = boards.filter(b => !isR16(b));
      for (const [course, { own, viaduct, strip }] of parts) {
        // R16 comes and goes with the camera, before this layer is dealt again. Its stretch follows what is drawn there.
        const cached = () => loaded && drawn.westBoard();
        const west = [[DECK, () => drawn.west()], [{ ...R16, maxX: DECK.minX }, () => drawn.westBoard()]] as const;
        const r16 = west.flatMap(([box, shows]) => inside(course.line, ...own, [box]).map((span): Span => ({ ...span, drawn: shows, cached,
          height: s => { const p = course.line.at(s); return drawn.westHeight(p.x, p.z, course.roads[Math.min(course.roads.length - 1, Math.floor(course.line.vertexAt(s)))]); } })));
        const list = [...inside(course.line, ...own, others), ...r16, viaduct, strip].sort((a, b) => a.from - b.from);
        if (list[0].from < .01) list[0].open = 'from';      // the lane's own ends keep the fade every lane has
        if (list[list.length - 1].to > course.line.length - .01) list[list.length - 1].open = 'to';
        spans.set(course, list);
      }
      // R16's far form is not one of the layer's own roads, and downtown's count leaves it out.
      const ours = [...others, ...(loaded ? boards.filter(isR16) : [])];
      // They keep their distances, so one round shows every count there will be.
      const most = () => {
        const count = [new Int16Array(steps), new Int16Array(steps)], boxes = [...others, loaded ? R16 : DECK];
        const seen = new Map(courses.map(course => {
          const { x, z, open, rush } = samples.get(course)!;
          const shown = Uint8Array.from(x, (_, i) => +(open[i] && (past(x[i], z[i]) || within(boxes, x[i], z[i]))));
          return [course as TrafficCourse, [shown, rush.map(i => shown[i])]];
        }));
        // On an open road, and at the height of the rush, which holds cars back near Fifth Street.
        for (const { lane, phase } of slots) seen.get(lane)!.forEach((shown, rush) => {
          const first = Math.round(phase / 20);
          for (let i = 0; i < shown.length; i++) count[rush][(i - first + 2 * steps) % steps] += shown[i];
        });
        return count.reduce((most, row) => row.reduce((m, n) => Math.max(m, n), most), 0);
      };
      const deal = (dealt: readonly Slot[], lanes: readonly TrafficCourse[]): Deal => ({ dealt, lanes, through: slots, owns: fleet.owns,
        ours(lane) {
          const at = samples.get(lane as ThroughCourse);
          return at && { x: at.x, z: at.z, in: i => !!at.open[i] && within(ours, at.x[i], at.z[i]) };
        },
        room: cap + PAST_LINE_CAP * times - most() });
      let ready: { dealt: readonly Slot[]; lanes: readonly TrafficCourse[]; choice: Choice } | undefined;
      // The layer makes its own slots and lanes again, on the same lines.
      const fits = (dealt: readonly Slot[], lanes: readonly TrafficCourse[]) => {
        if (!ready || ready.dealt.length !== dealt.length || ready.lanes.length !== lanes.length) return false;
        const was = ready, place = new Map(lanes.map((lane, i) => [lane, i]));
        return lanes.every((lane, i) => lane.line === was.lanes[i].line && offstage(lane) === offstage(was.lanes[i])) && dealt.every((slot, i) => {
          const { phase, threshold, lane } = was.dealt[i];
          return slot.phase === phase && slot.threshold === threshold && lane === was.lanes[place.get(slot.lane)!];
        });
      };
      latest = { key, through: { fleet, spans, deal,
        *prepare(dealt, lanes) {
          ready = undefined;
          yield HIGHWAY_DEAL;
          const input = deal(dealt, lanes);
          const choice = yield* balance(input);
          ready = { dealt, lanes, choice };
          yield HIGHWAY_DEAL;
        },
        keep(dealt, lanes) {
          const choice = fits(dealt, lanes) ? ready!.choice : runSync(balance(deal(dealt, lanes)));
          ready = undefined;
          return chosen(choice, dealt, lanes);
        } } };
      return latest.through;
    },
  };
  return fleet;
}
