/**
 * City's traffic rejoin, spread over frames (docs/streaming-plan.md): rebuilding the Connector
 * traffic when an area mounts or unmounts was one 80–100 ms task at 6x CPU (116–256 ms on the A16).
 */
import { frameOrTimeout, runBudgeted, runSync, sliceBudget, type BudgetOptions, type Build } from '../core/slice';

/**
 * A task of its own after the next frame. A step run inside the frame callback would share that
 * frame's long task with a near-house build (house-lod ensureNear runs during render).
 */
const afterFrame = () => frameOrTimeout().then(() => new Promise<void>(resolve => setTimeout(resolve, 0)));

/** Runs one stepped build at a time: starting or cancelling stops the one under way at its next step. */
export class LatestBuild {
  private newest = 0;
  private startedAt = -Infinity;
  /** `budget` null runs each build at once (?slice=0, Node). */
  constructor(private readonly budget: BudgetOptions['budgetMs'] | null = sliceBudget(), private readonly nextTask: () => Promise<unknown> = afterFrame) { }

  /** `build` is called when its first step runs, and applies its own result in its last. */
  async start(build: () => Build<void>) {
    const id = ++this.newest;
    this.startedAt = performance.now();
    if (!this.budget) { runSync(build()); return; }
    const superseded = () => id !== this.newest;
    function* whileNewest(): Build<void> {
      if (superseded()) return;
      const steps = build();
      try {
        for (let r = steps.next(); !r.done; r = steps.next()) {
          yield r.value;
          if (superseded()) return;
        }
      } finally {
        // Closes a build stopped part way, so its own cleanup runs. Does nothing to a finished one.
        steps.return();
      }
    }
    await this.nextTask();
    if (superseded()) return;
    await runBudgeted(whileNewest(), { budgetMs: this.budget, nextFrame: this.nextTask });
  }

  cancel() {
    this.newest++;
    this.startedAt = -Infinity;
  }

  /** Whether a build started at or after `time` stands (under way or done), so none need be started for it. */
  startedSince(time: number) { return this.startedAt >= time; }
}
