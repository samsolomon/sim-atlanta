/**
 * Tile spike 0b (throwaway): the level 0 route bench (docs/scaling-plan-v3.md §6 0b item 2).
 * /spike-bench.html?route=A&workers=1&split=whole&tier=low&runs=6
 *
 * Route A: the five sample tiles' baked level 0 packs (one pre-merged pack each, or four quarter
 * packs), fetched and unpacked in one or two Workers (the spike's tile Worker), nearest first, then
 * uploaded to the GPU here. Route B: the east S5 and row 1 builders run in a Worker from today's
 * context.json (bench-b-worker.ts).
 *
 * "Loaded" means the tile's geometry and maps are on the GPU and drawn once (into a 1×1 target).
 * Every fetch is cache-busted, each run starts fresh Workers, and the page reports per-tile queue,
 * fetch, unpack and upload times, first tile, all five, and bytes on the wire.
 */
import * as THREE from 'three';
import type { TileReply, TileRequest } from './worker';

const q = new URLSearchParams(location.search);
let route = (q.get('route') ?? 'A').toUpperCase();
let workers = Math.max(1, Number(q.get('workers') ?? 1));
let split = q.get('split') ?? 'whole';
// ?suite: every config in turn (route A whole and quarter, one Worker and two; route B), one URL.
const SUITE: [string, number, string][] = [['A', 1, 'whole'], ['A', 2, 'whole'], ['A', 1, 'quarter'], ['A', 2, 'quarter'], ['B', 1, 'whole']];
const tier = q.get('tier') ?? 'low';
const runs = Number(q.get('runs') ?? 6);
const out = document.getElementById('out')!;
const log = (s: string) => { out.textContent += '\n' + s; };

// Nearest first from the phone's Five Points opening target (x 565, z −3965).
const EYE = [565, -3965];
const ROOT_X = -30600, ROOT_Z = -32100, LEAF = 800;
interface Entry { leaf: string; whole: { url: string; gz: number }; quarters: { url: string; gz: number }[] }

const canvas = document.createElement('canvas'); canvas.width = canvas.height = 8; document.body.append(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
const target = new THREE.WebGLRenderTarget(1, 1);
const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1e6);
const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });

function upload(r: TileReply): { ms: number; meshes: THREE.Object3D[]; tex: THREE.Texture[] } {
  const t0 = performance.now();
  const scene = new THREE.Scene();
  const meshes: THREE.Object3D[] = [], tex: THREE.Texture[] = [];
  for (const d of r.draws ?? []) {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(d.attrs)) {
      const s = d.spec.attrs[k];
      g.setAttribute(k, k === 'aSurface' && a instanceof Uint16Array ? new THREE.Float16BufferAttribute(a, s.size) : new THREE.BufferAttribute(a, s.size, s.norm));
    }
    if (d.index) g.setIndex(new THREE.BufferAttribute(d.index, 1));
    let m: THREE.Mesh;
    if (d.inst) {
      const im = new THREE.InstancedMesh(g, mat, d.spec.inst!.count);
      im.instanceMatrix = new THREE.InstancedBufferAttribute(d.inst.matrix, 16);
      if (d.inst.color) im.instanceColor = new THREE.InstancedBufferAttribute(d.inst.color, 3);
      m = im;
    } else m = new THREE.Mesh(g, mat);
    m.matrixAutoUpdate = false; m.matrix.fromArray(d.spec.matrix); m.frustumCulled = false;
    scene.add(m); meshes.push(m);
  }
  for (const b of [r.map, r.lm]) if (b) { const t = new THREE.Texture(b as unknown as HTMLImageElement); t.needsUpdate = true; renderer.initTexture(t); tex.push(t); }
  renderer.setRenderTarget(target);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  // Wait for the GPU: a 1-pixel read blocks until the draws have run.
  const px = new Uint8Array(4); renderer.readRenderTargetPixels(target, 0, 0, 1, 1, px);
  return { ms: performance.now() - t0, meshes, tex };
}
function dispose(o: { meshes: THREE.Object3D[]; tex: THREE.Texture[] }) {
  for (const m of o.meshes) (m as THREE.Mesh).geometry.dispose();
  for (const t of o.tex) { t.dispose(); (t.image as ImageBitmap)?.close?.(); }
}

