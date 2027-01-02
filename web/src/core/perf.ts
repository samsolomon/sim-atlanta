declare const __CITY_STRIP__: boolean;
import { geometryHash } from './geometry-hash';
/**
 * Phone performance instrumentation (A16 workstream). Self-contained: no imports beyond types,
 * so the same file applies onto older commits for bisecting.
 *
 * Always on, and cheap: a ring of frame timestamps (one store per frame) and a list of load phases.
 * Everything else runs on demand: `__perf.report()` in the console, or the URL:
 *   ?perf        an overlay (fps 1 s/10 s, frame p50/p95, CPU update/render split, draw calls,
 *                triangles, programs, memory by category, JS heap, load phases), plus one
 *                `PERF_PHASE` console line per load phase and a crash trail in localStorage.
 *   ?perf=run    the same, then waits for City to settle, samples 10 s and prints one
 *                `PERF_RESULT {json}` line (also on screen and in localStorage `perf-result`).
 * Memory figures are estimates from the scene (width x height x bytes per texel, a third more for
 * mipmaps; attribute array lengths), not driver readings.
 */
import type * as THREE from 'three';
import { sectionOwnWorkMs, sectionWorkMs, sliceInput } from './slice';
import { bakeStats } from '../terrain/ground-bake';
import { downtownBakeStats } from '../city/downtown-bake';
import { surfaceWorkerStats } from '../terrain/surface-stats';
import { geometryBytes as sceneBytes, gpuBytes } from './geometry-bytes';
import { patchStats } from '../terrain/surface-build';

/** `scenery` is a terrain area's mixed scenery group until its builders tag buildings, trees and yards. */
export type PerfCategory = 'terrain' | 'transport' | 'buildings' | 'trees' | 'vehicles' | 'landscape' | 'scenery' | 'placeholder' | 'other';

interface Phase { name: string; ms: number; heapMB: number | null }
interface Bucket { meshes: number; instances: number; triangles: number; geometries: number; geometryBytes: number; textures: number; textureBytes: number; cpuBytes: number }
export interface PerfContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** Known roots and their category. An object takes the category of its nearest tagged or
   * listed ancestor (`userData.perf` on the object wins), else 'other'. */
  roots(): Map<THREE.Object3D, PerfCategory>;
  /** Post-processing owners: composer, passes, targets. Scanned one level deep for render targets. */
  post(): unknown[];
  /** Turn the view by degrees (for ?perf=run&motion=orbit). */
  rotate?(degrees: number): void;
  /** Pan by a screen offset in CSS px (for ?perf=run&motion=pan). */
  pan?(dxPx: number, dyPx: number): void;
  /** Frame a camera target (metres) at a distance, bearing clockwise from north and tilt from
   * vertical, in degrees (for ?perf=run&motion=route:<name>). */
  view?(x: number, z: number, dist: number, bearing: number, tilt: number): void;
  /** Areas mounted so far (mosaic keys), for the report. */
  areas?(): string[];
  /** Each mounted area's root, for ?perf=run&motion=tour:east's draws per row. */
  areaGroups?(): Map<string, THREE.Object3D>;
  /** The east residency rules City is running (&eastcap, &eastfree), echoed in the result. */
  eastRules?(): { cap: number | 'all'; free: boolean } | null;
  /** East rows holding a far form (city/east-far.ts). */
  farRows?(): number;
  quality: string;
}

const params = new URLSearchParams(globalThis.location?.search ?? '');
const mode = params.get('perf');
/** ?perf=silent: ?perf=run's automatic sample with no overlay DOM, repaint or timer on screen, so a
 * device measures City alone (the overlay's repaint under CSS glass cost the A16 frames). */
const silent = mode === 'silent';
/** `?perf` or `?perf=run`; off otherwise. */
export const perfEnabled = mode !== null && mode !== '0' && mode !== 'off';
const TRAIL_KEY = 'perf-trail';

/** `&eastcap=`: a whole number of rows, or `all`; anything else keeps the tier's own cap. */
export function parseEastCap(value: string | null): number | null {
  if (value === 'all') return Infinity;
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** A/B switches for device runs, read only under ?perf so they never reach a normal visit:
 *   &pr=0.75      pixel ratio override
 *   &shadow=off   or a shadow map size (512, 1024, 2048…)
 *   &nopass=ink,grade,tilt,bloom,gtao   disable post passes
 *   &post=off     render straight to the canvas, no composer
 *   &hide=trees,scenery,terrain,transport,buildings,vehicles   hide whole categories (fps upper
 *                 bounds per category). `trees` means every instanced mesh in area scenery.
 *   &fartrees=800 orbit distance (m) beyond which tree limbs drop (0 = never)
 *   &shadowstep=80 grid step (m) the shadow camera moves in (0 = follow the target)
 *   &traffic=allsizes  road cars drawn however small on screen (no 1 px rule)
 *   &traffic=legacy  road traffic's pre-2026-11-24 update path (every car posed and height-sampled
 *                 every frame), for A/B update-ms runs on a device; &traffic=nocull keeps the new
 *                 path but poses off-screen cars too (to compare drawn cars with legacy)
 *   &people=off   no park people, for their A/B
 *   &motion=orbit ?perf=run turns the camera 12°/s through the sample
 *   &motion=fullboard ?perf=run presses Show full board before it settles
 *   &motion=pan   ?perf=run pans back and forth (±150 CSS px, 4 s period), which moves the orbit
 *                 target as a dragging visitor does. In metres that scales with orbit distance, so
 *                 shadow redraws on low depend on the camera (summary.shadowUpdatesInSample). */
export const perfOverrides = (() => {
  if (!perfEnabled) return { pixelRatio: null, shadow: null, nopass: new Set<string>(), postOff: false, hide: new Set<string>(), farTreesM: null, shadowStepM: null, prewarmOff: false, trafficLegacy: false, trafficNoCull: false, trafficAllSizes: false, wheelPlaneOff: false, sampleWeightOff: false, shadowGapOld: false, farShadowM: null, streamHold: false, parksOff: false, eastCap: null, eastFree: false, eastFarAll: false };
  const pr = Number(params.get('pr'));
  const sh = params.get('shadow');
  return {
    pixelRatio: pr > 0 && pr <= 4 ? pr : null,
    shadow: sh === 'off' ? 'off' as const : Number(sh) >= 64 ? Number(sh) : null,
    nopass: new Set((params.get('nopass') ?? '').split(',').filter(Boolean)),
    postOff: params.get('post') === 'off',
    prewarmOff: params.get('prewarm') === '0',
    /** &farshadow=3500: low's shadow casters stop past this orbit distance in metres (0: never). */
    farShadowM: params.has('farshadow') ? (Number(params.get('farshadow')) || Infinity) : null,
    /** &shadowgap=old: low's shadow map redraws on every LOD swap and on fixed 80 m steps (before 2026-11-24). */
    shadowGapOld: params.get('shadowgap') === 'old',
    hide: new Set((params.get('hide') ?? '').split(',').filter(Boolean)),
    farTreesM: params.has('fartrees') ? Number(params.get('fartrees')) || 0 : null,
    shadowStepM: params.has('shadowstep') ? Math.max(0, Number(params.get('shadowstep')) || 0) : null,
    trafficLegacy: params.get('traffic') === 'legacy',
    trafficNoCull: params.get('traffic') === 'nocull',
    /** &traffic=allsizes: draw road cars however small they are on screen (before 2026-12-14). */
    trafficAllSizes: params.get('traffic') === 'allsizes',
    /** &wheelplane=0: no fitted wheel plane on any traffic layer (A/B for its per-car height samples). */
    wheelPlaneOff: params.get('wheelplane') === '0',
    /** &sampleweight=1: northern US 19 courses keep the fleet share of their flow (no 2x weight). */
    sampleWeightOff: params.get('sampleweight') === '1',
    /** &streamhold=1: streaming never unmounts a board (the growth checks' "stay" runs, with streaming otherwise as in the visit). */
    streamHold: params.get('streamhold') === '1',
    /** &eastcap=4 or all: how many east rows stay built, to measure the cap (stream-city.ts highEastRows). */
    eastCap: parseEastCap(params.get('eastcap')),
    /** &eastfree=1: only the cap sends an east row away, and R16 and row 1 stay built (StreamHost.eastFree). */
    eastFree: params.get('eastfree') === '1',
    /** &eastfar=all: ask for every east row's far form, on screen or not: the most they can hold. */
    eastFarAll: params.get('eastfar') === 'all',
    /** &people=off: no park people (the A/B for their cost; downtown's walkers stay). */
    parksOff: params.get('people') === 'off',
  };
})();

