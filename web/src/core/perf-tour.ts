/**
 * The desktop headroom tour (?perf=run&motion=tour:east&east=1, docs/handoffs/desktop-headroom.md):
 * every east row S1 to S10, R16, row 1, four rows again, two wide views of the strip and the full board.
 * Each stop records what it holds and how it draws once its board is up. Loaded only for that URL.
 *
 * A runner (scripts/headroom-run.mjs) sets `window.__tourRunner`; the tour then pauses after each stop
 * so the runner can collect garbage and read process memory outside the frame samples.
 */
import type * as THREE from 'three';

export interface TourStop {
  name: string;
  x: number; z: number; dist: number; bearing: number; tilt: number;
  /** The board that must be built before the stop is sampled. */
  board?: string;
  /** Press Show full board on arrival. */
  fullBoard?: boolean;
  /** Turn the view this many degrees a second through the sample. */
  orbit?: number;
  /** Count the draws each built row adds to this view. */
  draws?: boolean;
  /** Hide every built east row, R16 and row 1 through the sample: the view as if they drew only a far form. */
  hideBuilt?: boolean;
}

const rowZ = [-6100, -5300, -4500, -3700, -2900, -2215, -1615, -910, -120, 690];
const row = (n: number, prefix = ''): TourStop => ({ name: `${prefix}s${n}`, board: `east-s${n}`, x: 2650, z: rowZ[n - 1], dist: 700, bearing: 90, tilt: 50 });
/** fullBoardFrame with R16 in, at 16:10, fixed so every run draws the same frame whatever is built. */
const full = { x: 400, z: -2700, dist: 22420, bearing: 15, tilt: 35 };

export const eastTourStops: readonly TourStop[] = [
  ...rowZ.map((_, i) => row(i + 1)),
  { name: 'r16', board: 'r16', x: 400, z: -6100, dist: 700, bearing: 0, tilt: 50 },
  { name: 'row1', board: 'summerhill-north', x: 400, z: 1300, dist: 700, bearing: 0, tilt: 50 },
  row(8, 'back-'),
  { ...row(5, 'back-'), draws: true },
  row(3, 'back-'),
  row(1, 'back-'),
  { name: 'along-strip', x: 2650, z: -3300, dist: 3000, bearing: 180, tilt: 62, draws: true },
  { name: 'strip-wide', x: 2200, z: -2700, dist: 4800, bearing: 0, tilt: 45, draws: true },
  { name: 'full-board', ...full, fullBoard: true, draws: true },
  { name: 'full-board-turning', ...full, orbit: 6 },
  { name: 'full-board-hidden', ...full, hideBuilt: true },
  { ...row(5, 'after-') },
];

export interface TourHooks {
  view(x: number, z: number, dist: number, bearing: number, tilt: number): void;
  rotate(degrees: number): void;
  areas(): string[];
  areaGroups(): Map<string, THREE.Object3D>;
  pressFullBoard(): boolean;
  /** Nothing building or compiling, and no load phase for `quietMs`. */
  quiet(quietMs: number): boolean;
  onFrame(fn: ((ts: number, update: number, render: number, triangles: number, calls: number) => void) | null): void;
  geometryMB(): number;
  memory(): { geometryMB: number; textureMB: number } | null;
  heapMB(): number | null;
  unmounts(): string[];
  mounts(): string[];
  longTasks(from: number, to: number): number[];
  canvas: HTMLCanvasElement;
}

interface Frame { ts: number; update: number; render: number; triangles: number; calls: number }

export const percentile = (xs: readonly number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Frame figures for one window; gaps are between consecutive rendered frames. */
export function windowStats(frames: readonly Frame[]) {
  const gaps = frames.slice(1).map((f, i) => f.ts - frames[i].ts);
  const span = frames.length > 1 ? frames[frames.length - 1].ts - frames[0].ts : 0;
  return {
    frames: frames.length,
    fps: span ? r1((gaps.length * 1000) / span) : 0,
    p50: r1(percentile(gaps, .5)), p95: r1(percentile(gaps, .95)), p99: r1(percentile(gaps, .99)),
    maxGapMs: r1(Math.max(0, ...gaps)),
    gapsOver50: gaps.filter(g => g > 50).length, gapsOver100: gaps.filter(g => g > 100).length,
    updateP50: r1(percentile(frames.map(f => f.update), .5)),
    renderP50: r1(percentile(frames.map(f => f.render), .5)), renderP95: r1(percentile(frames.map(f => f.render), .95)),
    calls: percentile(frames.map(f => f.calls), .5), callsMax: Math.max(0, ...frames.map(f => f.calls)),
    triangles: percentile(frames.map(f => f.triangles), .5),
  };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const nextFrame = () => new Promise<number>(r => requestAnimationFrame(r));
const builtOf = (areas: string[]) => ({
  east: areas.filter(id => id.startsWith('east-')).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6))),
  r16: areas.includes('r16'), row1: areas.includes('summerhill-north'),
});