interface TileRow { name: string; leaf: string; part: number; postMs: number; replyMs: number; fetchMs: number; buildMs: number; uploadMs: number; doneMs: number; wire: number; bytes: number; error?: string }

async function runA(entries: [string, Entry][], run: number) {
  const ws = Array.from({ length: workers }, () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }));
  const tag = `b=${run}-${Date.now()}`;
  const jobs: { name: string; leaf: string; part: number; req: TileRequest }[] = [];
  let id = 1;
  for (const [name, e] of entries) {
    const files = split === 'quarter' ? e.quarters.map(x => x.url) : [e.whole.url];
    files.forEach((url, part) => jobs.push({ name, leaf: e.leaf, part, req: { id: id++, key: `${name}:${part}`, side: LEAF, parts: [{ url: `${url}?${tag}`, dx: 0, dz: 0, quarter: 0, dropStreet: true }], mapPx: tier === 'low' ? 512 : 1024, lmPx: tier === 'low' ? 128 : 256, merge: false } }));
  }
  const rows: TileRow[] = [];
  const live: { meshes: THREE.Object3D[]; tex: THREE.Texture[] }[] = [];
  const t0 = performance.now();
  await new Promise<void>(done => {
    let left = jobs.length;
    const byId = new Map(jobs.map(j => [j.req.id, j]));
    const posted = new Map<number, number>();
    ws.forEach(w => { w.onmessage = (ev: MessageEvent<TileReply>) => {
      const r = ev.data, j = byId.get(r.id)!, replyMs = performance.now() - t0;
      if (r.error) rows.push({ name: j.name, leaf: j.leaf, part: j.part, postMs: posted.get(r.id)!, replyMs, fetchMs: 0, buildMs: 0, uploadMs: 0, doneMs: replyMs, wire: 0, bytes: 0, error: r.error });
      else { const u = upload(r); live.push(u); rows.push({ name: j.name, leaf: j.leaf, part: j.part, postMs: Math.round(posted.get(r.id)!), replyMs: Math.round(replyMs), fetchMs: Math.round(r.fetchMs), buildMs: Math.round(r.buildMs), uploadMs: Math.round(u.ms), doneMs: Math.round(performance.now() - t0), wire: r.wire, bytes: r.bytes }); }
      if (!--left) done();
    }; });
    // Round robin, in nearest-first order: each Worker unpacks its queue in turn.
    jobs.forEach((j, n) => { posted.set(j.req.id, performance.now() - t0); ws[n % workers].postMessage(j.req); });
  });
  ws.forEach(w => w.terminate());
  for (const l of live) dispose(l);
  return rows;
}