const N = 2048; // ~34 s at 60 fps
const stamps = new Float64Array(N);
const updateMs = new Float32Array(N);
/** CPU ms the road-traffic layers spent in update() during each frame (all instances summed). */
const trafficMs = new Float32Array(N);
let trafficNow = 0;
/** Per frame, summed over traffic layers: cars posed, road-surface samples, lanes stepped. */
const trafficCars = new Float32Array(N), trafficSamples = new Float32Array(N), trafficLanes = new Float32Array(N);
let carsNow = 0, samplesNow = 0, lanesNow = 0;
const renderMs = new Float32Array(N);
const tris = new Float32Array(N);
let head = 0;
let count = 0;
let shadowUpdates = 0;
const phases: Phase[] = [];
let ctx: PerfContext | null = null;
let lastResult: unknown = null;
const prewarmSteps: number[] = [];

function heapMB(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1048576) : null;
}
function heap() {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  return m ? { usedMB: Math.round(m.usedJSHeapSize / 1048576), totalMB: Math.round(m.totalJSHeapSize / 1048576), limitMB: Math.round(m.jsHeapSizeLimit / 1048576) } : null;
}

// The previous load's trail: a run that never reached `ready` (or a result) most likely died.
const previousRun = (() => {
  if (!perfEnabled) return null;
  try {
    const t = JSON.parse(localStorage.getItem(TRAIL_KEY) ?? 'null') as { url: string; at: string; phases: Phase[]; done?: boolean } | null;
    if (!t) return null;
    const last = t.phases[t.phases.length - 1];
    const peak = Math.max(0, ...t.phases.map(p => p.heapMB ?? 0));
    return { url: t.url, at: t.at, completed: !!t.done, lastPhase: last?.name ?? null, lastMs: last?.ms ?? null, peakHeapMB: peak || null };
  } catch { return null; }
})();
const startedAt = new Date().toISOString();
function saveTrail() {
  if (!perfEnabled) return;
  // Done once the latest City open has reached ready; later area mounts keep it done.
  let openAt = 0;
  for (let i = phases.length - 1; i >= 0; i--) if (phases[i].name === 'city:open') { openAt = i; break; }
  const done = phases.slice(openAt).some(p => p.name === 'ready');
  try {
    localStorage.setItem(TRAIL_KEY, JSON.stringify({ url: location.href, at: startedAt, phases, done }));
  } catch { /* private mode */ }
}
if (perfEnabled && previousRun && !previousRun.completed) {
  console.warn('PERF_PREVIOUS_RUN_INCOMPLETE', JSON.stringify(previousRun));
}

let firstRender: { ms: number; programsBefore: number; programsAfter: number } | null = null;

/** A load phase, timed from navigation start. */
function phase(name: string) {
  const p = { name, ms: Math.round(performance.now()), heapMB: heapMB() };
  phases.push(p);
  if (perfEnabled) {
    console.info('PERF_PHASE', name, p.ms, p.heapMB);
    saveTrail();
  }
  // Ready: colour is revealed and a frame has drawn (without the white model, revealed comes first).
  // Per City open: only phases since the latest city:open count, so a reopen gets its own ready.
  let openAt = 0;
  for (let i = phases.length - 1; i >= 0; i--) if (phases[i].name === 'city:open') { openAt = i; break; }
  const has = (n: string) => phases.slice(openAt).some(q => q.name === n);
  if ((name === 'city:revealed' || name === 'city:first-frame') && has('city:revealed') && has('city:first-frame') && !has('ready')) phase('ready');
}

/** One rendered frame: rAF timestamp, CPU ms spent updating and in composer.render(), and the
 * triangles it drew (all passes, shadow redraws included). */
function frame(ts: number, update: number, render: number, triangles = 0) {
  stamps[head] = ts;
  if (sampling) sampledFrames++;
  trafficMs[head] = trafficNow;
  trafficNow = 0;
  trafficCars[head] = carsNow; trafficSamples[head] = samplesNow; trafficLanes[head] = lanesNow;
  carsNow = samplesNow = lanesNow = 0;
  updateMs[head] = update;
  renderMs[head] = render;
  tris[head] = triangles;
  head = (head + 1) % N;
  if (count < N) count++;
  tourFrame?.(ts, update, render, triangles, ctx?.renderer.info.render.calls ?? 0);
}
/** The tour's own record of every rendered frame (core/perf-tour.ts). */
let tourFrame: ((ts: number, update: number, render: number, triangles: number, calls: number) => void) | null = null;

/** Indices of frames within the last `windowMs`, newest first. */
function recent(windowMs: number) {
  const out: number[] = [];
  if (!count) return out;
  const newest = stamps[(head - 1 + N) % N];
  for (let k = 1; k <= count; k++) {
    const i = (head - k + N) % N;
    if (newest - stamps[i] > windowMs) break;
    out.push(i);
  }
  return out;
}
const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
};
const r1 = (x: number) => Math.round(x * 10) / 10;
const mean = (idx: number[], xs: Float32Array) => r1(idx.reduce((a, i) => a + xs[i], 0) / Math.max(1, idx.length));

function frames(windowMs: number) {
  const idx = recent(windowMs);
  if (idx.length < 2) return { fps: 0, frames: idx.length, p50: 0, p95: 0, max: 0, updateP50: 0, renderP50: 0, renderP95: 0, trianglesP50: 0, trianglesMax: 0, trafficMean: 0, trafficP50: 0, trafficP95: 0, trafficCars: 0, trafficSamples: 0, trafficLanes: 0 };
  const span = stamps[idx[0]] - stamps[idx[idx.length - 1]];
  const dts: number[] = [];
  for (let k = 0; k < idx.length - 1; k++) dts.push(stamps[idx[k]] - stamps[idx[k + 1]]);
  const up = idx.map(i => updateMs[i]);
  const rn = idx.map(i => renderMs[i]);
  const tr = idx.map(i => tris[i]);
  const tf = idx.map(i => trafficMs[i]);
  return {
    fps: r1(((idx.length - 1) * 1000) / Math.max(1, span)), frames: idx.length,
    p50: r1(pct(dts, 0.5)), p95: r1(pct(dts, 0.95)), max: r1(Math.max(...dts)),
    updateP50: r1(pct(up, 0.5)), renderP50: r1(pct(rn, 0.5)), renderP95: r1(pct(rn, 0.95)),
    trianglesP50: pct(tr, 0.5), trianglesMax: Math.max(...tr),
    trafficMean: Math.round(tf.reduce((a, b) => a + b, 0) / tf.length * 1000) / 1000,
    trafficP50: Math.round(pct(tf, 0.5) * 1000) / 1000, trafficP95: Math.round(pct(tf, 0.95) * 1000) / 1000,
    trafficCars: mean(idx, trafficCars), trafficSamples: mean(idx, trafficSamples), trafficLanes: mean(idx, trafficLanes),
  };
}

// ---- memory inventory --------------------------------------------------------------------
const GL = { UnsignedByte: 1009, Byte: 1010, Short: 1011, UnsignedShort: 1012, Int: 1013, UnsignedInt: 1014, Float: 1015, HalfFloat: 1016,
  Alpha: 1021, RGB: 1022, RGBA: 1023, Depth: 1026, DepthStencil: 1027, Red: 1028, RedInteger: 1029, RG: 1030, RGInteger: 1031, RGBAInteger: 1033,
  Nearest: 1003, Linear: 1006 } as const;