export async function runTour(h: TourHooks, stops = eastTourStops,
  { travelMs = 3000, holdMs = 6000, quietMs = 1500, arriveMs = 45000 } = {}) {
  const w = window as unknown as { __tourRunner?: boolean; __tourPause?: string | null };
  let frames: Frame[] = [];
  h.onFrame((ts, update, render, triangles, calls) => frames.push({ ts, update, render, triangles, calls }));
  let contextLost = 0;
  const lost = () => { contextLost++; };
  h.canvas.addEventListener('webglcontextlost', lost);
  let heapRawPeakMB = 0, geometryPeakMB = 0, moving = false;
  // Raw heap is cheap and read all through; the geometry walk only while rows may be building.
  const timer = setInterval(() => {
    heapRawPeakMB = Math.max(heapRawPeakMB, h.heapMB() ?? 0);
    if (moving) geometryPeakMB = Math.max(geometryPeakMB, h.geometryMB());
  }, 250);
  const results = [];
  let from: TourStop = stops[0];
  for (const stop of stops) {
    const builtOnArrival = stop.board ? h.areas().includes(stop.board) : null;
    const unmountsBefore = h.unmounts().length, mountsBefore = h.mounts().length;
    frames = [];
    moving = true;
    const started = performance.now();
    const turn = ((stop.bearing - from.bearing + 540) % 360) - 180;
    for (let k = 0; k < 1;) {
      const now = await nextFrame();
      k = Math.min(1, Math.max(0, (now - started) / travelMs));
      h.view(from.x + (stop.x - from.x) * k, from.z + (stop.z - from.z) * k, from.dist * Math.pow(stop.dist / from.dist, k),
        from.bearing + turn * k, from.tilt + (stop.tilt - from.tilt) * k);
    }
    from = stop;
    let pressed: boolean | null = null;
    if (stop.fullBoard) {
      pressed = h.pressFullBoard();
      // The button frames the board to what is loaded; put back the fixed frame every run shares.
      await nextFrame();
      h.view(stop.x, stop.z, stop.dist, stop.bearing, stop.tilt);
    }
    // Residency decides a few times a second and a build can be queued behind an eviction: wait for
    // the stop's board and then for quiet.
    await sleep(1000);
    let arrived = false;
    while (performance.now() - started < arriveMs) {
      if ((!stop.board || h.areas().includes(stop.board)) && h.quiet(quietMs)) { arrived = true; break; }
      await sleep(250);
    }
    const arrivalMs = Math.round(performance.now() - started);
    const move = windowStats(frames);
    const longTask = Math.max(0, ...h.longTasks(started, performance.now()));
    geometryPeakMB = Math.max(geometryPeakMB, h.geometryMB());
    moving = false;
    frames = [];
    let last = performance.now();
    let turning = !!stop.orbit;
    const spin = (now: number) => {
      if (!turning) return;
      h.rotate(((now - last) / 1000) * stop.orbit!);
      last = now;
      requestAnimationFrame(spin);
    };
    if (turning) requestAnimationFrame(spin);
    const hidden: [THREE.Object3D, boolean][] = [];
    if (stop.hideBuilt) for (const [id, group] of h.areaGroups()) if (id.startsWith('east-') || id === 'r16' || id === 'summerhill-north') { hidden.push([group, group.visible]); group.visible = false; }
    await sleep(holdMs);
    turning = false;
    const hold = windowStats(frames);
    for (const [group, was] of hidden) group.visible = was;
    let draws: Record<string, number> | null = null;
    if (stop.draws) {
      // Hide one built row at a time and count what the frame no longer draws. The fewest calls of a
      // few frames leaves out shadow redraws.
      const fewest = async () => { await nextFrame(); frames = []; for (let i = 0; i < 6; i++) await nextFrame(); return Math.min(...frames.map(f => f.calls)); };
      draws = { all: await fewest() };
      for (const [id, group] of h.areaGroups()) {
        if (!id.startsWith('east-') && id !== 'r16' && id !== 'summerhill-north') continue;
        const was = group.visible;
        group.visible = false;
        draws[id] = draws.all - await fewest();
        group.visible = was;
      }
    }
    const memory = h.memory();
    const result: Record<string, unknown> = {
      stop: stop.name, board: stop.board ?? null, builtOnArrival, arrived, arrivalMs, pressed,
      move: { ...move, longestTaskMs: Math.round(longTask) }, hold, draws,
      geometryMB: memory?.geometryMB ?? null, textureMB: memory?.textureMB ?? null, heapRawMB: h.heapMB(),
      ...builtOf(h.areas()),
      unmounted: h.unmounts().slice(unmountsBefore), mounted: h.mounts().slice(mountsBefore),
    };
    results.push(result);
    console.info('PERF_STOP', stop.name, JSON.stringify(result));
    if (w.__tourRunner) {
      w.__tourPause = stop.name;
      for (let i = 0; i < 300 && w.__tourPause !== null; i++) await sleep(100);
      w.__tourPause = null;
    }
  }
  clearInterval(timer);
  h.onFrame(null);
  h.canvas.removeEventListener('webglcontextlost', lost);
  return {
    stops: results,
    heapRawPeakMB, geometryPeakMB: r1(geometryPeakMB), contextLost,
    // Every stop with a board reached it: a run that did not says nothing about that cap.
    complete: results.every(r => r.arrived),
  };
}
