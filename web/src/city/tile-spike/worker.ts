/**
 * Tile spike (throwaway): the tile Worker. Fetches a tile's parts, merges them by material when a
 * tile is made of several leaves' forms, paints the tile's ground and light maps, and hands typed
 * arrays and bitmaps back as transferables. The page only uploads.
 */
import { decode, mergeParts, type MergedDraw, type Part } from './merge';
import { LEAF } from './pack';

export interface TileRequest {
  id: number;
  key: string;
  side: number;
  parts: { url: string; dx: number; dz: number; quarter: number; dropStreet?: boolean; onlyStreet?: boolean }[];
  mapPx: number;
  lmPx: number;
  merge: boolean;
}
export interface TileReply {
  id: number; key: string;
  draws?: MergedDraw[];
  map?: ImageBitmap; lm?: ImageBitmap;
  y: [number, number];
  fetchMs: number; buildMs: number; bytes: number; wire: number;
  error?: string;
}

const ctx = self as unknown as { onmessage: ((ev: MessageEvent<TileRequest>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
ctx.onmessage = async (ev: MessageEvent<TileRequest>) => {
  const r = ev.data;
  const t0 = performance.now();
  try {
    const bufs = new Map<string, Promise<ArrayBuffer>>();
    let wire = 0;
    const get = (url: string) => {
      let p = bufs.get(url);
      if (!p) bufs.set(url, p = fetch(url).then(async res => {
        if (!res.ok) throw new Error(`${res.status} ${url}`);
        // Packs ship gzipped (.pkz, so no server sets Content-Encoding): inflate with the browser's
        // own stream, unless something already did (gzip magic 1f 8b).
        const b = await res.arrayBuffer(); wire += b.byteLength;
        const u = new Uint8Array(b, 0, 2);
        if (u[0] === 0x1f && u[1] === 0x8b) return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
        return b;
      }));
      return p;
    };
    // Each part gets its own decode of its own buffer copy: a sample placed at many leaves is a
    // separate copy each time (docs/scaling-plan-v3.md §6, step 3).
    const raw = await Promise.all(r.parts.map(p => get(p.url)));
    const t1 = performance.now();
    const decoded = raw.map((b, n) => decode(n === raw.indexOf(b) ? b : b.slice(0)));
    let draws: MergedDraw[];
    const transfer: Transferable[] = [];
    let y: [number, number] = [Infinity, -Infinity];
    for (const d of decoded) { y = [Math.min(y[0], d.header.y[0]), Math.max(y[1], d.header.y[1])]; }
    if (!r.merge && decoded.length === 1) {
      const p = r.parts[0];
      draws = decoded[0].draws.filter(d => p.onlyStreet ? !!d.spec.street : !(p.dropStreet && d.spec.street)).map(d => {
        const m = d.spec.matrix.slice(); m[12] += p.dx; m[14] += p.dz;
        // Copies: views into one fetched buffer become their own arrays, so each can be released.
        const attrs: MergedDraw['attrs'] = {};
        for (const [k, a] of Object.entries(d.attrs)) attrs[k] = a.slice();
        return { spec: { ...d.spec, matrix: m }, attrs, index: d.index?.slice(), inst: d.inst && { matrix: d.inst.matrix.slice(), color: d.inst.color?.slice() }, quarters: d.spec.quarters ?? [] };
      });
    } else {
      const parts: Part[] = decoded.map((pack, n) => ({ pack, dx: r.parts[n].dx, dz: r.parts[n].dz, quarter: r.parts[n].quarter, dropStreet: r.parts[n].dropStreet }));
      draws = mergeParts(parts, true, r.id + 1, r.side);
    }
    // Zero normals (some of today's draws carry them) light as NaN, which the bloom spreads white.
    for (const d of draws) {
      const n = d.attrs.normal; if (!n || d.spec.attrs.normal?.size !== 3) continue;
      const up = n instanceof Float32Array ? 1 : n instanceof Int8Array ? 127 : n instanceof Int16Array ? 32767 : 1;
      for (let i = 0; i + 2 < n.length; i += 3) if (n[i] === 0 && n[i + 1] === 0 && n[i + 2] === 0) n[i + 1] = up;
    }
    let bytes = 0;
    for (const d of draws) {
      for (const a of Object.values(d.attrs)) { transfer.push(a.buffer); bytes += a.byteLength; }
      if (d.index) { transfer.push(d.index.buffer); bytes += d.index.byteLength; }
      if (d.inst) { transfer.push(d.inst.matrix.buffer); bytes += d.inst.matrix.byteLength; if (d.inst.color) { transfer.push(d.inst.color.buffer); bytes += d.inst.color.byteLength; } }
    }
    // Maps: one image per leaf part, drawn into the tile's map at its place.
    const paint = async (which: 'map' | 'lm', px: number) => {
      // Every image placed in the tile: a part's own map at the part's place, or (0b) the maps a pack
      // carries with their own places, for a pre-merged tile's leaves or a spliced leaf's halves (clipped).
      type Place = { key: string; bytes: Uint8Array; mime: string; dx: number; dz: number; clip?: [number, number, number, number] };
      const imgs: Place[] = [];
      decoded.forEach((d, n) => {
        const p = r.parts[n];
        const own = d.maps?.filter(m => m.kind === which);
        if (own?.length) own.forEach((m, k) => imgs.push({ key: `${p.url}#${which}${k}`, bytes: m.bytes, mime: m.mime, dx: p.dx + m.dx, dz: p.dz + m.dz, clip: m.clip }));
        else if (d[which]) imgs.push({ key: p.url, bytes: d[which]!, mime: d.header[which]!.mime, dx: p.dx, dz: p.dz });
      });
      if (!imgs.length) return undefined;
      if (imgs.length === 1 && r.parts.length === 1 && !imgs[0].clip && !imgs[0].dx && !imgs[0].dz && r.side === LEAF) {
        return createImageBitmap(new Blob([imgs[0].bytes as BlobPart], { type: imgs[0].mime }), { imageOrientation: 'flipY' });
      }
      const cv = new OffscreenCanvas(px, px);
      const g = cv.getContext('2d')!;
      const k = px / r.side;
      // One decode per distinct image (a sample repeats across the tile).
      const cache = new Map<string, Promise<ImageBitmap>>();
      const bitmap = (x: Place) => { let b = cache.get(x.key); if (!b) cache.set(x.key, b = createImageBitmap(new Blob([x.bytes as BlobPart], { type: x.mime }))); return b; };
      for (const x of imgs) {
        const bmp = await bitmap(x);
        if (x.clip) { g.save(); g.beginPath(); g.rect((x.dx + x.clip[0]) * k, (x.dz + x.clip[1]) * k, (x.clip[2] - x.clip[0]) * k, (x.clip[3] - x.clip[1]) * k); g.clip(); }
        g.drawImage(bmp, x.dx * k, x.dz * k, LEAF * k, LEAF * k);
        if (x.clip) g.restore();
      }
      for (const b of cache.values()) (await b).close();
      return createImageBitmap(cv, { imageOrientation: 'flipY' });
    };
    const map = await paint('map', r.mapPx);
    const lm = await paint('lm', r.lmPx);
    if (map) transfer.push(map);
    if (lm) transfer.push(lm);
    const reply: TileReply = { id: r.id, key: r.key, draws, map, lm, y, fetchMs: t1 - t0, buildMs: performance.now() - t1, bytes, wire };
    ctx.postMessage(reply, [...new Set(transfer)]);
  } catch (e) {
    ctx.postMessage({ id: r.id, key: r.key, y: [0, 0], fetchMs: 0, buildMs: 0, bytes: 0, wire: 0, error: String(e) } satisfies TileReply);
  }
};