function texelBytes(format: number, type: number) {
  const channels = format === GL.Red || format === GL.RedInteger || format === GL.Alpha || format === GL.Depth ? 1
    : format === GL.RG || format === GL.RGInteger ? 2 : 4; // RGB is padded to 4 on most GPUs
  const size = type === GL.Float || type === GL.Int || type === GL.UnsignedInt ? 4
    : type === GL.HalfFloat || type === GL.Short || type === GL.UnsignedShort ? 2 : 1;
  return format === GL.DepthStencil ? 4 : channels * size;
}
function dims(img: unknown): [number, number] {
  const i = img as { width?: number; height?: number; videoWidth?: number; naturalWidth?: number; naturalHeight?: number } | null;
  if (!i) return [0, 0];
  return [i.naturalWidth || i.videoWidth || i.width || 0, i.naturalHeight || i.height || 0];
}
/** GPU bytes (estimated) and CPU bytes the page still holds for one texture. */
export function textureBytes(t: THREE.Texture) {
  const img = (t as { image?: unknown }).image;
  const faces = Array.isArray(img) ? img.length : 1; // cube maps
  const [w, h] = dims(Array.isArray(img) ? img[0] : img);
  const mips = t.generateMipmaps && t.minFilter !== GL.Nearest && t.minFilter !== GL.Linear ? 4 / 3 : 1;
  const gpu = (t as { isCompressedTexture?: boolean }).isCompressedTexture ? 0 : w * h * faces * texelBytes(t.format as number, t.type as number) * mips;
  const data = (img as { data?: ArrayBufferView } | null)?.data;
  const canvas = typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement
    || typeof OffscreenCanvas !== 'undefined' && img instanceof OffscreenCanvas;
  const cpu = data?.byteLength ?? (canvas ? w * h * 4 : 0);
  return { gpu: Math.round(gpu), cpu };
}
export function targetBytes(rt: THREE.RenderTarget) {
  let b = 0;
  for (const t of rt.textures ?? [rt.texture]) b += rt.width * rt.height * texelBytes(t.format as number, t.type as number) * Math.max(1, rt.depth ?? 1);
  if (rt.depthBuffer || rt.depthTexture) b += rt.width * rt.height * 4;
  return b * Math.max(1, rt.samples || 1);
}
function texturesOf(material: THREE.Material, out: Set<THREE.Texture>) {
  for (const v of Object.values(material)) if (v && (v as THREE.Texture).isTexture) out.add(v as THREE.Texture);
  const uniforms = (material as THREE.ShaderMaterial).uniforms;
  if (uniforms) for (const u of Object.values(uniforms)) {
    const v = u?.value;
    if (v && (v as THREE.Texture).isTexture) out.add(v as THREE.Texture);
    else if (Array.isArray(v)) for (const x of v) if (x?.isTexture) out.add(x);
  }
}
function geometryBytes(g: THREE.BufferGeometry, seen: Set<ArrayBufferLike | ArrayLike<number>>) {
  let cpu = 0, gpu = 0;
  const add = (a: { array: ArrayLike<number> & { byteLength?: number; buffer?: ArrayBufferLike } } | null | undefined) => {
    if (!a) return;
    const arr = (a as unknown as { data?: { array: ArrayLike<number> & { byteLength?: number } } }).data?.array ?? a.array; // interleaved
    if (seen.has(arr)) return;
    seen.add(arr);
    cpu += arr.byteLength ?? 0;
    gpu += gpuBytes(arr);
  };
  for (const a of Object.values(g.attributes)) add(a as never);
  for (const list of Object.values(g.morphAttributes)) for (const a of list) add(a as never);
  add(g.index as never);
  return { cpu, gpu };
}
const blank = (): Bucket => ({ meshes: 0, instances: 0, triangles: 0, geometries: 0, geometryBytes: 0, textures: 0, textureBytes: 0, cpuBytes: 0 });
const MB = (b: number) => r1(b / 1048576);

function inventory() {
  if (!ctx) return null;
  const { scene, renderer } = ctx;
  const roots = ctx.roots();
  const cats: Record<string, Bucket> = {};
  const geoSeen = new Set<string>();
  const arrSeen = new Set<ArrayBufferLike | ArrayLike<number>>();
  const texOwner = new Map<string, { t: THREE.Texture; cat: string }>();
  const catOf = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) {
      const tag = (p.userData?.perf as PerfCategory | undefined) ?? roots.get(p);
      if (tag) return tag;
    }
    return 'other';
  };
  let visibleMeshes = 0;
  scene.traverse(o => {
    const m = o as THREE.Mesh & { isInstancedMesh?: boolean; count?: number; instanceMatrix?: THREE.BufferAttribute; instanceColor?: THREE.BufferAttribute | null; isPoints?: boolean; isLine?: boolean };
    if (!(m.isMesh || m.isPoints || m.isLine) || !m.geometry) return;
    const cat = catOf(o);
    const b = cats[cat] ??= blank();
    b.meshes++;
    let vis = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
    if (vis) visibleMeshes++;
    const g = m.geometry;
    const inst = m.isInstancedMesh ? (m.count ?? 0) : 1;
    b.instances += inst;
    const tris = (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
    if (m.isMesh) b.triangles += Math.round(tris * inst);
    if (!geoSeen.has(g.uuid)) {
      geoSeen.add(g.uuid);
      b.geometries++;
      const bytes = geometryBytes(g, arrSeen);
      b.geometryBytes += bytes.gpu;
      b.cpuBytes += bytes.cpu;
    }
    for (const a of [m.instanceMatrix, m.instanceColor]) {
      if (a && !arrSeen.has(a.array)) { arrSeen.add(a.array); b.geometryBytes += a.array.byteLength; b.cpuBytes += a.array.byteLength; }
    }
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const ts = new Set<THREE.Texture>();
    for (const mat of mats) if (mat) texturesOf(mat, ts);
    for (const t of ts) if (!texOwner.has(t.uuid)) texOwner.set(t.uuid, { t, cat });
  });
  const largest: { name: string; cat: string; w: number; h: number; MB: number }[] = [];
  for (const { t, cat } of texOwner.values()) {
    const b = cats[cat] ??= blank();
    const { gpu, cpu } = textureBytes(t);
    b.textures++;
    b.textureBytes += gpu;
    b.cpuBytes += cpu;
    const [w, h] = dims((t as { image?: unknown }).image);
    largest.push({ name: t.name || `${(t as { isCanvasTexture?: boolean }).isCanvasTexture ? 'canvas' : (t as { isDataTexture?: boolean }).isDataTexture ? 'data' : 'texture'}`, cat, w, h, MB: MB(gpu) });
  }
  largest.sort((a, b) => b.MB - a.MB);
  // Post: shadow maps plus every render target the composer and its passes own.
  const post = blank();
  const targets = new Set<THREE.RenderTarget>();
  scene.traverse(o => {
    const map = (o as THREE.DirectionalLight).shadow?.map;
    if (map) targets.add(map);
  });
  const scan = (x: unknown) => {
    if (!x || typeof x !== 'object') return;
    if ((x as THREE.RenderTarget).isRenderTarget) { targets.add(x as THREE.RenderTarget); return; }
    for (const v of Object.values(x as object)) {
      if (v && (v as THREE.RenderTarget).isRenderTarget) targets.add(v as THREE.RenderTarget);
      else if (Array.isArray(v)) for (const e of v) if (e?.isRenderTarget) targets.add(e);
    }
  };
  for (const x of ctx.post()) scan(x);
  for (const rt of targets) { post.textures++; post.textureBytes += targetBytes(rt); }
  cats.post = post;
  const total = blank();
  for (const b of Object.values(cats)) for (const k of Object.keys(total) as (keyof Bucket)[]) total[k] += b[k];
  const fmt = (b: Bucket) => ({ meshes: b.meshes, instances: b.instances, triangles: b.triangles, geometries: b.geometries,
    geometryMB: MB(b.geometryBytes), textures: b.textures, textureMB: MB(b.textureBytes), cpuMB: MB(b.cpuBytes) });
  return {
    categories: Object.fromEntries(Object.entries(cats).map(([k, b]) => [k, fmt(b)])),
    total: fmt(total),
    visibleMeshes,
    largestTextures: largest.slice(0, 8),
    renderTargets: targets.size,
    gl: { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0 },
  };
}

/** A fingerprint of every mesh's positions and colours in scene order, to prove a load-time
 * optimisation left the built scene unchanged (compare before/after at the same URL). */
