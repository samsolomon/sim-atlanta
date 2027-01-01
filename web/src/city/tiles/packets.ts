import { together, type Progress, type Tier } from './selection';

export interface Ref { hash: string; bytes: number }
export interface Packet extends Ref { base64?: Ref; ext?: 'bin' | 'png' }
export interface Pin { schema: 2; look: Ref; strip: Ref }
export interface Binary extends Packet { raw: number; ext: 'bin' }
export type Backing = 'board' | 'east' | 'south';
export interface Look {
  release: string;
  rows: Record<string, { key: string; compact: Binary; decoded: number; triangles: number }[]>;
  upper: Record<string, Binary>;
  parents: Record<string, { transient: number; decoded: number; triangles: number }>;
  coverage: { separateBytes?: number; separateDraws?: number; triangles?: number; styles: Record<Backing, Ref>; backing: Record<Backing, Ref> };
}

export const types = { Uint16Array, Int16Array, Uint8Array, Int8Array, Uint32Array };
export interface MeshPacket extends Packet {
  layout: Record<string, [keyof typeof types, number, number]>;
}
export type Box = [number, number, number, number];
export type Row = {
  // Low's square with High's road in it, and its image (without I-85's old paint). Only for High's third and fourth place.
  outer?: { mesh: MeshPacket; paint: Packet };
  key: string; crowns: number; patches?: [number,number,number][]; y?: number; coverage: Box; bounds: Box;
  /** The shared index of this row's own far ground, where open track needs more detail. */
  far?: string;
  /** Ground on top of the retaining walls, near only. It wears this row's own ground paint. */
  bank?: MeshPacket;
  cornerTrees?: [number, number, number][];
  terrain: MeshPacket; coarse: MeshPacket; fallback: MeshPacket; skyline?: MeshPacket;
  paint: Record<number, Packet>;
} & Record<Tier, { mesh: MeshPacket; width: number; decoded: number; triangles: number }>;
export interface Strip {
  nsFreight?: 'lenox-v1';
  corners?: Packet;
  road?: import('./strip-road').RoadPacket;
  schema: 2; prior: string; rows: Row[]; mask: Box;
  shared: Record<string, MeshPacket>;
  overview: Packet & { crownOffset: number; offsets: Record<string, number> };
}

const digest = /^[0-9a-f]{64}$/;
function check(ref: Ref) {
  if (typeof ref?.hash !== 'string' || !digest.test(ref.hash) ||
      !Number.isSafeInteger(ref.bytes) || ref.bytes < 1 || ref.bytes > 25 * 2 ** 20)
    throw Error('Invalid strip reference');
}
export async function fingerprint(bytes: ArrayBuffer): Promise<Ref> {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return { bytes: bytes.byteLength, hash: Array.from(sum, x => x.toString(16).padStart(2, '0')).join('') };
}
export async function verify(ref: Ref, bytes: ArrayBuffer) {
  check(ref);
  if (ref.bytes !== bytes.byteLength) throw Error('Wrong strip length');
  if ((await fingerprint(bytes)).hash !== ref.hash) throw Error('Wrong strip digest');
  return bytes;
}

// Read at most the declared decoded HTTP length, even for chunked responses.
export async function bounded(stream: ReadableStream<Uint8Array>, size: number, signal: AbortSignal, progress?: Progress) {
  const reader = stream.getReader();
  const bytes = new Uint8Array(size);
  let draining: Promise<void> | undefined;
  const cancel = () => { draining ??= reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, { once: true });
  let n = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      if (n + value.length > size) { await reader.cancel(); throw Error('Oversized strip body'); }
      bytes.set(value, n);
      n += value.length;
      if (value.length) progress?.();
    }
    signal.throwIfAborted();
    if (n !== size) throw Error('Short strip body');
    return bytes.buffer;
  } finally {
    signal.removeEventListener('abort', cancel);
    await draining;
    reader.releaseLock();
  }
}

export const json = (bytes: ArrayBuffer) => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));

