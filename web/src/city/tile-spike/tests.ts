/**
 * Tile spike (throwaway): the in-page rows of §6's go/stop table, run with ?tiles=1&spiketest=1.
 * Results go to __tileSpikeTests and to a panel on screen (for the A16, which is Safari).
 *  - gm: City's ground painter on the page and in a Worker for one 800 m leaf; time and pixel match.
 *  - release: every tile attribute's array is null after upload, and the frame still draws.
 *  - lose: WEBGL_lose_context, restore, and the tiles come back.
 */
import * as THREE from 'three';
import type { TileSpike } from './runtime';
import { groundMap } from '../../terrain/ground-map';
import { leafOrigin, LEAF } from './pack';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
type Res = Record<string, unknown>;

export async function runSpikeTests(spike: TileSpike, renderer: THREE.WebGLRenderer) {
  const out: Res = { ua: navigator.userAgent.slice(0, 120), done: false };
  (globalThis as Record<string, unknown>).__tileSpikeTests = out;
  const panel = document.createElement('pre');
  Object.assign(panel.style, { position: 'fixed', left: '4px', top: '4px', zIndex: '99999', maxWidth: '96vw', whiteSpace: 'pre-wrap', font: '10px/1.25 ui-monospace,monospace', background: 'rgba(255,255,255,.88)', color: '#111', padding: '4px', pointerEvents: 'none' });
  document.body.appendChild(panel);
  const show = () => { panel.textContent = 'tile spike tests\n' + JSON.stringify(out, null, 1); };
  show();
  const stats = () => (globalThis as unknown as { __tileSpikeStats?: () => Res }).__tileSpikeStats?.();
  const pending = () => (globalThis as unknown as { __tileSpikePending?: () => number }).__tileSpikePending?.() ?? 1;
  // Wait for the spike to start and settle.
  const t0 = performance.now();
  while (performance.now() - t0 < 300000 && !(stats()?.firstColourMs && pending() === 0)) await wait(500);
  await wait(2000);

  // 1. Release after upload.
  try {
    let attrs = 0, released = 0;
    const held: Record<string, number> = {};
    (spike as unknown as { group: THREE.Group }).group.traverse(o => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      if (!g || !(o as THREE.Mesh).isMesh) return;
      const list: THREE.BufferAttribute[] = [...Object.values(g.attributes) as THREE.BufferAttribute[]];
      if (g.index) list.push(g.index);
      const im = o as THREE.InstancedMesh;
      if (im.isInstancedMesh) list.push(im.instanceMatrix);
      let tile = o.parent; while (tile && !tile.name.startsWith('tile ')) tile = tile.parent;
      const lvl = (tile?.name ?? '?') + (tile?.visible ? ' shown' : ' hidden');
      for (const a of list) { attrs++; if (a.array === null) released++; else held[lvl] = (held[lvl] ?? 0) + (a.array as ArrayLike<number> & { byteLength: number }).byteLength / 1048576; }
    });
    const tris = renderer.info.render.triangles;
    const heldMB = Object.values(held).reduce((a, b) => a + b, 0);
    out.release = { attrs, released, heldMB: Math.round(heldMB * 10) / 10, heldBy: Object.fromEntries(Object.entries(held).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [k, Math.round(v * 10) / 10])), trianglesLastFrame: tris, ok: attrs > 0 && released === attrs && tris > 0 };
  } catch (e) { out.release = { error: String(e) }; }
  show();

  // 2. Ground map in a Worker vs on the page, for the downtown leaf (38,39).
  try {
    const caps = ((globalThis as { __spikeGroundCapture?: { data: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number } }; quality: string }[] }).__spikeGroundCapture ?? []);
    const [x0, z0] = leafOrigin(38, 39);
    const cap = caps.find(c => c.data.bounds.minX <= x0 && c.data.bounds.maxX >= x0 + LEAF && c.data.bounds.minZ <= z0 && c.data.bounds.maxZ >= z0 + LEAF);
    if (!cap) throw new Error(`no capture holds leaf 38,39 (${caps.length} captures)`);
    const data = { ...cap.data, bounds: { minX: x0, maxX: x0 + LEAF, minZ: z0, maxZ: z0 + LEAF } };
    const p0 = performance.now();
    const pageTex = groundMap(data as never, cap.quality as never);
    const pageMs = Math.round(performance.now() - p0);
    const pc = pageTex.image as HTMLCanvasElement;
    const c0 = performance.now();
    const clone = structuredClone(data);
    const cloneMs = Math.round(performance.now() - c0);
    const w = new Worker(new URL('./gm-worker.ts', import.meta.url), { type: 'module' });
    const r = await new Promise<Res & { bmp?: ImageBitmap }>((res, rej) => {
      const to = setTimeout(() => rej(new Error('worker timeout')), 120000);
      w.onmessage = ev => { clearTimeout(to); res(ev.data); };
      w.onerror = ev => { clearTimeout(to); rej(new Error('worker error ' + (ev.message ?? ''))); };
      w.postMessage({ data: clone, quality: cap.quality });
    });
    w.terminate();
    if (!r.ok) throw new Error(String(r.error));
    const wc = document.createElement('canvas'); wc.width = pc.width; wc.height = pc.height;
    const wx = wc.getContext('2d')!; wx.drawImage(r.bmp!, 0, 0);
    const a = pc.getContext('2d')!.getImageData(0, 0, pc.width, pc.height).data, b = wx.getImageData(0, 0, wc.width, wc.height).data;
    let off = 0, sum = 0, max = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      sum += d; if (d > max) max = d; if (d > 8) off++;
    }
    const n = a.length / 4;
    out.groundMapWorker = { quality: cap.quality, px: `${pc.width}x${pc.height}`, pageMs, cloneMs, workerImportMs: r.importMs, workerPaintMs: r.paintMs, sameSize: r.w === pc.width && r.h === pc.height,
      meanDiff: Math.round(sum / n * 100) / 100, maxDiff: max, pixelsOver8: off, pctOver8: Math.round(off / n * 10000) / 100, ok: r.w === pc.width && off / n < 0.001 };
    pageTex.dispose();
  } catch (e) { out.groundMapWorker = { error: String((e as Error)?.message ?? e).slice(0, 300) }; }
  show();

  // 3. Lost context: lose, restore, and wait for the tiles to come back.
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_lose_context');
    if (!ext) throw new Error('no WEBGL_lose_context');
    const before = (stats()?.loadedTiles as number) ?? 0;
    ext.loseContext();
    await wait(1000);
    const l0 = performance.now();
    ext.restoreContext();
    while (performance.now() - l0 < 60000 && !((stats()?.contextRestored as number) > 0 && pending() === 0 && (stats()?.loadedTiles as number) > 0)) await wait(250);
    await wait(1500);
    const s = stats()!;
    out.lostContext = { loadedBefore: before, loadedAfter: s.loadedTiles, lost: s.contextLost, restored: s.contextRestored, recoverMs: Math.round(performance.now() - l0), trianglesLastFrame: renderer.info.render.triangles,
      ok: (s.contextRestored as number) > 0 && (s.loadedTiles as number) > 0 && renderer.info.render.triangles > 0 };
  } catch (e) { out.lostContext = { error: String((e as Error)?.message ?? e).slice(0, 300) }; }
  out.done = true;
  show();
}