function hash() {
  if (!ctx) return null;
  // Per-mesh FNV, summed: independent of the order areas happened to mount in.
  let sum = 0;
  let meshes = 0;
  ctx.scene.traverse(o => {
    if (o.userData.standIn) return; // another mesh's geometry, there for the shadow pass
    const g = (o as THREE.Mesh).geometry;
    if (!(o as THREE.Mesh).isMesh || !g) return;
    meshes++;
    const h = geometryHash(g);
    sum = (sum + (h >>> 0)) >>> 0;
  });
  return { meshes, hash: sum.toString(16) };
}

/** The heaviest meshes by triangles (instances included), with their ancestry, for owners. */
function top(n = 25) {
  if (!ctx) return [];
  const roots = ctx.roots();
  const rows: { tris: number; instances: number; geoMB: number; visible: boolean; cat: string; path: string; material: string }[] = [];
  ctx.scene.traverse(o => {
    const m = o as THREE.Mesh & { isInstancedMesh?: boolean; count?: number };
    if (!m.isMesh || !m.geometry) return;
    const g = m.geometry;
    const inst = m.isInstancedMesh ? (m.count ?? 0) : 1;
    const tris = Math.round(((g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3) * inst);
    const names: string[] = [];
    let cat = 'other';
    let visible = true;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) {
      if (!p.visible) visible = false;
      if (p.name) names.push(p.name);
      const tag = (p.userData?.perf as string | undefined) ?? roots.get(p);
      if (tag && cat === 'other') cat = tag;
    }
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    rows.push({ tris, instances: inst, geoMB: MB(geometryBytes(g, new Set()).gpu),
      visible, cat, path: names.reverse().join(' / ') || '(unnamed)', material: `${mat?.type ?? ''}${mat?.name ? ' ' + mat.name : ''}` });
  });
  return rows.sort((a, b) => b.tris - a.tris).slice(0, n);
}

let gpuOf: { renderer: THREE.WebGLRenderer; gpu: string | null } | null = null;
function rendererInfo() {
  if (!ctx) return null;
  const { renderer } = ctx;
  // gl.getParameter is a synchronous round trip to the GPU process that waits for queued work: called
  // from the overlay every 0.5 s it made every 30th-or-so frame a long one. The renderer string
  // never changes, so read it once per context.
  if (gpuOf?.renderer !== renderer) {
    let gpu: string | null = null;
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    } catch { /* blocked */ }
    gpuOf = { renderer, gpu };
  }
  const gpu = gpuOf.gpu;
  const canvas = renderer.domElement;
  return {
    gpu, pixelRatio: renderer.getPixelRatio(), drawingBuffer: [canvas.width, canvas.height],
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    points: renderer.info.render.points, lines: renderer.info.render.lines,
    programs: renderer.info.programs?.length ?? 0,
    programKinds: (renderer.info.programs ?? []).reduce<Record<string, number>>((o, p) => { const k = (p as { name?: string }).name || '?'; o[k] = (o[k] ?? 0) + 1; return o; }, {}),
    shadowMap: { enabled: renderer.shadowMap.enabled, autoUpdate: renderer.shadowMap.autoUpdate },
  };
}

function device() {
  const n = navigator as Navigator & { deviceMemory?: number };
  return {
    ua: n.userAgent, deviceMemory: n.deviceMemory ?? null, cores: n.hardwareConcurrency ?? null,
    dpr: globalThis.devicePixelRatio, screen: [screen.width, screen.height], viewport: [innerWidth, innerHeight],
    coarse: matchMedia('(pointer: coarse)').matches,
  };
}

function report(withInventory = true) {
  return {
    url: location.href, at: new Date().toISOString(), quality: ctx?.quality ?? null,
    fps1s: frames(1000), fps10s: frames(10000),
    renderer: rendererInfo(), heap: heap(), shadowUpdates,
    areas: ctx?.areas?.() ?? [],
    phases: phases.map(p => ({ ...p })),
    previousRun,
    memory: withInventory ? inventory() : null,
    device: device(),
  };
}

// ---- overlay -----------------------------------------------------------------------------
let overlay: HTMLPreElement | null = null;
let inv: ReturnType<typeof inventory> = null;
let invAt = 0;
/** True while ?perf=run samples frames. */
let sampling = false;
/** Per traffic layer (by group name), summed over the sampled frames: phase ms and counts. */
type LayerSums = { updates: number; ms: number; queueMs: number; heightMs: number; planeMs: number; cars: number; samples: number; lanes: number; planes: number };
const trafficLayers = new Map<string, LayerSums>();
let sampledFrames = 0;
function startOverlay() {
  if (silent) return;
  if (overlay || typeof document === 'undefined') return;
  overlay = document.createElement('pre');
  overlay.id = 'perf-overlay';
  overlay.style.cssText = 'position:fixed;left:4px;top:4px;z-index:99999;margin:0;padding:6px 8px;max-width:calc(100vw - 8px);'
    + 'font:10px/1.3 ui-monospace,Menlo,monospace;color:#e8f0e0;background:rgba(10,14,20,.78);border-radius:6px;'
    + 'pointer-events:auto;white-space:pre-wrap;overflow:auto;max-height:70vh';
  overlay.title = 'Tap to refresh memory';
  overlay.addEventListener('click', () => { invAt = 0; });
  document.body.appendChild(overlay);
  setInterval(paintOverlay, 500);
}
function paintOverlay() {
  if (!overlay) return;
  if (lastResult) return;
  if (!ctx) { overlay.textContent = 'perf: City closed'; return; }
  const now = performance.now();
  // The scene inventory walks everything (a long frame), so never inside a ?perf=run sample.
  if (ctx && !sampling && now - invAt > 15000) { inv = inventory(); invAt = now; }
  const a = frames(1000), b = frames(10000);
  const r = rendererInfo();
  const h = heap();
  const lines = [
    `fps ${a.fps} (10s ${b.fps})  frame p50 ${b.p50} p95 ${b.p95} max ${b.max} ms`,
    `cpu update ${b.updateP50}  render ${b.renderP50}/${b.renderP95} ms  shadow upd ${shadowUpdates}`,
    r ? `calls ${r.calls}  tris ${(r.triangles / 1000).toFixed(0)}k  progs ${r.programs}  pr ${r.pixelRatio}  ${r.drawingBuffer.join('x')}` : 'renderer —',
    `heap ${h ? `${h.usedMB}/${h.limitMB} MB` : 'n/a'}  q ${ctx?.quality ?? '—'}`,
  ];
  if (inv) {
    lines.push(`gl geo ${inv.gl.geometries} tex ${inv.gl.textures}  vis meshes ${inv.visibleMeshes}`);
    for (const [k, c] of Object.entries(inv.categories)) lines.push(`${k.padEnd(9)} tex ${String(c.textureMB).padStart(6)}  geo ${String(c.geometryMB).padStart(6)}  tri ${(c.triangles / 1000).toFixed(0).padStart(5)}k`);
    lines.push(`${'total'.padEnd(9)} tex ${String(inv.total.textureMB).padStart(6)}  geo ${String(inv.total.geometryMB).padStart(6)}  cpu ${inv.total.cpuMB} MB`);
  }
  const last = phases[phases.length - 1];
  if (last) lines.push(`phase ${last.name} @${(last.ms / 1000).toFixed(1)}s` + (phases.find(p => p.name === 'ready') ? `  ready @${(phases.find(p => p.name === 'ready')!.ms / 1000).toFixed(1)}s` : ''));
  if (previousRun && !previousRun.completed) lines.push(`prev run died after ${previousRun.lastPhase} @${((previousRun.lastMs ?? 0) / 1000).toFixed(1)}s heap ${previousRun.peakHeapMB} MB`);
  overlay.textContent = lines.join('\n');
}

// ---- ?perf=run ---------------------------------------------------------------------------
/** Main-thread long tasks (over 50 ms, the browser's PerformanceObserver 'longtask'), recorded under
 * ?perf: a frame that blocks is what a visitor feels as a stall while moving. */
