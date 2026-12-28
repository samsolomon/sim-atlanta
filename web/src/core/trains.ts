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

declare const __CITY_STRIP__: boolean;

export type CityTrainSupplement = (now: Date) => { states: TrainState[]; turns: Turnback[] } | undefined;

export class TrainSource {
  current: TrainState[] = [];
  private turns: readonly Turnback[] = [];

  constructor(
    readonly schedule: Schedule,
    readonly live: LiveMarta,
  ) {}

  get liveActive() {
    return clock.isRealTime() && this.live.available;
  }

  private isMartaRail(routeId: string) {
    return this.schedule.routes.get(routeId)?.mode === 'heavy_rail' && routeId.startsWith('marta:');
  }

  /** Recompute `current` for the clock's present moment. */
  update(now = clock.now(), citySupplement?: CityTrainSupplement): TrainState[] {
    const scheduled = this.schedule.trainsAt(now);
    const live = this.liveActive;
    if (__CITY_STRIP__ || import.meta.env.MODE === 'test') {
      const supplement = live ? undefined : citySupplement?.(now);
      this.turns = supplement?.turns ?? [];
      if (supplement?.states.length) return this.current = scheduled.concat(supplement.states);
    }
    this.current = live
      ? scheduled.filter((t) => !this.isMartaRail(t.routeId)).concat(this.live.trains())
      : scheduled;
    return this.current;
  }

  turnbackFor(id: string) {
    const drawn = this.find(id);
    return this.turns.find(t => t.id === id || t.id === drawn?.id);
  }

  find(id: string) {
    const exact = this.current.find(t => t.id === id);
    if (exact || (!__CITY_STRIP__ && import.meta.env.MODE !== 'test')) return exact;
    const turn = this.turns.find(t => id === t.id || id === t.arrival.id || id === t.departure?.id);
    if (turn) return this.current.find(t => t.id === turn.id || t.id === turn.arrival.id || t.id === turn.departure?.id);
  }
}