async function suite() {
  const sums: unknown[] = [];
  for (const [r, w, sp] of q.has('suite') ? SUITE : [[route, workers, split] as [string, number, string]]) {
    route = r; workers = w; split = sp;
    sums.push(await main());
  }
  log('\nSUITE ' + JSON.stringify(sums));
  (window as unknown as { __suite: unknown }).__suite = sums;
  document.title = 'BENCH DONE';
}
async function main() {
  const meta = await (await fetch(`/spike/tiles/bench.json?${Date.now()}`)).json() as Record<string, Entry>;
  const entries = Object.entries(meta).filter(([k]) => k.startsWith(tier + ':')).map(([k, e]) => [k.split(':')[1], e] as [string, Entry])
    .sort((a, b) => dist(a[1].leaf) - dist(b[1].leaf));
  log(`route ${route} · workers ${workers} · ${split} · ${tier} · ${runs} runs · order ${entries.map(e => e[0]).join(' ')} · ${navigator.userAgent}`);
  // Compile the one program before timing.
  upload({ id: 0, key: 'warm', draws: [], y: [0, 0], fetchMs: 0, buildMs: 0, bytes: 0, wire: 0 });
  { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(), mat)); renderer.setRenderTarget(target); renderer.render(s, cam); renderer.setRenderTarget(null); }
  const all: { run: number; rows: TileRow[]; first: number; allMs: number; wire: number }[] = [];
  for (let run = 1; run <= runs; run++) {
    let rows: TileRow[];
    if (route === 'B') rows = await runB(run);
    else rows = await runA(entries, run);
    const ok = rows.filter(r => !r.error);
    // A tile is loaded when all its parts are: the first tile is the earliest such time.
    const tiles = new Map<string, number>(); const parts = new Map<string, number>();
    for (const r of ok) { tiles.set(r.name, Math.max(tiles.get(r.name) ?? 0, r.doneMs)); parts.set(r.name, (parts.get(r.name) ?? 0) + 1); }
    const need = route === 'B' ? 1 : split === 'quarter' ? 4 : 1;
    const whole = [...tiles].filter(([n]) => parts.get(n) === need).map(([, t]) => t);
    const firstPart = Math.min(...ok.map(r => r.doneMs));
    const rec = { run, rows, first: Math.min(...whole), firstPart, allMs: Math.max(...whole), complete: whole.length, wire: ok.reduce((s, r) => s + r.wire, 0) };
    all.push(rec);
    log(`run ${run}: first tile ${rec.first} ms (first part ${firstPart}) · all ${rec.complete} tiles ${rec.allMs} ms · wire ${(rec.wire / 1048576).toFixed(2)} MB${rows.some(r => r.error) ? ' · ERRORS ' + rows.filter(r => r.error).map(r => r.error).join('; ') : ''}`);
    for (const r of rows) log(`  ${r.name}${need > 1 ? ' q' + r.part : ''}: post ${r.postMs} reply ${r.replyMs} (fetch ${r.fetchMs} unpack ${r.buildMs}) upload ${r.uploadMs} done ${r.doneMs} · ${(r.wire / 1048576).toFixed(2)} MB wire ${(r.bytes / 1048576).toFixed(1)} MB unpacked${r.error ? ' ' + r.error : ''}`);
    await new Promise(r => setTimeout(r, 1500));
  }
  const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const summary = { route, workers, split, tier, runs, ua: navigator.userAgent, firstMs: all.map(a => a.first), allMs: all.map(a => a.allMs), medFirst: med(all.map(a => a.first)), medAll: med(all.map(a => a.allMs)), maxFirst: Math.max(...all.map(a => a.first)), maxAll: Math.max(...all.map(a => a.allMs)), wireMB: +(all[0].wire / 1048576).toFixed(2) };
  log('\nSUMMARY ' + JSON.stringify(summary));
  return summary;
}
const dist = (leaf: string) => { const [i, j] = leaf.split(',').map(Number); return Math.hypot(ROOT_X + (i + 0.5) * LEAF - EYE[0], ROOT_Z + (j + 0.5) * LEAF - EYE[1]); };

/** Route B: build east S5 and row 1 in a Worker from today's data; see bench-b-worker.ts. */
async function runB(run: number): Promise<TileRow[]> {
  const w = new Worker(new URL('./bench-b-worker.ts', import.meta.url), { type: 'module' });
  const t0 = performance.now();
  const rows: TileRow[] = [];
  const ids = (q.get('rows') ?? 'east-s5,summerhill-north').split(',');
  await new Promise<void>(done => {
    let left = ids.length;
    w.onmessage = (ev: MessageEvent<TileReply & { board: string; log?: string }>) => {
      const r = ev.data;
      if (r.log) { log('  [B] ' + r.log); return; }
      const replyMs = performance.now() - t0;
      if (r.error || !r.draws) rows.push({ name: r.board, leaf: r.board, part: 0, postMs: 0, replyMs: Math.round(replyMs), fetchMs: Math.round(r.fetchMs), buildMs: Math.round(r.buildMs), uploadMs: 0, doneMs: Math.round(replyMs), wire: r.wire, bytes: 0, error: r.error ?? 'no draws' });
      else { const u = upload(r); rows.push({ name: r.board, leaf: r.board, part: 0, postMs: 0, replyMs: Math.round(replyMs), fetchMs: Math.round(r.fetchMs), buildMs: Math.round(r.buildMs), uploadMs: Math.round(u.ms), doneMs: Math.round(performance.now() - t0), wire: r.wire, bytes: r.bytes }); dispose(u); }
      if (!--left) done();
    };
    w.postMessage({ ids, tier, tag: `b=${run}-${Date.now()}`, save: q.has('save') && run === 1 });
  });
  w.terminate();
  return rows;
}

suite().catch(e => { log('FAILED ' + (e as Error).stack); document.title = 'BENCH FAILED'; });