const longTasks: { start: number; ms: number }[] = [];
if (perfEnabled && typeof PerformanceObserver !== 'undefined') {
  try {
    new PerformanceObserver(list => { for (const e of list.getEntries()) longTasks.push({ start: Math.round(e.startTime), ms: Math.round(e.duration) }); })
      .observe({ type: 'longtask', buffered: true });
  } catch { /* longtask unsupported */ }
}
/** Camera routes for ?perf=run&motion=route:<name>, flown out and back over a 20 s sample. `north`
 * runs Five Points to Brookwood at 700 m (areas and rings change under it); `zoomout` eases from a
 * 3 km to a 25 km orbit over Midtown, crossing the 10 km build distance early (far-level builds and swaps). */
export const ROUTES: Record<string, { dist: number; bearing: number; tilt: number; path: [number, number][]; dists?: [number, number]; sampleMs?: number; travelMs?: number;
  /** Travel the path once and hold at its end. */ oneWay?: boolean; /** Press Show full board before settling. */ fullBoard?: boolean }> = {
  north: { dist: 700, bearing: 0, tilt: 50, path: [[400, -650], [400, -5300]] },
  zoomout: { dist: 3000, bearing: 0, tilt: 35, path: [[400, -2300], [400, -2300]], dists: [3000, 25000] },
  // Looks north into R16, which the default view leaves unloaded, so its whole mount lands in the
  // sample; long enough for a sliced mount on a throttled phone profile (100 s: at 6x R16 finished
  // building at about 87.7 s on frozen R96, after the old 40 s sample). The camera still flies out and back
  // in the first 40 s, then holds.
  r16: { dist: 900, bearing: 0, tilt: 50, path: [[400, -5200], [400, -6100]], sampleMs: 100000, travelMs: 40000 },
  // Streaming's growth check (?stream=1): out to R16 and back over 60 s, so R16 mounts, then a 40 s
  // hold back at Five Points, where R16 is past the fog and City is over budget, so it unmounts.
  r16visit: { dist: 900, bearing: 0, tilt: 50, path: [[400, -650], [400, -5600]], sampleMs: 100000, travelMs: 60000 },
  // The same for a south row (?stream=eager): from Midtown down to row 1 and back, then a 40 s hold
  // over 5 km north of it, where it unmounts.
  row1visit: { dist: 900, bearing: 0, tilt: 50, path: [[400, -4500], [400, 1300]], sampleMs: 100000, travelMs: 60000 },
  // The east strip's growth pair (?east=1): from a 6.5 km view looking east over Midtown down to
  // S6 and back, so it mounts, then a 40 s hold with the eye over 5 km from it, where it unmounts.
  // Looking east keeps R16 out of the figure.
  eastvisit: { dist: 900, bearing: 90, tilt: 50, path: [[400, -2100], [2500, -2100]], dists: [6500, 900], sampleMs: 100000, travelMs: 60000 },
  ...(typeof __CITY_STRIP__ !== 'undefined' && __CITY_STRIP__ ? {
    ga400: { dist: 240, bearing: 325, tilt: 55,
      path: [[2730,-7130],[2920,-7460],[2980,-7900],[2890,-8100],[2960,-8900],
        [2985,-9250],[2860,-9700],[2540,-10000],[2197,-10498],[1985,-11150]] as [number,number][],
      sampleMs: 60000, travelMs: 54000, oneWay: true },
  } : {}),
  // The east strip's walk (?east=1), after Show full board: from R16 east into S1, then south through
  // S2 into S3, and a hold there. Only S3 may be resident at the end, and R16 not at all.
  eastwalk: { dist: 700, bearing: 90, tilt: 50, path: [[400, -6100], [2300, -6100], [2300, -4500]], sampleMs: 100000, travelMs: 75000, oneWay: true, fullBoard: true },
  // The row seams (?east=1, docs/plans/row-seams.md): from Midtown east into S4, then south across
  // the S4/S5 edge (z -3300) and on across the S7/S8 edge (z -1300) into S8, and a hold there.
  eastseams: { dist: 700, bearing: 90, tilt: 50, path: [[400, -3700], [2650, -3700], [2650, -910]], sampleMs: 100000, travelMs: 75000, oneWay: true },
  // Streaming's moving check (?stream=1): from the board view north of downtown, dolly in and pan south to
  // the street at row 1, and back, so row 1's mount lands in the sample while the camera moves.
  dollystream: { dist: 12000, bearing: 0, tilt: 50, path: [[400, -2300], [400, 1300]], dists: [12000, 150], sampleMs: 40000 },
};
function routeAt(path: [number, number][], u: number): [number, number] {
  const seg = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let d = u * seg.reduce((a, b) => a + b, 0);
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? Math.min(1, d / seg[i]) : 0;
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f];
    }
    d -= seg[i];
  }
  return path[path.length - 1];
}
/** City registers its shader prewarm's queue here, so a run settles only once it is empty. */
let prewarmPending: (() => number) | null = null;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const settlePollMs = 250;
const settleChecks = 9;

function loadState() {
  if (!ctx || !count) return null;
  return {
    geometries: ctx.renderer.info.memory.geometries,
    areas: [...(ctx.areas?.() ?? [])].sort(),
    frame: stamps[(head - 1 + N) % N],
  };
}

function sameLoad(a: ReturnType<typeof loadState>, b: ReturnType<typeof loadState>) {
  return !!a && !!b && a.geometries === b.geometries
    && a.areas.length === b.areas.length && a.areas.every((id, i) => id === b.areas[i]);
}

