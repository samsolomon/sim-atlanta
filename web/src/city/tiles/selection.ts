import { trace } from './trace';

export type Tier = 'low' | 'high';
export type Cost = { bytes: number; triangles: number; draws: number };
export const limits: Record<Tier, Cost> = {
  low: { bytes: 98 * 2 ** 20, triangles: 1_500_000, draws: 220 },
  high: { bytes: 208 * 2 ** 20, triangles: 5_500_000, draws: 220 },
};
const fields = ['bytes', 'triangles', 'draws'] as const;
export const cost = (bytes: number, triangles = 0, draws = 0): Cost => ({ bytes, triangles, draws });
export function sum(items: Cost[]) {
  const total = cost(0);
  for (const item of items) for (const k of fields) {
    if (!Number.isSafeInteger(item[k]) || item[k] < 0) throw Error('Invalid strip cost');
    total[k] += item[k];
  }
  return total;
}

export interface Stage<T> {
  value: T;
  measured?: Cost;
  // One synchronous scene swap, after the last liveness check.
  attach(): void;
  dispose(): void;
}

export type Progress = (event?: 'begin' | 'end') => void;

interface Job { peak: Cost; controller: AbortController }
interface Held { resident: Cost; dispose(): void }

// A deadline rejects the caller immediately. Only the actual completion of
// every reader, decoder and upload is allowed to give back the reservation.
export class Selection {
  private readonly jobs = new Map<string, Job>();
  private readonly held = new Map<string, Held>();
  private external = new Map<string,Cost>();
  private closed = false;
  private streetMax = 0;
  constructor(readonly tier: Tier, private readonly timeoutMs = 8000) {}

  // Low cars submit fresh instance counts each frame. Admit other work
  // against the fixed part of the ticket (all bytes and draws). Optional
  // tree upgrades still compete against the cars already on screen.
  private fixed(total: Cost, street = this.reservedTriangles('street')) {
    if (this.tier === 'low') total.triangles -= street;
    return total;
  }

  private streetRoom() {
    return Math.max(0, limits.low.triangles - 5_000 - this.fixed(this.total()).triangles);
  }

  lowStreetTriangles() {
    return this.streetRoom();
  }

  lowStreetCarTriangles(busTriangles: number) {
    return Math.min(this.reservedTriangles('street'), Math.max(0, this.lowStreetTriangles() - busTriangles));
  }

  private balanceStreet() {
    const ticket = this.external.get('street');
    if (!ticket || this.tier !== 'low') return;
    const room = this.streetRoom();
    ticket.triangles = Math.max(0, Math.min(this.streetMax, 400 * Math.floor(room / 400)));
  }

  fits(add: Cost, yieldCars = false) {
    const total = sum([this.total(),add]);
    if (yieldCars) this.fixed(total);
    return fields.every(k=>total[k]<=limits[this.tier][k]);
  }

  reservedTriangles(id: string) { return this.external.get(id)?.triangles ?? 0; }
  charged(id: string) { return this.external.has(id); }

  total() {
    return sum([...this.external.values(), ...Array.from(this.jobs.values(), j => j.peak), ...Array.from(this.held.values(), h => h.resident)]);
  }

  // Retry only when reclaiming already-published detail is enough.
  // A live or draining reader still owns its peak until it finishes.
  fitsAfterRelease(id: string, peak: Cost, replace?: { id: string; cost: Cost }) {
    const total = sum([this.total(), peak]);
    const held = this.held.get(id)?.resident ?? cost(0);
    // Reclaim can synchronously shrink an external reservation too.
    // Never credit pending jobs or mutate the ledger in a retry probe.
    const prior = replace && this.external.get(replace.id);
    return fields.every(k => total[k] - held[k] +
      (prior && replace ? replace.cost[k] - prior[k] : 0) <= limits[this.tier][k]);
  }

  // City owns the section build and its cancellation. Keep it charged until
  // its own drain, even when the camera has already changed direction.
  charge(id: string, value: Cost) {
    if (this.closed || this.jobs.has(id) || this.held.has(id)) throw Error('Unavailable selection');
    const total = sum([value, ...Array.from(this.external, ([key,v]) => key === id ? cost(0) : v),
      ...Array.from(this.held.values(), h => h.resident),
      ...Array.from(this.jobs.values(), job => job.peak)]);
    this.fixed(total, id === 'street' ? value.triangles : this.reservedTriangles('street'));
    const over = fields.find(k => total[k] > limits[this.tier][k]);
    if (over) { trace?.('refusal', id, over); return false; }
    this.external.set(id,{ ...value });
    if (id === 'street') this.streetMax = value.triangles;
    this.balanceStreet();
    trace?.('reserved', id, total.bytes);
    return true;
  }

