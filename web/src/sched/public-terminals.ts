import { lonLatToScene, sceneToLonLat } from '../core/places';
import type { TerminalRail, TrainState } from '../model/types';
import { Line, type P2 } from '../vignette/geom';
import { ease, nearestOnPath, pointAt, type PathGeom, type Schedule } from './engine';
import { PUBLIC_TERMINAL_ID_MARKER, type Terminal, type TerminalCall, type Turnback, type TurnbackDay } from './turnback';

const STREETCAR = 'marta:route:STREETCAR';
const GREEN = 'marta:route:GREEN';
const MIN_KING_SECONDS = 180;
const STREETCAR_EXIT_SECONDS = 95;
const DOBBS_WESTBOUND_PATH = 'marta:path:155172';
// Westbound Auburn turnout to the yard under the Connector (OSM 544517790 v7,
// 1426305099 v3 and the north end of 544517780 v5). No published depot move is assumed.
const AUBURN_YARD: P2[] = [
  [-84.3785685, 33.7555487], [-84.3786234, 33.7555333], [-84.3786538, 33.7555211],
  [-84.3786748, 33.7555061], [-84.3786806, 33.7554857], [-84.3786816, 33.755454],
  [-84.3786853, 33.7553372], [-84.3786865, 33.7552654], [-84.3786948, 33.7550929],
];
const BERTH_RADIUS = 7;
const SWITCH_TOLERANCE = 5;
const MAX_MATCH_SECONDS = 15 * 60;
const EAST_LEG_SECONDS = 75;
const WEST_LEG_SECONDS = 75;
const KING_ORIGIN = { lon: -84.3757, lat: 33.75 };
// OSM way 78090745 v11: the facing crossover east of King Memorial.
const CROSSOVER: P2[] = [[-84.3743532, 33.7503243], [-84.3740317, 33.750448], [-84.373725, 33.7505659]];
const MAIN_OFFSET = 2.1;
const PAST_SWITCH = 86;
const CONSIST_MARGIN = 74;

const king: Terminal = {
  routeId: GREEN, minSeconds: MIN_KING_SECONDS,
  arrival: { stop: 'marta:stop:908436', bearing: 70 },
  departure: { stop: 'marta:stop:908693', bearing: 250 },
};
const centennial: Terminal = {
  routeId: STREETCAR, minSeconds: 1,
  arrival: { stop: 'marta:stop:211755', bearing: 182 },
  departure: { stop: 'marta:stop:211755', bearing: 182 },
};
const kingHistoric: Terminal = {
  routeId: STREETCAR, minSeconds: 1,
  arrival: { stop: 'marta:stop:211749', bearing: 272 },
};
const dobbs: Terminal = {
  routeId: STREETCAR, minSeconds: 0,
  arrival: { stop: 'marta:stop:211750', bearing: 272 },
  departure: { stop: 'marta:stop:211750', bearing: 272 },
};

interface Leg {
  line: Line;
  points: readonly P2[];
  start: number;
  end: number;
  direction: 1 | -1;
}

interface KingMove {
  outbound: Leg;
  inbound: Leg;
  /** Fraction of the elapsed outward run for which the westbound main is fouled. */
  foulsWestAt: number;
  /** Fraction of the elapsed outward run by which the eastbound main is clear. */
  clearsEastAt: number;
}

function trackPoint(geom: PathGeom, s: number, offset: number) {
  const { lon, lat, heading } = pointAt(geom, s);
  const [x, z] = lonLatToScene(KING_ORIGIN, lon, lat);
  const angle = heading * Math.PI / 180;
  return [x + offset * Math.cos(angle), z + offset * Math.sin(angle)] as P2;
}

function range(geom: PathGeom, start: number, end: number, offset = MAIN_OFFSET) {
  const count = Math.max(1, Math.ceil(Math.abs(start - end) / 5));
  return Array.from({ length: count + 1 }, (_, i) => trackPoint(geom, start + i / count * (end - start), offset));
}

function crossoverS(geom: PathGeom, p: P2) {
  return nearestOnPath(geom, p[0], p[1]).s;
}

function asLeg(line: Line, start: number, end: number, direction: 1 | -1): Leg {
  return { line, start, end, direction, points: line.pts.map(([x, z]) => sceneToLonLat(KING_ORIGIN, x, z)) };
}