// maxWaitMs covers every area of the default view building in slices on a throttled CPU.
async function run({ quietMs = 5000, maxWaitMs = 150000, sampleMs = 10000 } = {}) {
  const t0 = performance.now();
  while (!phases.some(p => p.name === 'ready') && performance.now() - t0 < 180000) await sleep(250);
  const motion = params.get('motion');
  const route = motion?.startsWith('route:') ? ROUTES[motion.slice(6)] : undefined;
  // motion=fullboard is a visit: the default view, then Show full board, and a still sample of it.
  const pressBoard = !!route?.fullBoard || motion === 'fullboard';
  const fullButton = pressBoard ? [...document.querySelectorAll<HTMLButtonElement>('#city-info button')].find(b => b.textContent?.startsWith('Show full board')) : undefined;
  fullButton?.click();
  // Areas mount as the camera approaches, the shader prewarm runs after colour, and house and ground
  // LOD swaps log a phase. Also require nine checks on distinct rendered frames with unchanged
  // GL geometry and area membership: uploads and disposals can happen between logged phases.
  const settleStart = performance.now();
  let stable = 0;
  let previous: ReturnType<typeof loadState> = null;
  while (performance.now() - settleStart < maxWaitMs) {
    const last = phases[phases.length - 1]?.ms ?? 0;
    // The first prewarm has finished and nothing is queued now: a later area mount starts another.
    const prewarmed = perfOverrides.prewarmOff || (phases.some(p => p.name === 'city:prewarmed') && (prewarmPending?.() ?? 0) === 0);
    // A sliced area build logs its phase only when it mounts, so count builds still under way.
    const state = loadState();
    if (!state || !prewarmed || sliceInput.building !== 0 || !phases.some(p => p.name === 'ready')) {
      stable = 0;
      previous = null;
    } else if (state.frame !== previous?.frame) {
      stable = sameLoad(previous, state) ? stable + 1 : 1;
      previous = state;
      if (stable >= settleChecks && performance.now() - last > quietMs) break;
    }
    await sleep(settlePollMs);
  }
  let settleError = performance.now() - settleStart >= maxWaitMs
    ? `load did not settle in ${maxWaitMs / 1000}s (need ${settleChecks} matching rendered checks at ${settlePollMs}ms intervals and ${quietMs / 1000}s without a phase)`
    : null;
  const sampleLoad = loadState();
  // A full-board run is only valid if the button was there and R16 was in before the sample began.
  const fullBoardStart = pressBoard ? !!fullButton && phases.some(p => p.name === 'area:r16') : null;
  const shadowBefore = shadowUpdates;
  const sampleStart = performance.now();
  if (route) sampleMs = route.sampleMs ?? 20000;
  let turning = !settleError && (motion === 'orbit' || motion === 'pan' || !!route);
  if (turning) {
    const t0 = performance.now();
    let last = t0;
    let x = 0;
    const turn = (now: number) => {
      if (!turning) return;
      if (motion === 'orbit') ctx?.rotate?.(((now - last) / 1000) * 12);
      else if (route) {
        // Out and back: u runs 0 -> 1 -> 0 over the sample (or its travel time, then holds at the
        // start); a dolly eases its distance geometrically.
        const k = Math.min(1, (now - t0) / (route.travelMs ?? sampleMs));
        const u = route.oneWay ? k : k < 0.5 ? k * 2 : 2 - k * 2;
        const [x, z] = routeAt(route.path, u);
        const dist = route.dists ? route.dists[0] * Math.pow(route.dists[1] / route.dists[0], u) : route.dist;
        ctx?.view?.(x, z, dist, route.bearing, route.tilt);
      } else {
        const next = 150 * Math.sin(((now - t0) / 4000) * 2 * Math.PI);
        ctx?.pan?.(next - x, 0);
        x = next;
      }
      last = now;
      requestAnimationFrame(turn);
    };
    requestAnimationFrame(turn);
  }
  trafficLayers.clear();
  sampledFrames = 0;
  sampling = !settleError;
  // &peak=1: the most geometry held at any moment of the sample (an old row still held while the new
  // one allocates shows here, not at the end), and a flag perf-run reads to sample the live heap.
  let geometryPeak = 0;
  const peaking = params.get('peak') === '1';
  const peak = () => { const scene = ctx?.scene; if (scene) geometryPeak = Math.max(geometryPeak, sceneBytes(scene, true)); };
  const peakTimer = peaking ? setInterval(peak, 250) : undefined;
  if (peaking) (window as unknown as { __perfSampling?: boolean }).__perfSampling = true;
  let tour: Awaited<ReturnType<typeof import('./perf-tour')['runTour']>> | null = null;
  if (settleError) sampleMs = 0;
  else if (motion === 'tour:east' && ctx) {
    const c = ctx;
    const w = window as unknown as { __perfSampling?: boolean };
    const names = (prefix: string) => phases.filter(p => p.name.startsWith(prefix)).flatMap(p => p.name.slice(prefix.length).split('+'));
    w.__perfSampling = true;
    tour = await (await import('./perf-tour')).runTour({
      view: (...a) => c.view?.(...a),
      rotate: d => c.rotate?.(d),
      areas: () => c.areas?.() ?? [],
      areaGroups: () => c.areaGroups?.() ?? new Map(),
      pressFullBoard: () => {
        const b = [...document.querySelectorAll<HTMLButtonElement>('#city-info button')].find(b => /full board/.test(b.textContent ?? ''));
        b?.click();
        return !!b;
      },
      quiet: ms => sliceInput.building === 0 && (prewarmPending?.() ?? 0) === 0 && performance.now() - (phases[phases.length - 1]?.ms ?? 0) > ms,
      onFrame: fn => { tourFrame = fn; },
      geometryMB: () => sceneBytes(c.scene, true) / 1048576,
      memory: () => inventory()?.total ?? null,
      heapMB,
      unmounts: () => names('unmount:'),
      mounts: () => names('area:'),
      longTasks: (a, b) => longTasks.filter(l => l.start >= a && l.start <= b).map(l => l.ms),
      canvas: c.renderer.domElement,
    });
  } else if (turning || Number(params.get('speed') ?? 1) !== 0) await sleep(sampleMs);
  else {
    // Frozen stills must keep the same load. Routes and running clocks can upload during sampling.
    const until = sampleStart + sampleMs;
    while (performance.now() < until) {
      await sleep(Math.min(settlePollMs, until - performance.now()));
      if (!sameLoad(sampleLoad, loadState())) {
        settleError = 'GL geometry count or area membership changed during the still sample';
        break;
      }
    }
  }
  if (peakTimer !== undefined) clearInterval(peakTimer);
  (window as unknown as { __perfSampling?: boolean }).__perfSampling = false;
  sampling = false;
  turning = false;
  const r16Built = performance.getEntriesByName('r16:built')[0]?.startTime;
  const full = report(true);
  const f = frames(sampleMs);
  const at = (n: string) => phases.find(p => p.name === n)?.ms ?? null;
  // A flat summary first, so a truncated or field-picked copy still carries the essentials.
  const connector = trafficLayers.get('Illustrative Connector traffic');
  const summary = {
    quality: full.quality, fps: f.fps, p50: f.p50, p95: f.p95, max: f.max, updateP50: f.updateP50, renderP50: f.renderP50,
    trafficMean: f.trafficMean, trafficP50: f.trafficP50, trafficP95: f.trafficP95,
    trafficCars: f.trafficCars, trafficSamples: f.trafficSamples, trafficLanes: f.trafficLanes,
    // Per layer, per sampled frame: update ms split into queue/signal stepping, axle heights and
    // wheel planes (the rest is posing), plus counts.
    // The Connector layer flat, for test:perf ceilings: ms per frame and road samples per car.
    connectorMs: connector ? Math.round(connector.ms / Math.max(1, sampledFrames) * 1000) / 1000 : null,
    connectorSamplesPerCar: connector?.cars ? Math.round(connector.samples / connector.cars * 100) / 100 : null,
    trafficLayers: Object.fromEntries([...trafficLayers].map(([name, t]) => [name, Object.fromEntries(
      Object.entries(t).map(([k, v]) => [k, k === 'updates' ? v : Math.round(v / Math.max(1, sampledFrames) * 1000) / 1000])) ])),
    // Median triangles over the sample: a single frame may also draw the shadow map.
    calls: full.renderer?.calls ?? null, triangles: f.trianglesP50 || (full.renderer?.triangles ?? null), trianglesMax: f.trianglesMax,
    lastFrameTriangles: full.renderer?.triangles ?? null, programs: full.renderer?.programs ?? null,
    instances: full.memory?.total.instances ?? null,
    pixelRatio: full.renderer?.pixelRatio ?? null, drawingBuffer: full.renderer?.drawingBuffer ?? null,
    heapMB: full.heap?.usedMB ?? null, textureMB: full.memory?.total.textureMB ?? null, geometryMB: full.memory?.total.geometryMB ?? null,
    cpuMB: full.memory?.total.cpuMB ?? null, shadowUpdatesInSample: shadowUpdates - shadowBefore,
    geometryPeakMB: peaking ? Math.round(geometryPeak / 1048576 * 10) / 10 : null,
    dataMs: at('city:data'), rendererMs: at('city:renderer'), firstFrameMs: at('city:first-frame'), readyMs: at('ready'),
    lastAreaMs: [...phases].reverse().find(p => p.name.startsWith('area:'))?.ms ?? null, areas: full.areas.length,
    fullBoardStart,
    // Which are mounted at the end (the perf gate counts a board streaming took back once).
    areaIds: full.areas,
    eastRules: ctx?.eastRules?.() ?? null,
    farRows: ctx?.farRows?.() ?? null,
    motion: params.get('motion') ?? 'static',
    settled: !settleError,
    settleError,
    sampleLoad,
    finalLoad: loadState(),
    // R16 joined the board while the sample ran, so its mount is in the long tasks below.
    r16BuiltInSample: r16Built !== undefined && r16Built >= sampleStart,
    // Streaming unmounts (city/stream/stream-city.ts), in order: each growth check needs its board's.
    unmounts: phases.filter(p => p.name.startsWith('unmount:')).map(p => p.name.slice(8)),
    // Areas that mounted while the sample ran (the dolly check needs row 1's).
    mounts: phases.filter(p => p.name.startsWith('area:') && p.ms >= sampleStart).flatMap(p => p.name.slice(5).split('+')),
    // Longest main-thread task during the sample, and how many passed 100 ms.
    // The longest task a visitor meets after the page is ready, while the other areas load.
    // Before ready (start-up, increment 1b): the longest main-thread task and every one over 100 ms
    // ([start, ms]), the "no gap over 1 s before ready" gate.
    bootLongestTaskMs: at('ready') === null ? null : Math.max(0, ...longTasks.filter(l => l.start < at('ready')!).map(l => l.ms)),
    bootLongTasks: at('ready') === null ? null : longTasks.filter(l => l.start < at('ready')! && l.ms > 100).map(l => [l.start, l.ms]),
    loadLongestTaskMs: at('ready') === null ? null : Math.max(0, ...longTasks.filter(l => l.start >= at('ready')! && l.start < sampleStart).map(l => l.ms)),
    longestTaskMs: Math.max(0, ...longTasks.filter(l => l.start >= sampleStart).map(l => l.ms)),
    longTasksOver100: longTasks.filter(l => l.start >= sampleStart && l.ms > 100).length,
    longTasks: longTasks.filter(l => l.start >= sampleStart && l.ms > 100).map(l => [l.start, l.ms]),
    // Baked ground (terrain/ground-bake.ts): bakes adopted and fallbacks (with why), for ?perf&bake=1
    // A/B runs (off by default since release 20).
    groundBake: { adopted: bakeStats.adopted, fallbacks: bakeStats.fallbacks, reasons: bakeStats.reasons.slice(0, 8) },
    // Baked downtown streets (city/downtown-bake.ts): adopted, or why not. A phone run without it is a 1b regression.
    downtownBake: { ...downtownBakeStats },
    // The downtown ground's build in its Worker (terrain/surface-prebuild.ts), ms; null when built inline.
    surfaceWorkerMs: surfaceWorkerStats.lastMs,
    // ...and when, on the page's clock: posted, built in the Worker (start, end), received.
    surfaceWorker: { posted: surfaceWorkerStats.postedAt, start: surfaceWorkerStats.startAt, end: surfaceWorkerStats.endAt, received: surfaceWorkerStats.receivedAt },
    // City's first render (the white model on a phone): CPU ms in render, and programs before and after it.
    firstRender,
    // Cut-site ground patches (terrain/ground-patch.ts): blocks taken as built and blocks clipped here.
    groundPatch: { adopted: patchStats.adopted, fallbacks: patchStats.fallbacks },
    // Sliced section builds' main-thread work, ms (core/slice.ts): each build's own, for release
    // comparisons, and the older figure that also counts whatever overlapped it.
    sectionOwnWorkMs: { ...sectionOwnWorkMs },
    sectionWorkMs: { ...sectionWorkMs },
  };
  const r = { summary, ...full, fps10s: f, sampleMs, shadowUpdatesInSample: summary.shadowUpdatesInSample, tour };
  lastResult = r;
  const line = 'PERF_RESULT ' + JSON.stringify(r);
  console.info(line);
  try { localStorage.setItem('perf-result', JSON.stringify(r)); } catch { /* private mode */ }
  saveTrail();
  if (overlay) {
    const m = r.memory;
    overlay.style.background = 'rgba(10,40,20,.88)';
    overlay.textContent = [
      `PERF_RESULT q=${r.quality}  ${r.fps10s.fps} fps (10 s)  p50 ${r.fps10s.p50} p95 ${r.fps10s.p95} ms`,
      `cpu update ${r.fps10s.updateP50} render ${r.fps10s.renderP50} ms  calls ${r.renderer?.calls} tris ${((r.renderer?.triangles ?? 0) / 1000).toFixed(0)}k progs ${r.renderer?.programs}`,
      `heap ${r.heap?.usedMB ?? 'n/a'} MB  tex ${m?.total.textureMB} MB  geo ${m?.total.geometryMB} MB  shadow upd ${r.shadowUpdatesInSample}`,
      `ready ${((phases.find(p => p.name === 'ready')?.ms ?? 0) / 1000).toFixed(1)} s  areas ${r.areas.join(',') || '—'}`,
      ...(tour ? [`tour ${tour.complete ? 'complete' : 'INCOMPLETE'}  heap peak ${tour.heapRawPeakMB} MB (not collected)  geo peak ${tour.geometryPeakMB} MB  context lost ${tour.contextLost}`,
        ...(tour.stops as { stop: string; hold: { fps: number; p95: number; calls: number }; move: { maxGapMs: number }; geometryMB: number; heapRawMB: number; east: string[] }[])
          .map(s => `${s.stop.padEnd(18)} ${s.hold.fps} fps p95 ${s.hold.p95} gap ${s.move.maxGapMs} calls ${s.hold.calls} geo ${s.geometryMB} heap ${s.heapRawMB} rows ${s.east.length}`)] : []),
    ].join('\n');
  }
  document.title = 'PERF_DONE';
  return r;
}

