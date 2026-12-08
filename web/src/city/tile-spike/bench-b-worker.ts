/**
 * Tile spike 0b (throwaway): route B of the level 0 bench (docs/scaling-plan-v3.md §6 0b item 2).
 * Builds today's east S5 and row 1 from their context.json in a Worker with the page's own
 * builder (addSection), cuts the result into a level 0 pack with the spike's exporter, and hands
 * the draws back for upload. Time-boxed probe: what throws without a document is the result.
 *
 * The section is built against stand-in neighbours: `prepare` takes the built area before the
 * seams connect (the parent isn't here), so seam work a real mount does is not timed.
 */
import * as THREE from 'three';
import { decode, type MergedDraw } from './merge';
import { addSection, bounds } from '../../square-board/sections';
import { exportLeaves } from './export';
import { leafOf } from './pack';


// The shim: builders make canvases through document.createElement('canvas'); a Worker has
// OffscreenCanvas. Anything else a builder asks of the document throws and is reported.
const shimmed: string[] = [];
(self as unknown as { document: unknown }).document = {
  createElement(tag: string) {
    if (tag !== 'canvas') throw new Error('document.createElement(' + tag + ') in a Worker');
    shimmed.push('canvas');
    const c = new OffscreenCanvas(1, 1) as OffscreenCanvas & { style: object; addEventListener(): void };
    c.style = {}; c.addEventListener = () => {};
    return c;
  },
};

const ctx = self as unknown as { onmessage: ((ev: MessageEvent) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
const say = (log: string) => ctx.postMessage({ log });
let wire = 0, fetchMs = 0;
const realFetch = self.fetch.bind(self);
let tag = '';
self.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const t0 = performance.now();
  let url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (tag) url += (url.includes('?') ? '&' : '?') + tag;
  const r = await realFetch(url, init);
  const b = await r.clone().arrayBuffer();
  wire += Number(r.headers.get('content-length') ?? b.byteLength);
  fetchMs += performance.now() - t0;
  return r;
}) as typeof fetch;

(globalThis as { __spikeHouses?: string }).__spikeHouses = 'near';
ctx.onmessage = async (ev: MessageEvent<{ ids: string[]; tier: 'low' | 'high'; tag: string; save?: boolean }>) => {
  tag = ev.data.tag;
  for (const id of ev.data.ids) {
    wire = 0; fetchMs = 0;
    const t0 = performance.now();
    try {
      let area: { group: THREE.Object3D } | undefined;
      // Stand-ins: the parent "is mounted" for the check but returns nothing, and downtown gives a floor.
      const mounted = new (class extends Map<string, unknown> { has() { return true; } get(k: string) { return k === 'downtown' ? { bottomY: -40 } : undefined; } })();
      const ac = new AbortController();
      let tBuilt = 0;
      try {
        await addSection(id as never, mounted as never, ev.data.tier, ac.signal, { eastRows: true, southRows: true, prepare: (_b, a) => { area = a as never; tBuilt = performance.now(); return undefined; } });
      } catch (e) { if (!area) throw e; say(`${id}: built; connect threw as expected without the parent (${String(e).slice(0, 120)})`); }
      if (!tBuilt) tBuilt = performance.now();
      // Near houses: City builds them when the camera comes within 1 km; level 0 holds them (the
      // export ran with houses=near). Build every tile's near version now, then let the LODs choose.
      const cam = new THREE.PerspectiveCamera();
      let nearTiles = 0;
      area!.group.traverse(o => { const t = o as unknown as { ensureNear?: () => void }; if (typeof t.ensureNear === 'function') { t.ensureNear(); nearTiles++; } });
      area!.group.traverse(o => { if ((o as THREE.LOD).isLOD) (o as THREE.LOD).update(cam); });
      area!.group.traverse(o => { if ((o as THREE.LOD).isLOD) (o as THREE.LOD).update(cam); });
      say(`${id}: near house tiles ${nearTiles}, ${Math.round(performance.now() - tBuilt)} ms`);
      tBuilt = performance.now();
      const b = bounds[id as keyof typeof bounds];
      const [i0, j0] = leafOf(b.minX, b.minZ), [i1, j1] = leafOf(b.maxX - 0.01, b.maxZ - 0.01);
      const leaves = new Set<string>(); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) leaves.add(`${i},${j}`);
      const packs: Uint8Array[] = [];
      await exportLeaves({ roots: [{ object: area!.group, area: id, cat: () => 'area' }], leaves, tier: ev.data.tier, level: 0, form: 'l0', groundMaps: new Set(), mapPx: ev.data.tier === 'low' ? 512 : 1024,
        write: async (path, bytes) => { if (!path.endsWith('.pack')) return; const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(await bytes.arrayBuffer()); packs.push(u);
          if (ev.data.save) await realFetch('/__spike/write?path=' + encodeURIComponent(`routeB/${ev.data.tier}/${path}`), { method: 'POST', body: u.slice() }); } });
      const tCut = performance.now();
      const draws: MergedDraw[] = [];
      let y: [number, number] = [Infinity, -Infinity];
      const perLeaf: string[] = [];
      for (const p of packs) { const d = decode(p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) as ArrayBuffer); perLeaf.push(`${d.header.id}:${d.draws.reduce((s, x) => s + (x.spec.tris ?? 0) * (x.spec.inst?.count ?? 1), 0)}`); y = [Math.min(y[0], d.header.y[0]), Math.max(y[1], d.header.y[1])];
        for (const x of d.draws) draws.push({ spec: x.spec, attrs: x.attrs, index: x.index, inst: x.inst, quarters: [] }); }
      let bytes = 0; const transfer = new Set<ArrayBuffer>();
      for (const d of draws) { for (const a of Object.values(d.attrs)) { bytes += a.byteLength; transfer.add(a.buffer as ArrayBuffer); } if (d.index) { bytes += d.index.byteLength; transfer.add(d.index.buffer as ArrayBuffer); } if (d.inst) transfer.add(d.inst.matrix.buffer as ArrayBuffer); }
      say(`${id}: shimmed canvases ${shimmed.length}; fetch ${Math.round(fetchMs)} ms (overlapping), build ${Math.round(tBuilt - t0)} ms, cut ${Math.round(tCut - tBuilt)} ms, ${leaves.size} leaves, ${packs.length} packs, ${draws.length} draws, ${(bytes / 1048576).toFixed(1)} MB; tris per leaf ${perLeaf.join(' ')}`);
      ctx.postMessage({ board: id, draws, y, fetchMs, buildMs: tBuilt - t0, cutMs: tCut - tBuilt, wire, bytes }, [...transfer]);
    } catch (e) {
      ctx.postMessage({ board: id, error: String((e as Error).stack ?? e).slice(0, 1200), fetchMs, buildMs: performance.now() - t0, wire, bytes: 0, y: [0, 0] });
    }
  }
};
