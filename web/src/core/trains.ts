/**
 * Which trains are on the map right now: timetable trains, with live MARTA rail
 * replacing its timetable counterparts when the clock shows the real present.
 * Shared by the 2D map and the 3D diorama so both always agree.
 */
import type { LiveMarta } from '../live/marta';
import type { TrainState } from '../model/types';
import type { Schedule } from '../sched/engine';
import type { Turnback } from '../sched/turnback';
import { clock } from './clock';
import { publicTerminals } from '../sched/public-terminals';

declare const __CITY_STRIP__: boolean;

export type CityTrainSupplement = (now: Date) => { states: TrainState[]; turns: Turnback[] } | undefined;

export class TrainSource {
  current: TrainState[] = [];
  private turns: readonly Turnback[] = [];
  private publicTurns: readonly Turnback[] = [];
  private sampleTerminals: ReturnType<typeof publicTerminals>;

  constructor(
    readonly schedule: Schedule,
    readonly live: LiveMarta,
  ) {
    this.sampleTerminals = publicTerminals(schedule);
  }

  get liveActive() {
    return clock.isRealTime() && this.live.available;
  }

  private isMartaRail(routeId: string) {
    return this.schedule.routes.get(routeId)?.mode === 'heavy_rail' && routeId.startsWith('marta:');
  }

  /** Recompute `current` for the clock's present moment. */
  update(now = clock.now(), citySupplement?: CityTrainSupplement): TrainState[] {
    const live = this.liveActive;
    const terminal = this.sampleTerminals(now, !live);
    this.publicTurns = terminal.turns;
    const scheduled = this.schedule.trainsAt(now);
    for (const id of terminal.superseded) {
      const i = scheduled.findIndex(t => t.id === id);
      if (i >= 0) scheduled.splice(i, 1);
    }
    this.current = live
      ? scheduled.filter((t) => !this.isMartaRail(t.routeId)).concat(this.live.trains())
      : scheduled;
    if (__CITY_STRIP__ || import.meta.env.MODE === 'test') {
      const supplement = live ? undefined : citySupplement?.(now);
      this.turns = supplement?.turns ?? [];
      if (supplement?.states.length) this.current = this.current.concat(supplement.states);
    }
    if (terminal.states.length) this.current = this.current.concat(terminal.states);
    return this.current;
  }

  scheduledStreetcarsAt(now: Date): TrainState[] {
    const terminal = this.sampleTerminals(now, false, true);
    return this.schedule.trainsAt(now)
      .filter(t => t.routeId === 'marta:route:STREETCAR' && !terminal.superseded.includes(t.id))
      .concat(terminal.states);
  }

  isPublicTurnback(turn: Turnback) {
    return this.publicTurns.includes(turn);
  }

  turnbackFor(id: string) {
    const drawn = this.find(id);
    const matches = (t: Turnback) => t.id === id || t.id === drawn?.id;
    return this.publicTurns.find(matches)
      ?? (__CITY_STRIP__ || import.meta.env.MODE === 'test' ? this.turns.find(matches) : undefined);
  }

  find(id: string) {
    const exact = this.current.find(t => t.id === id);
    if (exact) return exact;
    const linked = (t: Turnback) => id === t.id || id === t.arrival.id || id === t.departure?.id;
    const resolve = (turn: Turnback) => this.current.find(t =>
      t.id === turn.id || t.id === turn.arrival.id || t.id === turn.departure?.id);
    // A tram trip can be the departure from one terminus and the arrival at the next.
    // If both links exist, take the one that currently has a vehicle.
    for (const turn of this.publicTurns) {
      if (!linked(turn)) continue;
      const current = resolve(turn);
      if (current) return current;
    }
    if (__CITY_STRIP__ || import.meta.env.MODE === 'test') {
      const turn = this.turns.find(linked);
      if (turn) return resolve(turn);
    }
  }
}
