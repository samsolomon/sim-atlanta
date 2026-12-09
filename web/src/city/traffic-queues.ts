import { nextGreen, type CourseSignal } from './traffic-signals';
import type { Build } from '../core/slice';

export interface MovingBlock { rear: number; front: number }
export type MovingBlocks = (seconds: number) => readonly MovingBlock[];
export interface QueueTrip { start: number; length: number }
export const MOVING_QUEUE_WAIT_S = 180;
const STEP = .5;
// A warm cohort rebuild may span many simulated minutes. Keep each draw's
// replay work bounded, including when another slot changes during catch-up.
const REPLAY_STEPS_PER_FRAME = 64;
const GAP = 2;

/** A deterministic replay cache, not a frame-delta simulation. Fractional samples
 * never change checkpoints, and a backward seek rebuilds from the same grid. */
export class MovingQueue {
  private key = '';
  private tick = 0;
  private positions: (number | null)[] = [];
  private lastClock = -Infinity;
  private cohort: readonly QueueTrip[] = [];
  private shown: (number | null)[] = [];
  private rebuilding = false;
  /** Indexed like the poses returned by at(), including during a replay rebuild. */
  brakes: boolean[] = [];
  steps = 0;

  constructor(private readonly signals: readonly CourseSignal[], private readonly length: number,
    private readonly speed: number, private readonly blocks: MovingBlocks) {}

  /**
   * The seek at() makes on its first call (no clock yet), as a build that yields every few grid
   * steps (core/slice.ts): it replays the cohort from its earliest start to `now`, minutes of grid on
   * a streetcar course. at() then carries on from here, so a layer can be primed in tasks before it
   * shows instead of replaying in its first frame. Same state as at(trips, now) would leave.
   */
  *prime(trips: readonly QueueTrip[], now: number): Build<void> {
    if (!trips.length) return;
    this.cohort = trips.map(trip => ({ ...trip }));
    this.key = trips.map(t => `${t.start}:${t.length}`).join('|');
    this.tick = Math.floor(Math.min(...trips.map(t => t.start)) / STEP);
    this.positions = trips.map(() => null);
    this.rebuilding = false;
    const order = trips.map((_,i)=>i).sort((a,b)=>trips[a].start-trips[b].start || a-b);
    const target = Math.floor(now / STEP);
    for (let n = 1; this.tick < target; n++) {
      this.positions = this.advance(trips, order, this.positions, this.tick*STEP, (this.tick+1)*STEP);
      this.tick++;
      if (n % 16 === 0) yield 'queue replay';
    }
    // One at() on the primed grid (no replay left): sets the drawn poses, brakes and clock exactly as
    // a fresh seek would, so a cohort that changes before the first draw keeps its survivors' poses.
    this.at(trips, now);
  }

  at(trips: readonly QueueTrip[], now: number): (number | null)[] {
    if (!trips.length) {
      this.lastClock = -Infinity;
      this.shown = [];
      this.brakes = [];
      return [];
    }
    const delta = now - this.lastClock;
    // Reserve at least half the budget to close the backlog at accelerated clocks.
    // A backward or larger forward jump resolves immediately as a seek.
    const continuous = delta >= 0 && delta <= STEP * REPLAY_STEPS_PER_FRAME / 2;
    this.lastClock = now;
    const key = trips.map(t => `${t.start}:${t.length}`).join('|');
    const target = Math.floor(now / STEP);
    if (key !== this.key || target < this.tick) {
      this.rebuilding = continuous && this.key !== key;
      if (this.rebuilding) {
        // Keep the last drawn pose of each surviving trip during catch-up.
        // A recycled slot must never inherit its predecessor's position.
        const previous = this.cohort.slice();
        const indices = trips.map(trip => {
          const i = previous.findIndex(p => p?.start === trip.start && p.length === trip.length);
          if (i >= 0) delete previous[i];
          return i;
        });
        this.shown = indices.map(i => this.shown[i] ?? null);
        this.brakes = indices.map(i => this.brakes[i] ?? false);
      }
      // A copy: callers may reuse and update their trip objects in place between frames.
      this.cohort = trips.map(trip => ({ ...trip }));
      this.key = key;
      this.tick = Math.floor(Math.min(...trips.map(t => t.start)) / STEP);
      this.positions = trips.map(() => null);
    }
    const order = trips.map((_,i)=>i).sort((a,b)=>trips[a].start-trips[b].start || a-b);
    const stop = this.rebuilding && continuous ? Math.min(target, this.tick + REPLAY_STEPS_PER_FRAME) : target;
    while (this.tick < stop) {
      this.positions = this.advance(trips, order, this.positions, this.tick*STEP, (this.tick+1)*STEP);
      this.tick++;
    }
    if (this.tick < target) return this.shown;
    this.rebuilding = false;
    const from = this.tick*STEP;
    let positions = this.positions;
    // The forward grid pose distinguishes a real hold from two draws at a pinned clock.
    const next = this.advance(trips, order, this.positions, from, from+STEP);
    if (now > from) {
      // Interpolate immutable grid states. Sampling a newly entering streetcar
      // at arbitrary frame times could otherwise pull a fractional frame back.
      const signalLimit = this.advance(trips, order, this.positions, from, now, []);
      positions = trips.map((trip,i) => {
        if (trip.start>now || next[i]===null) return null;
        const begin=Math.max(from,trip.start), before=this.positions[i] ?? 0;
        const f=(now-begin)/(from+STEP-begin);
        return Math.min(before+(next[i]!-before)*f,signalLimit[i] ?? Infinity);
      });
    }
    this.shown = positions.map(p => p !== null && p <= this.length ? p : null);
    this.brakes.length = trips.length;
    for (let i = 0; i < trips.length; i++) {
      const shown = this.shown[i], end = next[i];
      this.brakes[i] = shown !== null && end !== null && end <= shown + 1e-7;
    }
    return this.shown;
  }

  private advance(trips: readonly QueueTrip[], order: number[], previous: readonly (number|null)[], from: number, to: number, blocks = this.blocks(to)) {
    this.steps++;
    const positions = [...previous];
    let leader = -1;
    for (const i of order) {
      const trip = trips[i];
      if (trip.start > to) continue;
      const before = previous[i] ?? 0;
      const begin = Math.max(from,trip.start);
      let position = before + Math.max(0,to-begin)*this.speed;
      for (const sig of this.signals) {
        const stop = Math.max(0,sig.s-trip.length/2);
        if (before > stop+1e-7 || position <= stop) continue;
        const arrival = begin + (stop-before)/this.speed;
        const release = nextGreen(sig.key,sig.axis,arrival);
        position = Math.min(position,stop+Math.max(0,to-release)*this.speed);
      }
      for (const block of blocks) {
        // A streetcar already behind this car must not pull it backwards.
        if (before > block.rear || block.front < 0 || block.rear > this.length) continue;
        position = Math.min(position,Math.max(before,block.rear-trip.length/2-GAP));
      }
      if (leader >= 0) {
        const limit = positions[leader]!-trips[leader].length/2-trip.length/2-GAP;
        position = Math.min(position,Math.max(before,limit));
      }
      positions[i] = position;
      leader = i;
    }
    return positions;
  }
}
