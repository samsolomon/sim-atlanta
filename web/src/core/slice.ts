/**
 * Cooperative slicing for long builds. A build is written once as a generator that yields
 * between units of work; `runSync` runs it to completion (boot, tests), and `runBudgeted`
 * steps it a share of each frame (background mounts), so no single frame carries the
 * whole build. The result is the same either way: a yield only hands control back, it never
 * reorders work.
 */
/** A build yields a stage label (or nothing) between units. Budgeted drivers can end the frame on a label. */
export type Build<T> = Generator<string | void, T, void>;

export function runSync<T>(build: Build<T>): T {
  for (;;) {
    const r = build.next();
    if (r.done) return r.value;
  }
}

export interface BudgetOptions {
  /** Milliseconds of work per frame; read each frame, so it can shrink while the user drags.
   * `restMs` is what the rest of the last frame cost, without any build's own work (0 at the start). */
  budgetMs: (restMs: number) => number;
  /** Resolves on the next frame (requestAnimationFrame by default). */
  nextFrame?: () => Promise<unknown>;
  /** A stage that must end its frame even if it finished within budget. */
  breakFrame?: (label: string | void) => boolean;
  now?: () => number;
  /** Filled in as the build runs: the gate metric is the longest slice of build work in one frame. */
  stats?: SliceStats;
  /** This build's own steps are added here, ms. `stats.totalMs` is shared by every build on the
   * page, so a change in it over one build's lifetime also counts whatever overlapped it. */
  work?: { ms: number };
  /** Optional trace for the step that ended a slice strictly over budget, including completion. */
  onOverrun?: (label: string, ms: number) => void;
}

export interface SliceStats {
  frames: number;
  /** Longest run of build work inside one frame, ms, and the label of the step that ended it. */
  maxSliceMs: number;
  maxSliceAt: string;
  /** Longest single step (between two yields), ms, and its label. */
  maxStepMs: number;
  maxStepAt: string;
  totalMs: number;
}

export const emptySliceStats = (): SliceStats => ({ frames: 0, maxSliceMs: 0, maxSliceAt: '', maxStepMs: 0, maxStepAt: '', totalMs: 0 });

/**
 * Set by City: `dragging` while a camera gesture is held, `inputAt` the last time the camera was
 * in use (builds then stay out of the way), and today's `dayOfYear`, so a sliced build
 * dresses its trees for today. `building` counts sliced builds in progress (runBudgeted), for
 * other background work to defer to; `workedMs` totals the time they have spent building.
 */
export const sliceInput = { dragging: false, inputAt: -Infinity, dayOfYear: 180, building: 0, workedMs: 0 };

/**
 * Build time per frame, all section builds together. While the camera is in use (a drag, or input
 * within `idleAfterMs`) building takes `movingMs`. Otherwise it takes `idleShare` of what the
 * rest of the last frame cost, from `idleMinMs` to `idleMaxMs`: a still map fills fast (measured
 * in docs/perf.md), and steps back as soon as someone touches it.
 */
export const SHARE = { movingMs: 2, idleAfterMs: 1000, idleShare: 1, idleMinMs: 4, idleMaxMs: 25 };

type Vec = { readonly x: number; readonly y: number; readonly z: number };

/**
 * Call once a frame, after everything that moves the camera: marks it in use whenever the view
 * changed since the last frame, however it moved (a gesture, a key, a slider, a glide, a followed
 * vehicle). Movements too small to see do not count, or a damped orbit's long tail would: about a
 * tenth of a pixel, which grows with the orbit distance (2 cm at the closest views).
 */
export function cameraWatch() {
  const last = new Float64Array(10);
  let seen = false;
  return (position: Vec, target: Vec, turn: Vec & { readonly w: number }, now = performance.now()) => {
    const view = [position.x, position.y, position.z, target.x, target.y, target.z, turn.x, turn.y, turn.z, turn.w];
    // City's 22° lens spans about 4e-4 of the orbit distance per pixel.
    const still = Math.max(.02, 5e-5 * Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z));
    if (seen && view.every((v, i) => Math.abs(v - last[i]) <= (i < 6 ? still : 2e-5))) return;
    if (seen) sliceInput.inputAt = now;
    seen = true;
    last.set(view);
  };
}

/** No camera is in use: for a City that is leaving, or a gesture that will never end. */
export function releaseCamera() {
  sliceInput.dragging = false;
  sliceInput.inputAt = -Infinity;
}

/** One build's share of the next frame, split between the builds under way. */
export function frameShare(restMs: number, now = performance.now()) {
  const moving = sliceInput.dragging || now - sliceInput.inputAt < SHARE.idleAfterMs;
  const share = moving ? SHARE.movingMs : Math.min(SHARE.idleMaxMs, Math.max(SHARE.idleMinMs, restMs * SHARE.idleShare));
  return share / Math.max(1, sliceInput.building);
}