function kingMove(schedule: Schedule, arrival: TerminalCall, departure: TerminalCall): KingMove | undefined {
  const east = schedule.path(arrival.pathId), west = schedule.path(departure.pathId);
  if (!east || !west) return;
  const eastSwitch = crossoverS(east, CROSSOVER[0]);
  const westSwitch = crossoverS(west, CROSSOVER.at(-1)!);
  const clear = westSwitch - PAST_SWITCH;
  if (eastSwitch <= arrival.s || westSwitch >= departure.s || clear < CONSIST_MARGIN) return;

  const cross = CROSSOVER.map(([lon, lat]) => lonLatToScene(KING_ORIGIN, lon, lat));
  const eastBefore = range(east, arrival.s - CONSIST_MARGIN, arrival.s);
  const eastToSwitch = range(east, arrival.s, eastSwitch);
  const westBeyond = range(west, westSwitch, clear - CONSIST_MARGIN);
  const joinDistance = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (joinDistance(eastToSwitch.at(-1)!, cross[0]) > SWITCH_TOLERANCE ||
    joinDistance(westBeyond[0], cross.at(-1)!) > SWITCH_TOLERANCE) return;
  const eastPoints = [...eastBefore, ...eastToSwitch.slice(1, -1), ...cross, ...westBeyond.slice(1)];
  const out = new Line(eastPoints);
  const westBefore = range(west, departure.s + CONSIST_MARGIN, departure.s);
  const westToSwitch = range(west, departure.s, westSwitch);
  const back = new Line([...westBefore, ...westToSwitch.slice(1, -1), cross.at(-1)!, ...westBeyond.slice(1)]);
  const clearanceIndex = eastPoints.length - 1;
  const westClear = westBeyond.findIndex(p => joinDistance(p, trackPoint(west, clear, MAIN_OFFSET)) <= 2.6);
  if (westClear < 1) return;
  const outStart = out.cum[eastBefore.length - 1], inStart = back.cum[westBefore.length - 1];
  const outEnd = out.cum[clearanceIndex - (westBeyond.length - 1 - westClear)];
  const inEnd = back.cum[back.pts.length - (westBeyond.length - westClear)];
  const switchStart = out.cum[eastBefore.length + eastToSwitch.length - 2];
  const switchEnd = out.cum[eastBefore.length + eastToSwitch.length + cross.length - 3];
  return {
    outbound: asLeg(out, outStart, outEnd, 1),
    inbound: asLeg(back, inStart, inEnd, -1),
    foulsWestAt: Math.max(0, (switchStart - CONSIST_MARGIN - outStart) / (outEnd - outStart)),
    clearsEastAt: Math.min(1, (switchEnd + CONSIST_MARGIN - outStart) / (outEnd - outStart)),
  };
}

function streetcarExit(schedule: Schedule, call: TerminalCall): Leg | undefined {
  const arrival = schedule.path(call.pathId), road = schedule.path(DOBBS_WESTBOUND_PATH);
  if (!arrival || !road) return;
  const stop = pointAt(arrival, call.s);
  const join = nearestOnPath(road, stop.lon, stop.lat);
  const turnout = nearestOnPath(road, ...AUBURN_YARD[0]);
  if (join.off > 1 || turnout.off > SWITCH_TOLERANCE || turnout.s - join.s < 150) return;
  const approach = range(arrival, call.s - 16, call.s, 0);
  const straight = range(road, join.s, turnout.s, 0);
  const yard = AUBURN_YARD.map(([lon, lat]) => lonLatToScene(KING_ORIGIN, lon, lat));
  const [x, z] = straight.at(-1)!;
  const dx = yard[0][0] - x, dz = yard[0][1] - z;
  // Carry the small offset between the GTFS road shape and the surveyed turnout
  // over the last 30 m of the approach, without a jump or a kink at the switch.
  const lead = 30 / ((turnout.s - join.s) / (straight.length - 1));
  const joined = straight.slice(1, -1).map(([x, z], i): P2 => {
    const f = ease(Math.max(0, 1 - (straight.length - 2 - i) / lead));
    return [x + f * dx, z + f * dz];
  });
  const line = new Line([...approach, ...joined, ...yard]);
  return asLeg(line, line.cum[approach.length - 1], line.length - 16, 1);
}

