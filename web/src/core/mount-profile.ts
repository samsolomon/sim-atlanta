/**
 * Mount profiling (branch mount-profile only, never merged): ?perf=run&mp=1.
 *
 * Times synchronous main-thread work by phase, with nested time taken out of its parent, and sums it
 * per animation frame, so a frame gap can be split into what ran inside it. GL calls are wrapped on
 * the context prototype. Off (one boolean test per call) without the flag.
 */
const params = new URLSearchParams(globalThis.location?.search ?? '');
export const mpOn = typeof window !== 'undefined' && params.get('mp') === '1' && params.has('perf');

type Sums = Map<string, number>;
const stack: number[] = [];
let frame: Sums = new Map();
let frameStart = 0;
/** [start, duration, {key: ms}] */
const frames: [number, number, Record<string, number>][] = [];
/** key -> [ms, calls, longest] over the whole page */
const totals = new Map<string, [number, number, number]>();
const longTasks: [number, number][] = [];
/** second -> {phase: ms} (gpu keys kept whole). */
const seconds: Record<string, number>[] = [];
const marks: [number, string, number?][] = [];
const bytes: Record<string, number> = {};

function add(key: string, self: number, whole: number) {
  frame.set(key, (frame.get(key) ?? 0) + self);
  const phase = key.startsWith('gpu|') ? key : key.slice(0, key.indexOf('|'));
  const second = seconds[performance.now() / 1000 | 0] ??= {};
  second[phase] = (second[phase] ?? 0) + self;
  let t = totals.get(key);
  if (!t) totals.set(key, t = [0, 0, 0]);
  t[0] += self; t[1]++; if (whole > t[2]) t[2] = whole;
}

/** Time a synchronous section. `key` is "phase|label"; as a function it is named from the result. */
export function timed<T>(key: string | ((result: T) => string), fn: () => T): T {
  if (!mpOn) return fn();
  stack.push(0);
  const t0 = performance.now();
  let result: T | undefined, ok = false;
  try { result = fn(); ok = true; return result; }
  finally {
    const dur = performance.now() - t0;
    const child = stack.pop()!;
    if (stack.length) stack[stack.length - 1] += dur;
    const k = typeof key === 'function' ? (ok ? key(result as T) : 'error|error') : key;
    add(k, dur - child, dur);
    if (dur >= 20) { try { performance.measure('mp:' + k, { start: t0, duration: dur }); } catch { /* old browser */ } }
  }
}

/** Time every step of a sliced build under `phase|name:label`. */
export function timedSteps<T, R>(build: Generator<T, R, void>, phase: string, name: string): Generator<T, R, void> {
  if (!mpOn) return build;
  const next = build.next.bind(build);
  build.next = (...args: [] | [void]) => timed<IteratorResult<T, R>>(
    r => `${phase}|${name}:${r.done ? 'end' : String(r.value ?? '')}`, () => next(...args));
  return build;
}

/** A point on the page clock, with an optional duration (fetch wall time, say). */
export function mark(name: string, ms?: number) {
  if (mpOn) marks.push([Math.round(performance.now()), name, ms === undefined ? undefined : Math.round(ms)]);
}

const GL: Record<string, string[]> = {
  'gpu|compile': ['compileShader', 'linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter',
    'getUniformLocation', 'getActiveUniform', 'getActiveAttrib', 'getAttribLocation', 'shaderSource', 'attachShader', 'createProgram', 'createShader'],
  'gpu|buffer-upload': ['bufferData', 'bufferSubData'],
  'gpu|texture-upload': ['texImage2D', 'texImage3D', 'texSubImage2D', 'texSubImage3D', 'texStorage2D', 'texStorage3D', 'generateMipmap'],
  'gpu|draw': ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'multiDrawElementsWEBGL', 'clear', 'blitFramebuffer'],
  'gpu|other': ['useProgram', 'flush', 'finish', 'readPixels', 'getError', 'getParameter', 'checkFramebufferStatus', 'fenceSync', 'clientWaitSync'],
};

function wrapGl() {
  const proto = (globalThis as { WebGL2RenderingContext?: { prototype: unknown } }).WebGL2RenderingContext?.prototype as Record<string, (...a: unknown[]) => unknown> | undefined;
  if (!proto) return;
  for (const [key, names] of Object.entries(GL)) for (const name of names) {
    const original = proto[name];
    if (typeof original !== 'function') continue;
    const upload = name === 'bufferData' || name === 'bufferSubData';
    proto[name] = function (this: unknown, ...args: unknown[]) {
      if (upload) {
        const data = args[name === 'bufferData' ? 1 : 2] as { byteLength?: number } | number;
        const n = typeof data === 'number' ? 0 : data?.byteLength ?? 0;
        frame.set('bytes|buffer-kB', (frame.get('bytes|buffer-kB') ?? 0) + n / 1024);
        bytes[name] = (bytes[name] ?? 0) + n;
      }
      const t0 = performance.now();
      try { return original.apply(this, args); }
      finally {
        const dur = performance.now() - t0;
        if (stack.length) stack[stack.length - 1] += dur;
        add(key, dur, dur);
      }
    };
  }
}

const round = (v: number) => Math.round(v * 10) / 10;

function close(now: number) {
  if (frame.size) {
    const out: Record<string, number> = {};
    for (const [k, v] of frame) if (v >= .5) out[k] = round(v);
    const dur = now - frameStart;
    // Keep long frames, and frames with real work besides drawing.
    let work = 0;
    for (const k in out) if (!k.startsWith('bytes|') && k !== 'gpu|draw' && !k.startsWith('frame|')) work += out[k];
    if (dur >= 80 || work >= 12) frames.push([Math.round(frameStart), Math.round(dur), out]);
    frame = new Map();
  }
  frameStart = now;
}

if (mpOn) {
  wrapGl();
  const tick = (now: number) => { close(now); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  try {
    new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.duration >= 50) longTasks.push([Math.round(e.startTime), Math.round(e.duration)]); })
      .observe({ type: 'longtask', buffered: true });
  } catch { /* unsupported */ }
}

/** The record that rides in the perf result. Bounded: the collector refuses bodies over 1 MB. */
export function mpDump() {
  if (!mpOn) return undefined;
  close(performance.now());
  const kept = [...frames].sort((a, b) => b[1] - a[1]).slice(0, 700).sort((a, b) => a[0] - b[0]);
  return {
    frames: kept, framesSeen: frames.length,
    totals: Object.fromEntries([...totals].filter(([, t]) => t[0] >= 2).map(([k, [ms, n, max]]) => [k, [round(ms), n, round(max)]])),
    marks, longTasks, bytes,
    seconds: Array.from(seconds, s => s ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, round(v)])) : null),
  };
}
