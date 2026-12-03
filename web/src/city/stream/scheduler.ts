/**
 * The streaming scheduler (docs/streaming-plan.md §6): one area build at a time, in order. What to
 * load stays with SquareMosaic.approach(); this decides when each build starts. Fetches are not held:
 * a build asks for its turn once its files are in. Pure, so the order is unit tested.
 */

/** 0: needed now (a link, a destination, a followed vehicle, the full board). 1: the loading rules
 * ask for it. 2: prefetch, from where the camera is heading. */
export type Priority = 0 | 1 | 2;
export interface Rank { priority: Priority; distance: number }

export const byRank = (a: Rank, b: Rank) => a.priority - b.priority || a.distance - b.distance;

/** Turns at building. Ranks are read when a turn is handed out, so a camera that has moved on
 * reorders the builds still waiting. Equal ranks go in the order they asked. */
export class BuildTurns {
  private busy = false;
  private readonly waiting: { rank: () => Rank; go: (release: () => void) => void }[] = [];

  /** Resolves with the turn's release (safe to call twice) when this build may start. */
  take(rank: () => Rank): Promise<() => void> {
    const turn = new Promise<() => void>(go => { this.waiting.push({ rank, go }); });
    // On a microtask, so builds that ask together are compared before one is picked.
    void Promise.resolve().then(() => this.next());
    return turn;
  }

  private next() {
    if (this.busy || !this.waiting.length) return;
    let best = 0, bestRank = this.waiting[0].rank();
    for (let i = 1; i < this.waiting.length; i++) {
      const rank = this.waiting[i].rank();
      if (byRank(rank, bestRank) < 0) { best = i; bestRank = rank; }
    }
    const [{ go }] = this.waiting.splice(best, 1);
    this.busy = true;
    let released = false;
    go(() => {
      if (released) return;
      released = true;
      this.busy = false;
      this.next();
    });
  }
}

/** Where a point moving steadily from `from` (at `then`) to `to` (at `now`) will be `aheadMs` later,
 * no farther than `maxM` from `to`. Null when it hasn't moved, or the step is too old or too fast to
 * be a pan (a link, a jump). */
export function ahead(from: { x: number; z: number }, then: number, to: { x: number; z: number }, now: number,
  aheadMs = 1000, maxM = 600) {
  const dt = now - then, dx = to.x - from.x, dz = to.z - from.z, step = Math.hypot(dx, dz);
  if (!(dt > 0) || dt > 500 || step < 0.5 || step / dt > 5) return null;
  const k = Math.min(aheadMs / dt, maxM / step);
  return { x: to.x + dx * k, z: to.z + dz * k };
}