/** Apply &hide (cheap enough to repeat as areas mount; only runs under ?perf with &hide). */
function applyHide() {
  if (!ctx || !perfOverrides.hide.size) return;
  const roots = ctx.roots();
  const hide = perfOverrides.hide;
  ctx.scene.traverse(o => {
    let cat: string | undefined;
    for (let p: THREE.Object3D | null = o; p && !cat; p = p.parent) cat = (p.userData?.perf as string | undefined) ?? roots.get(p);
    const tree = cat === 'scenery' && (o as THREE.InstancedMesh).isInstancedMesh;
    // Off render layer 0 rather than visible=false: owners flip visibility every frame (landmark
    // batches' sync() picks day or night ranges), which undid about 450k triangles of &hide=buildings.
    // Layer 0 is what the main and shadow cameras draw.
    if ((cat && hide.has(cat) && (o as THREE.Mesh).isMesh) || (tree && hide.has('trees'))) o.layers.disable(0);
  });
}

let hiddenAt = -1;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = performance.now(); });
/**
 * Runtime fallback: once the City open that follows this call is ready and its areas have gone
 * quiet, sample `sampleMs` of frames and call `onSlow(fps)` if the rate is under `belowFps`.
 * A sample the page spent hidden is discarded. Returns a cancel function.
 */
function watchSlow(onSlow: (fps: number) => void, { belowFps = 20, sampleMs = 10000, quietMs = 5000 } = {}) {
  let stopped = false;
  const from = phases.length;
  void (async () => {
    while (!stopped && !phases.slice(from).some(p => p.name === 'ready')) await sleep(500);
    while (!stopped && performance.now() - (phases[phases.length - 1]?.ms ?? 0) < quietMs) await sleep(500);
    if (stopped) return;
    const start = performance.now();
    await sleep(sampleMs);
    if (stopped || document.hidden || hiddenAt >= start) return;
    const f = frames(sampleMs);
    if (f.frames > 2 && f.fps < belowFps) onSlow(f.fps);
  })();
  return () => { stopped = true; };
}

/** Wire the renderer and scene (call once City has a renderer). */
function attach(c: PerfContext) {
  ctx = c;
  inv = null;
  invAt = 0;
  if (perfEnabled) startOverlay();
}
/** Release `c`; a context that was already replaced leaves the live one alone. */
function detach(c?: PerfContext) {
  if (c && ctx !== c) return;
  ctx = null;
  inv = null;
}