function baseState(day: TurnbackDay, turn: Turnback, pathId: string, s: number, point: ReturnType<typeof pointAt>): TrainState {
  return {
    ...day.train, id: turn.id, pathId,
    s: { value: s, tier: 'inferred', source: day.source, asOf: day.asOf },
    ...point, turnback: 'matched',
  };
}

export type TerminalInterval = readonly [start: number, end: number];

function moveStart(move: KingMove, turn: Turnback, east: readonly TerminalInterval[], west: readonly TerminalInterval[]) {
  const arrive = turn.arrival.visibleAt, depart = turn.departure!.visibleAt;
  const target = depart - EAST_LEG_SECONDS - WEST_LEG_SECONDS;
  const overlaps = (occupancy: readonly TerminalInterval[], start: number, end: number) =>
    occupancy.some(([a, b]) => a < end && start < b);
  // Invert the ease by sampling its monotone curve. Rounding expands the two occupied directions.
  const crosses = Array.from({ length: EAST_LEG_SECONDS + 1 }, (_, s) => ease(s / EAST_LEG_SECONDS));
  const westFirst = Math.max(0, crosses.findIndex(p => p >= move.foulsWestAt) - 1);
  const eastLast = Math.min(EAST_LEG_SECONDS, crosses.findIndex(p => p >= move.clearsEastAt) + 1);
  for (let start = target; start >= arrive; start--) {
    if (!overlaps(east, arrive, start + eastLast) && !overlaps(west, start + westFirst, depart)) return start;
  }
}

function railState(day: TurnbackDay, turn: Turnback, leg: Leg, progress: number, call: TerminalCall): TrainState {
  const s = leg.start + (leg.end - leg.start) * progress;
  const { x, z, dx, dz } = leg.line.at(s);
  const [lon, lat] = sceneToLonLat(KING_ORIGIN, x, z);
  const heading = (Math.atan2(dx * leg.direction, -dz * leg.direction) * 180 / Math.PI + 360) % 360;
  return {
    ...baseState(day, turn, call.pathId, call.s, { lon, lat, heading }),
    turnback: turn.departure ? 'matched' : 'exit',
    terminalRail: {
      points: leg.points, fraction: s / leg.line.length, berthFraction: leg.start / leg.line.length, direction: leg.direction,
      berthWeight: 1 - Math.min(1, Math.abs(s - leg.start) / 55),
    },
  };
}

function kingState(day: TurnbackDay, secs: number, turn: Turnback, move: KingMove, start: number): TrainState {
  const reversing = secs >= start + EAST_LEG_SECONDS;
  const leg = reversing ? move.inbound : move.outbound;
  const progress = reversing
    ? ease(Math.min(1, (turn.departure!.visibleAt - secs) / WEST_LEG_SECONDS))
    : ease(Math.max(0, (secs - start) / EAST_LEG_SECONDS));
  return railState(day, turn, leg, progress, reversing ? turn.departure! : turn.arrival);
}

interface ServiceTurn {
  turn: Turnback;
  start?: number;
  move?: KingMove;
  exit?: Leg;
  held?: TrainState;
}