  // A published ticket can give memory back. It never grows this way.
  lower(id: string, bytes: number) {
    const held = this.held.get(id);
    if (!held || !Number.isSafeInteger(bytes) || bytes < 0 || bytes > held.resident.bytes) throw Error('Invalid strip release');
    held.resident.bytes -= bytes;
    trace?.('lowered', id, this.total().bytes);
  }

  cancel(id: string) { this.jobs.get(id)?.controller.abort(); }
  release(id: string) {
    this.cancel(id);
    if (this.external.delete(id)) trace?.('release',id);
    const entry = this.held.get(id);
    this.held.delete(id);
    if (entry) { entry.dispose(); trace?.('release', id); }
    this.balanceStreet();
  }
  dispose() {
    this.closed = true;
    this.external.clear();
    for (const job of this.jobs.values()) job.controller.abort();
    for (const id of [...this.held.keys()].reverse()) this.release(id);
  }

  async replace<T>(id: string, peak: Cost, resident: Cost,
      prepare: (signal: AbortSignal, progress: Progress) => Promise<Stage<T>>, owner?: AbortSignal): Promise<T> {
    owner?.throwIfAborted();
    if (this.closed || this.jobs.has(id) || this.external.has(id)) throw Error('Strip unavailable or draining');
    const total = this.fixed(sum([this.total(), peak]));
    sum([resident]);
    const over = fields.find(k => total[k] > limits[this.tier][k] || resident[k] > peak[k]);
    if (over) {
      trace?.('refusal', id, over);
      throw Error('Strip budget exceeded: ' + over);
    }
    const controller = new AbortController();
    const { signal } = controller;
    const abort = () => controller.abort(owner?.reason);
    let end = performance.now() + this.timeoutMs;
    const timeout = () => controller.abort(new DOMException('Strip deadline', 'TimeoutError'));
    // Opening can spend many frames building the board between packets.
    // Time only outstanding fetches, including headers, through the last body.
    const opening = id === 'indices' || id === 'strip-base';
    let readers = 0;
    const check = () => {
      const remaining = end - performance.now();
      if (remaining <= 0) timeout();
      else timer = setTimeout(check, Math.ceil(remaining));
    };
    let timer = opening ? undefined : setTimeout(check, this.timeoutMs);
    const progress: Progress = event => {
      if (event) {
        if (!opening) return;
        if (event === 'end') {
          if (--readers === 0) clearTimeout(timer);
          return;
        }
        if (++readers !== 1) return;
        timer = setTimeout(check, this.timeoutMs);
      }
      end = performance.now() + this.timeoutMs;
    };
    owner?.addEventListener('abort', abort, { once: true });
    this.jobs.set(id, { peak: { ...peak }, controller });
    this.balanceStreet();
    trace?.('reserved', id, total.bytes);
    const next = { ...resident };
    const cancelled = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    const run = async () => {
      let staged: Stage<T> | undefined;
      try {
        signal.throwIfAborted();
        staged = await prepare(signal, progress);
        if (!opening && performance.now() >= end) timeout();
        signal.throwIfAborted();
        if (staged.measured) {
          sum([staged.measured]);
          if (fields.some(k => staged!.measured![k] > peak[k])) throw Error('Strip measurement exceeds reservation');
          Object.assign(next, staged.measured);
        }
        staged.attach();
        signal.throwIfAborted();
        const prior = this.held.get(id);
        const ready = staged;
        this.held.set(id, { resident: next, dispose: () => ready.dispose() });
        staged = undefined;
        prior?.dispose();
        trace?.('ticket', id);
        return ready.value;
      } finally {
        clearTimeout(timer);
        owner?.removeEventListener('abort', abort);
        try { staged?.dispose(); }
        finally { this.jobs.delete(id); this.balanceStreet(); trace?.('drain', id); }
      }
    };
    return Promise.race([run(), cancelled]);
  }
}

// A rejected sibling can leave native decoding in progress. Drain it too.
export async function together<T>(tasks: Promise<T>[]): Promise<T[]> {
  const done = await Promise.allSettled(tasks);
  for (const result of done) if (result.status === 'rejected') throw result.reason;
  return done.map(result => (result as PromiseFulfilledResult<T>).value);
}