export const perf = {
  enabled: perfEnabled, phase, frame, attach, detach, report, inventory, run, top, applyHide, watchSlow, hash,
  fps: frames,
  shadowUpdate() { shadowUpdates++; },
  /** City's first render: its CPU ms and the programs compiled before and after it. */
  firstRender(ms: number, programsBefore: number, programsAfter: number) { firstRender = { ms: Math.round(ms), programsBefore, programsAfter }; },
  setPrewarmPending(fn: (() => number) | null) { prewarmPending = fn; },
  /** Objects the shader prewarm still has to draw (colour and shadow depth); 0 when none or no prewarm. */
  get prewarmPending() { return prewarmPending?.() ?? 0; },
  /** Add one road-traffic layer's update() to the current frame: CPU ms, cars posed, road-surface
   * samples and lanes stepped. */
  /** True while ?perf=run samples: traffic layers then time their phases (a few performance.now()
   * calls per car, so only while sampling). */
  get trafficTiming() { return sampling; },
  trafficLayer(name: string, t: Omit<LayerSums, 'updates'>) {
    const sum = trafficLayers.get(name) ?? { updates: 0, ms: 0, queueMs: 0, heightMs: 0, planeMs: 0, cars: 0, samples: 0, lanes: 0, planes: 0 };
    sum.updates++;
    for (const k of Object.keys(t) as (keyof typeof t)[]) sum[k] += t[k];
    trafficLayers.set(name, sum);
  },
  traffic(ms: number, cars = 0, samples = 0, lanes = 0) { trafficNow += ms; carsNow += cars; samplesNow += samples; lanesNow += lanes; },
  /**
   * Record one rendered frame's actual draws: every renderBufferDirect call with its real triangle
   * count (drawRange, material group and instance count, as three.js computes it), its pass (main,
   * shadow depth, or post: a full-screen quad outside the scene) and its owner. Answers "what draws
   * these triangles" where the category sums (all registered geometry) can't.
   */
  captureDraws(o: { shadow?: boolean; limit?: number } = {}): Promise<unknown> {
    if (!ctx) return Promise.resolve(null);
    // { shadow: true } forces a shadow-map redraw in the captured frame, to measure the shadow pass.
    const forceShadow = !!o.shadow;
    const { renderer, scene } = ctx;
    const roots = ctx.roots();
    const original = renderer.renderBufferDirect;
    type Rec = { path: string; cat: string; pass: string; material: string; tri: number; calls: number; counted: number; mats: Set<string>; ids: number[] };
    const recs = new Map<string, Rec>();
    const owner = (o: THREE.Object3D) => {
      let cat = '';
      const names: string[] = [];
      let inScene = false;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) {
        if (!cat) cat = (p.userData?.perf as string | undefined) ?? roots.get(p) ?? '';
        if (p.name && names.length < 4) names.push(p.name);
        if (p === scene) inScene = true;
      }
      // Unnamed owners get their parent's name, or their object id, so they don't merge into one row.
      const label = names.reverse().join(' / ') || (o.parent?.name ? `${o.parent.name} / (unnamed ${o.type})` : `(unnamed ${o.type} #${o.id})`);
      return { cat: cat || (inScene ? 'untagged' : 'post'), path: label, inScene };
    };
    renderer.renderBufferDirect = function (camera, sc, geometry, material, object, group) {
      const g = geometry as THREE.BufferGeometry;
      const count = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
      let start = g.drawRange.start, end = Math.min(count, g.drawRange.start + g.drawRange.count);
      if (group) { start = Math.max(start, group.start); end = Math.min(end, group.start + group.count); }
      const m = object as THREE.InstancedMesh & { isPoints?: boolean; isLine?: boolean };
      const inst = m.isInstancedMesh ? m.count : (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry ? (g as THREE.InstancedBufferGeometry).instanceCount : 1;
      const tri = m.isPoints || m.isLine ? 0 : Math.max(0, Math.floor((end - start) / 3)) * (Number.isFinite(inst) ? inst : 1);
      const o = owner(object);
      const depth = (material as THREE.Material).type === 'MeshDepthMaterial' || (material as THREE.Material).type === 'MeshDistanceMaterial';
      const pass = !o.inScene ? 'post' : depth ? 'shadow' : 'main';
      // Category is part of the key: unnamed meshes in different categories share the path '(unnamed Mesh)'.
      const key = `${pass}|${o.cat}|${o.path}|${(material as THREE.Material).type}`;
      const r = recs.get(key) ?? { path: o.path, cat: o.cat, pass, material: (material as THREE.Material).type, tri: 0, calls: 0, counted: 0, mats: new Set<string>(), ids: [] };
      r.tri += tri; r.calls++;
      r.mats.add((material as THREE.Material).uuid.slice(0, 8));
      if (r.ids.length < 6) r.ids.push(object.id);
      recs.set(key, r);
      // `counted`: calls three.js itself adds to renderer.info (an empty instanced draw returns early).
      const before = renderer.info?.render.calls ?? 0;
      const out = original.call(this, camera, sc, geometry, material, object, group);
      r.counted += (renderer.info?.render.calls ?? 0) - before;
      return out;
    };
    return new Promise(resolve => {
      // Wait for a frame to start, record the whole next one, then put the renderer back. A hidden
      // page runs no frames, so a timeout restores the renderer and resolves empty-handed.
      let done = false;
      const fallback = setTimeout(() => { if (done) return; done = true; renderer.renderBufferDirect = original; resolve(null); }, 1000);
      requestAnimationFrame(() => { recs.clear(); if (forceShadow) renderer.shadowMap.needsUpdate = true; requestAnimationFrame(() => {
        if (done) return;
        done = true;
        clearTimeout(fallback);
        renderer.renderBufferDirect = original;
        const all = [...recs.values()];
        const sum = (rs: Rec[]) => ({ tri: rs.reduce((a, r) => a + r.tri, 0), calls: rs.reduce((a, r) => a + r.calls, 0), counted: rs.reduce((a, r) => a + r.counted, 0) });
        const by = (k: 'pass' | 'cat') => Object.fromEntries([...new Set(all.map(r => r[k]))].map(v => [v, sum(all.filter(r => r[k] === v))]));
        // Meshes City hid because they have no vertices (city/empty-draws.ts): their owners should check why.
        const hiddenEmpty: string[] = [];
        scene.traverse(o => { if (o.userData.emptyHidden) hiddenEmpty.push(owner(o).path); });
        resolve({ total: sum(all), byPass: by('pass'), byCategory: by('cat'), top: all.sort((a, b) => b.tri - a.tri).slice(0, o.limit ?? 80).map(r => ({ ...r, mats: [...r.mats] })), hiddenEmpty });
      }); });
    });
  },
  /** One prewarm step's main-thread ms (a never-drawn object's first draw, usually one compile). */
  prewarmStep(ms: number) { prewarmSteps.push(Math.round(ms * 10) / 10); },
  get prewarmSteps() { return [...prewarmSteps]; },
  /** Frame intervals (ms) for frames that ended between two page times, oldest first: the long frames
   * just after ready, for instance, where a boot-time prewarm would show. */
  frameTimes(fromMs: number, toMs: number) {
    const out: number[] = [];
    for (let k = 1; k < N; k++) {
      const i = (head - k + N) % N, j = (head - k - 1 + N) % N;
      const t = stamps[i], prev = stamps[j];
      if (!t || !prev || t < fromMs) break;
      if (t <= toMs) out.push(Math.round((t - prev) * 10) / 10);
    }
    return out.reverse();
  },
  /** Which objects use which program: the path (up to four named ancestors), material type and name,
   * and whether the object would draw now. For finding the owners of programs that compile late. */
  programOwners() {
    if (!ctx) return [];
    const props = (ctx.renderer as unknown as { properties: { get(m: THREE.Material): { currentProgram?: { id: number } } } }).properties;
    const out: { program: number; path: string; type: string; name: string; visible: boolean; object: string }[] = [];
    const seen = new Set<string>();
    ctx.scene.traverse(o => {
      const mat = (o as THREE.Mesh).material;
      if (!mat) return;
      let visible = true;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) { visible = false; break; }
      const names: string[] = [];
      for (let p: THREE.Object3D | null = o; p && names.length < 4; p = p.parent) if (p.name) names.push(p.name);
      for (const m of Array.isArray(mat) ? mat : [mat]) {
        const id = props.get(m).currentProgram?.id;
        if (id === undefined) continue;
        const path = names.reverse().join(' / ');
        const k = `${id}|${path}|${m.type}|${m.name}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ program: id, path, type: m.type, name: m.name, visible, object: o.type });
      }
    });
    return out;
  },
  /** Compiled programs, with three.js's cache key (the defines that split a material into programs). */
  programs() {
    const list = (ctx?.renderer.info.programs ?? []) as unknown as { id: number; name?: string; cacheKey?: string; usedTimes?: number }[];
    return list.map(p => ({ id: p.id, name: p.name ?? '', key: p.cacheKey ?? '', used: p.usedTimes ?? 0 }));
  },
  get phases() { return phases.map(p => ({ ...p })); },
  get result() { return lastResult; },
  /** Sliced area builds under way: a harness that waits for the whole view waits for zero. */
  get building() { return sliceInput.building; },
  /** Whether the page took the baked downtown streets (city/downtown-bake.ts), and why not. */
  get downtownBake() { return { ...downtownBakeStats }; },
};

Object.assign(globalThis, { __perf: perf });
phase('boot');
if (perfEnabled && (mode === 'run' || silent)) void run();