export function publicTerminals(schedule: Schedule) {
  const routes = [king, centennial, dobbs, kingHistoric].map(terminal => ({ terminal, read: schedule.terminalReader(terminal, PUBLIC_TERMINAL_ID_MARKER) }));
  const ready = new WeakMap<readonly Turnback[], ServiceTurn[]>();
  const kingMoves = new Map<string, KingMove | undefined>();
  const depotRuns = new Map<string, Leg | undefined>();

  function prepare(day: TurnbackDay, terminal: Terminal) {
    const cached = ready.get(day.turns);
    if (cached) return cached;
    const turns: ServiceTurn[] = [];
    const traffic = terminal === king ? schedule.kingTerminalTraffic(day.serviceDay, king) : undefined;
    for (const turn of day.turns) {
      const { arrival, departure } = turn;
      if (!departure) {
        if (terminal !== kingHistoric) continue;
        const key = `${arrival.pathId}:${arrival.s}`;
        if (!depotRuns.has(key)) depotRuns.set(key, streetcarExit(schedule, arrival));
        const exit = depotRuns.get(key);
        if (exit) turns.push({ turn, exit });
        continue;
      }
      const a = schedule.path(arrival.pathId), d = schedule.path(departure.pathId);
      if (!a || !d) continue;
      if (terminal === king && traffic) {
        const key = `${arrival.pathId}:${arrival.s}:${departure.pathId}:${departure.s}`;
        if (!kingMoves.has(key)) kingMoves.set(key, kingMove(schedule, arrival, departure));
        const move = kingMoves.get(key);
        if (!move) continue;
        const start = moveStart(move, turn, traffic.east, traffic.west);
        if (start !== undefined) turns.push({ turn, start, move });
      } else {
        const p = pointAt(a, arrival.s), q = pointAt(d, departure.s);
        const [x, z] = lonLatToScene(p, q.lon, q.lat);
        // These are through seams on the tram loop, not opposite tracks. An unfamiliar feed can
        // still draw both published trips without inferring any jump between their positions.
        if (Math.hypot(x, z) <= BERTH_RADIUS && Math.abs((p.heading - q.heading + 540) % 360 - 180) < 20)
          turns.push({ turn, held: baseState(day, turn, arrival.pathId, arrival.s, p) });
      }
    }
    turns.sort((a, b) => a.turn.arrival.visibleAt - b.turn.arrival.visibleAt);
    ready.set(day.turns, turns);
    return turns;
  }

  type Snapshot = {
    minute: number;
    ms: number;
    groups: { day: TurnbackDay; plans: ServiceTurn[] }[];
    aliases: Turnback[];
  };
  // City samples continuously while road traffic replays earlier streetcar seconds. Each has
  // a separate minute snapshot so historical queries do not evict the visible train's clock.
  let visible: Snapshot | undefined;
  let historical: Snapshot | undefined;
  let visibleIncludesGreen = false;

  function snapshot(date: Date, minute: number, includeGreen: boolean): Snapshot {
    const groups = routes.flatMap(({ terminal, read }) => terminal === king && !includeGreen ? []
      : read(date).map(day => ({ day, plans: prepare(day, terminal) })));
    return {
      minute, ms: date.getTime(), groups,
      aliases: groups.flatMap(({ plans }) => plans.filter(({ turn }) => turn.departure).map(({ turn }) => turn)),
    };
  }

  return (date: Date, includeGreen: boolean, history = false) => {
    const ms = date.getTime(), minute = Math.floor(ms / 60_000);
    let current = history ? historical : visible;
    if (!current || minute !== current.minute || (!history && includeGreen !== visibleIncludesGreen)) {
      current = snapshot(date, minute, includeGreen);
      if (history) historical = current;
      else {
        visible = current;
        visibleIncludesGreen = includeGreen;
      }
    }
    const states: TrainState[] = [], superseded: string[] = [];
    let turns = current.aliases;
    for (const { day, plans } of current.groups) {
      const secs = day.secs + (ms - current.ms) / 1000;
      // Only arrivals in the last 15 minutes can still occupy an inferred slot.
      let lo = 0, hi = plans.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (plans[mid].turn.arrival.visibleAt < secs - MAX_MATCH_SECONDS) lo = mid + 1;
        else hi = mid;
      }
      for (let i = lo; i < plans.length; i++) {
        const { turn, start, move, exit, held } = plans[i];
        const { arrival, departure } = turn;
        if (arrival.visibleAt > secs) break;
        const elapsed = secs - arrival.visibleAt;
        if (!departure) {
          if (exit && elapsed > 0 && elapsed < STREETCAR_EXIT_SECONDS) {
            states.push(railState(day, turn, exit, ease(elapsed / STREETCAR_EXIT_SECONDS), arrival));
            turns = [...turns, turn];
          }
          continue;
        }
        if (secs === departure.visibleAt && elapsed === 0) superseded.push(arrival.id);
        if (elapsed <= 0 || secs >= departure.visibleAt) continue;
        if (move && start !== undefined) states.push(kingState(day, secs, turn, move, start));
        else if (held) {
          const secondsLeft = departure.visibleAt - secs;
          if (secondsLeft >= 6) states.push(held);
          else {
            const path = schedule.path(departure.pathId)!;
            const target = pointAt(path, departure.s);
            const progress = ease(1 - secondsLeft / 6);
            states.push({
              ...held, lon: held.lon + (target.lon - held.lon) * progress,
              lat: held.lat + (target.lat - held.lat) * progress,
              terminalBerth: { pathId: departure.pathId, s: departure.s, progress },
            });
          }
        }
      }
    }
    return { states, turns, superseded };
  };
}
