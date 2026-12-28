import { sceneToLonLat } from '../../core/places';
import type { TrainState } from '../../model/types';
import { ease } from '../../sched/engine';
import type { Terminal, TerminalCall, Turnback, TurnbackDay } from '../../sched/turnback';
import { CAR_GAP, CAR_LENGTH } from '../../vignette/cq400';
import { Line, type P2 } from '../../vignette/geom';

export const LINDBERGH: Terminal = {
  routeId: 'marta:route:RED',
  arrival: { stop: 'marta:stop:907823', bearing: 180 },
  departure: { stop: 'marta:stop:907775', bearing: 0 },
  minSeconds: 120,
};

const PITCH = CAR_LENGTH + CAR_GAP;
const EXIT_SECONDS = 58;
const TRAVEL_SECONDS = 80;
const chainageAtZ = (line: Line, z: number) => {
  const end = line.pts.findIndex(p => p[1] <= z);
  if (end < 1) return;
  const f = (z - line.pts[end - 1][1]) / (line.pts[end][1] - line.pts[end - 1][1]);
  return line.cum[end - 1] + f * (line.cum[end] - line.cum[end - 1]);
};

export interface NorthTerminalPose {
  line: Line;
  along: number;
  dir: number;
  pocket?: boolean;
  /** The berth map uses GTFS metres while NX uses physical chainage. Ease the
   * small spacing correction out on the way to the switch and back at the berth. */
  berthOffsets?: readonly number[];
  berthWeight?: number;
}

/** Both approach lines begin on the identical NX polyline. A stationary reversal
 * therefore changes the active cab without changing the track under any car. */
export function northTurnback(roads: ReadonlyMap<string, P2[]>, mains: Line[], clipZ: number,
  berth: (call: TerminalCall, count: number) => (NorthTerminalPose & { berthOffsets: number[] }) | undefined, origin: { lon: number; lat: number }) {
  // The way builder orders its roads north to south. The pose lines follow the mains' south-to-north chainage.
  const nx = [...(roads.get('NX') ?? [])].reverse();
  if (nx.length < 2) return;
  const pocket = new Line(nx);
  const approaches: { line: Line; offset: number }[] = [];
  for (const [i, id] of ['NNL', 'NNR'].entries()) {
    const leg = [...(roads.get(id) ?? [])].reverse();
    const main = mains[i];
    const joint = leg.at(-1);
    if (!joint || nx.at(-1) !== leg[0]) return;
    const join = main.pts.findIndex(([x, z]) => x === joint[0] && z === joint[1]);
    if (join === -1) return;
    const lead = new Line([...nx, ...leg.slice(1)]);
    approaches.push({
      line: new Line([...lead.pts, ...main.pts.slice(join + 1)]),
      offset: lead.length - main.cum[join],
    });
  }
  const pocketCentre = pocket.length / 2;
  const mouth = chainageAtZ(mains[0], clipZ);
  const poses = new WeakMap<TrainState, NorthTerminalPose>();
  type Movement = { turn: Turnback; start: number; end: number; inboundOffsets: number[]; outboundOffsets?: number[] };
  const prepared = new WeakMap<readonly Turnback[], Movement[]>();

  function prepare(day: TurnbackDay) {
    const cached = prepared.get(day.turns);
    if (cached) return cached;
    const count = Math.max(1, Math.round(day.train.lengthM.value / CAR_LENGTH));
    const length = count * PITCH - CAR_GAP;
    const movements: Movement[] = [];
    for (const turn of day.turns) {
      const start = berth(turn.arrival, count);
      if (!start || start.line !== mains[0] || start.dir !== -1) continue;
      const end = turn.departure && berth(turn.departure, count);
      if (end && end.line === mains[1] && end.dir === 1 && length + 4 <= pocket.length) {
        movements.push({ turn, start: start.along, end: end.along,
          inboundOffsets: start.berthOffsets, outboundOffsets: end.berthOffsets });
      } else if (mouth !== undefined) {
        // The timetable can name a candidate whose path cannot reach NX.
        const exit = mouth + length / 2 + 8;
        movements.push({ turn: { id: turn.id, arrival: turn.arrival }, start: start.along, end: exit,
          inboundOffsets: [...start.berthOffsets].reverse() });
      }
    }
    prepared.set(day.turns, movements);
    return movements;
  }

  function move({ turn, start, end, inboundOffsets, outboundOffsets }: Movement, secs: number): NorthTerminalPose | undefined {
    const since = secs - turn.arrival.visibleAt;
    const until = (turn.departure?.visibleAt ?? Infinity) - secs;
    if (since <= 0 || until <= 0) return;
    if (!turn.departure) {
      if (since >= EXIT_SECONDS) return;
      // Switch cabs while stopped at the berth, then clear the hood on the same
      // main. Every car has passed the clip plane before the inferred exit ends.
      const f = ease(since / EXIT_SECONDS);
      return { line: mains[0], along: start + f * (end - start), dir: 1,
        berthOffsets: inboundOffsets, berthWeight: 1 - f };
    }
    const total = since + until;
    const travel = Math.min(TRAVEL_SECONDS, total / 2);
    const departing = since >= total / 2;
    const approach = approaches[departing ? 1 : 0];
    const platform = (departing ? end : start) + approach.offset;
    const f = ease(Math.max(0, 1 - (departing ? until : since) / travel));
    return { line: approach.line, along: pocketCentre + (platform - pocketCentre) * f,
      dir: departing ? 1 : -1, pocket: true, berthOffsets: departing ? outboundOffsets : inboundOffsets, berthWeight: f };
  }

  function sample(days: TurnbackDay[]) {
    const states: TrainState[] = [];
    const turns: Turnback[] = [];
    for (const day of days) {
      for (const movement of prepare(day)) {
        const { turn } = movement;
        turns.push(turn);
        const pose = move(movement, day.secs);
        if (!pose) continue;
        const p = pose.line.at(pose.along);
        const [lon, lat] = sceneToLonLat(origin, p.x, p.z);
        const state: TrainState = {
          ...day.train,
          id: turn.id,
          pathId: turn.id,
          s: { value: pose.along, tier: 'inferred', source: day.source, asOf: day.asOf },
          heading: (Math.atan2(p.dx * pose.dir, -p.dz * pose.dir) * 180 / Math.PI + 360) % 360,
          lon, lat,
          turnback: turn.departure ? 'matched' : 'exit',
        };
        poses.set(state, pose);
        states.push(state);
      }
    }
    return { states, turns };
  }

  return { sample, pose: (state: TrainState) => poses.get(state) };
}