export class ExpiredRelease extends Error {}

// A missing immutable object expires this scene. Never repin an old tab.
export class Reader {
  private expired = false;
  constructor(private readonly get: typeof fetch = fetch) {}
  active(signal: AbortSignal) {
    signal.throwIfAborted();
    if (this.expired) throw new ExpiredRelease('Expired strip release');
  }
  async packet(ref: Packet, signal: AbortSignal, progress?: Progress) {
    this.active(signal);
    const body = ref.base64 ?? ref;
    check(ref);
    check(body);
    const ext = ref.ext ?? 'json';
    if (!['json', 'bin', 'png'].includes(ext) || (ref.base64 && ext !== 'json') || 'wire' in ref)
      throw Error('Invalid strip format');
    let bytes: ArrayBuffer;
    progress?.('begin');
    try {
      const get = this.get;
      const res = await get('/strip/v1/' + body.hash + '.' + ext, { redirect: 'error', signal });
      if (res.status === 404 || res.status === 410) this.expired = true;
      if (!res.ok || !res.body || signal.aborted) {
        await res.body?.cancel();
        this.active(signal);
        throw Error('Strip HTTP ' + res.status);
      }
      bytes = await bounded(res.body, body.bytes, signal, progress);
    } finally { progress?.('end'); }
    const data = await verify(body, bytes);
    this.active(signal);
    if (!ref.base64) return data;
    const encoded = json(data);
    if (typeof encoded !== 'string') throw Error('Invalid strip base64');
    const raw = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    return verify(ref, raw.buffer);
  }

  async open(pin: Pin, signal: AbortSignal, progress?: Progress) {
    if (pin.schema !== 2 || 'base64' in pin.look || 'base64' in pin.strip || 'ext' in pin.look || 'ext' in pin.strip) throw Error('Unsupported strip contract');
    const [a, b] = await together([pin.look, pin.strip].map(ref => this.packet(ref, signal, progress)));
    this.active(signal);
    const look: Look = json(a), strip: Strip = json(b);
    if (strip.schema !== 2 || !digest.test(strip.prior) || strip.prior !== look.release ||
        strip.rows.length !== 36 || JSON.stringify(strip.mask) !== '[-1000,-11300,3500,-6500]')
      throw Error('Mismatched strip indices');
    if (!look.upper?.['6/0/0'] || !look.upper['5/1/1'] || !Object.keys(look.rows).length)
      throw Error('Missing strip level');
    for (const [id, cells] of Object.entries(look.rows)) {
      if (!Object.hasOwn(look.parents, id) || !Array.isArray(cells) || !cells.length ||
          new Set(cells.map(c => c.key)).size !== cells.length) throw Error('Invalid strip row');
    }
    const cells = new Map(strip.rows.map(row => [row.key, row]));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
      const row = cells.get([0, 37+i, 26+j].join('/'));
      const x = -1000 + 800*i, z = -11300 + 800*j;
      const box = [x, z, Math.min(x+800, 3500), z+800];
      if (!row || JSON.stringify(row.coverage) !== JSON.stringify(box) || row.low.width !== 800 ||
          row.high.width !== 1152 || box.some((v,k) => !Number.isFinite(row.bounds[k]) ||
            (k < 2 ? row.bounds[k] > v : row.bounds[k] < v))) throw Error('Invalid strip cell');
    }
    const offset = strip.overview?.crownOffset;
    if (!Number.isSafeInteger(offset) || offset < 0 ||
        strip.rows.some(r => !Number.isInteger(r.crowns) || r.crowns < 0 || r.crowns > 2048 ||
          r.paint?.[192]?.bytes > 512 * 1024) ||
        offset + strip.rows.reduce((n,r) => n + 6*r.crowns, 0) !== strip.overview.bytes)
      throw Error('Invalid overview crowns');
    for (const group of ['board','east','south'] as const) {
      check(look.coverage.backing[group]);
      check(look.coverage.styles[group]);
    }
    return { look, strip };
  }
}