export async function runBudgeted<T>(build: Build<T>, o: BudgetOptions): Promise<T> {
  const now = o.now ?? (() => performance.now());
  const nextFrame = o.nextFrame ?? frameOrTimeout;
  const st = o.stats;
  const onOverrun = o.onOverrun;
  sliceInput.building++;
  try {
  let start = now(), deadline = start + o.budgetMs(0);
  for (;;) {
    const t = now();
    const r = build.next();
    const after = now();
    if (o.work) o.work.ms += after - t;
    if (st) {
      const label = (r.done ? 'end' : r.value) || '';
      if (after - t > st.maxStepMs) { st.maxStepMs = after - t; st.maxStepAt = label; }
      if (after - start > st.maxSliceMs) { st.maxSliceMs = after - start; st.maxSliceAt = label; }
      st.totalMs += after - t;
    }
    if (r.done) { if (st) st.frames++;
      sliceInput.workedMs += after - start;
      if (onOverrun && after > deadline) onOverrun('end', after - start);
      return r.value;
    }
    if (after >= deadline || o.breakFrame?.(r.value)) {
      if (st) st.frames++;
      sliceInput.workedMs += after - start;
      if (onOverrun && after > deadline) onOverrun(r.value || 'unlabeled', after - start);
      const worked = sliceInput.workedMs;
      await nextFrame();
      start = now();
      deadline = start + o.budgetMs(Math.max(0, start - after - (sliceInput.workedMs - worked)));
    }
  }
  } finally { sliceInput.building--; }
}

// A visible page can be hidden after we schedule a frame. Keep the timer
// independent of the browser callback and ignore late delivery. Frozen pages
// suspend timers too, so the fallback can only run once the event loop resumes.
const CONTINUATION_MS = 1000;

export function frameOrTimeout(): Promise<boolean> {
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      globalThis.cancelAnimationFrame?.(frame);
      resolve(false);
    }, CONTINUATION_MS);
    const frame = requestAnimationFrame(() => { clearTimeout(timer); resolve(true); });
  });
}

/** Run an idle job once, even if the browser never delivers its idle callback. */
export function deferIdle(job: () => void, timeout: number) {
  if (typeof requestIdleCallback !== 'function') { setTimeout(job, 0); return; }
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    clearTimeout(timer);
    job();
  };
  const timer = setTimeout(() => {
    globalThis.cancelIdleCallback?.(id);
    start();
  }, timeout);
  const id = requestIdleCallback(start, { timeout });
}

/** Resolves on a fresh task: a MessageChannel message (setTimeout clamps nested waits to 4 ms). */
export function nextTask(): Promise<void> {
  if (typeof MessageChannel === 'undefined') return new Promise(r => setTimeout(r, 0));
  return new Promise(resolve => {
    const c = new MessageChannel();
    const done = () => {
      clearTimeout(timer);
      c.port1.close();
      c.port2.close();
      resolve();
    };
    const timer = setTimeout(done, CONTINUATION_MS);
    c.port1.onmessage = done;
    c.port2.postMessage(0);
  });
}

let lastFrameAt = -Infinity;
/**
 * Resolves after the browser has painted a frame (a requestAnimationFrame, then a task, so the paint
 * happens before the caller goes on). A hidden page or a starved frame falls back to a task.
 */
export function nextFrame(): Promise<void> {
  const hidden = typeof document !== 'undefined' && (document as { hidden?: unknown }).hidden === true;
  if (typeof requestAnimationFrame !== 'function' || hidden) return nextTask();
  return frameOrTimeout().then(painted => {
    if (painted) lastFrameAt = performance.now();
    return nextTask();
  });
}

/**
 * Hand the main thread back: a task, or a painted frame once `withoutFrameMs` have passed since the
 * last one. Message tasks alone can run back to back without a paint between them (the A16 showed
 * a 1.15 s frame gap made of two 0.5-0.6 s tasks), so a long build must let a frame through.
 */
export function breathe(withoutFrameMs = 200): Promise<void> {
  return performance.now() - lastFrameAt > withoutFrameMs ? nextFrame() : nextTask();
}

/**
 * Run a build as fast as it goes, but hand the main thread back between steps once `sliceMs` of
 * work has passed: for builds before the first frame, where nothing else needs the frame but a
 * long task still blocks input, the loading plate and the browser's own work. Same result as
 * runSync. On abort the build is closed (its `finally` blocks run) and the abort reason thrown.
 */
export async function runInTasks<T>(build: Build<T>, sliceMs = 40, signal?: AbortSignal): Promise<T> {
  let start = performance.now();
  for (;;) {
    const r = build.next();
    if (r.done) return r.value;
    if (performance.now() - start < sliceMs) continue;
    await breathe();
    if (signal?.aborted) { build.return(undefined as T); signal.throwIfAborted(); }
    start = performance.now();
  }
}

/**
 * How City builds an area on this page: spread over frames, a share of each (frameShare; the
 * sliced-build gate: no long task while an area mounts). Null builds it in one task: under
 * ?slice=0, for comparisons and profiles, and in Node.
 */
export function sliceBudget() {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('slice') === '0' ? null : frameShare;
}
/** Sliced-build stats across every area this page loaded, for the perf harness. */
export const sliceStats = emptySliceStats();
/** All sliced build work on the page between a section build's start and end (ms), keyed by the
 * section's name. It counts overlapping builds too, so it is only comparable between pages that build
 * their sections the same way; kept because releases up to 29 report this and nothing else. */
export const sectionWorkMs: Record<string, number> = {};
/** Each sliced section's own steps (ms): its study, area build and mount, once it has mounted. The same
 * whether or not builds overlap. */
export const sectionOwnWorkMs: Record<string, number> = {};
if (typeof window !== 'undefined') (window as unknown as { __sliceStats?: SliceStats }).__sliceStats = sliceStats;

/** Yield after every unit (tests: proves a build is independent of where it yields). */
export async function runEveryStep<T>(build: Build<T>, between?: () => void): Promise<T> {
  for (;;) {
    const r = build.next();
    if (r.done) return r.value;
    between?.();
    await Promise.resolve();
  }
}
