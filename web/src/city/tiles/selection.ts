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
  // One synchronous scene swap, after the last liveness check.
  attach(): void;
  dispose(): void;
}

interface Job { peak: Cost; controller: AbortController }
interface Held { resident: Cost; dispose(): void }

// A deadline rejects the caller immediately. Only the actual completion of
// every reader, decoder and upload is allowed to give back the reservation.
export class Selection {
  private readonly jobs = new Map<string, Job>();
  private readonly held = new Map<string, Held>();
  private closed = false;
  constructor(readonly tier: Tier, private readonly timeoutMs = 8000) {}

  total() {
    return sum([...Array.from(this.jobs.values(), j => j.peak), ...Array.from(this.held.values(), h => h.resident)]);
  }

  cancel(id: string) { this.jobs.get(id)?.controller.abort(); }
  release(id: string) {
    this.cancel(id);
    const entry = this.held.get(id);
    this.held.delete(id);
    if (entry) { entry.dispose(); trace?.('release', id); }
  }
  dispose() {
    this.closed = true;
    for (const job of this.jobs.values()) job.controller.abort();
    for (const id of [...this.held.keys()].reverse()) this.release(id);
  }

  async replace<T>(id: string, peak: Cost, resident: Cost,
      prepare: (signal: AbortSignal) => Promise<Stage<T>>, owner?: AbortSignal): Promise<T> {
    owner?.throwIfAborted();
    if (this.closed || this.jobs.has(id)) throw Error('Strip unavailable or draining');
    const total = sum([this.total(), peak]);
    sum([resident]);
    const over = fields.find(k => total[k] > limits[this.tier][k] || resident[k] > peak[k]);
    if (over) {
      trace?.('refusal', id, over);
      throw Error('Strip budget exceeded: ' + over);
    }
    const controller = new AbortController();
    const { signal } = controller;
    const abort = () => controller.abort(owner?.reason);
    const end = performance.now() + this.timeoutMs;
    const timeout = () => controller.abort(new DOMException('Strip deadline', 'TimeoutError'));
    const timer = setTimeout(timeout, this.timeoutMs);
    owner?.addEventListener('abort', abort, { once: true });
    this.jobs.set(id, { peak: { ...peak }, controller });
    trace?.('reserved', id, total.bytes);
    const next = { ...resident };
    const cancelled = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    });
    const run = async () => {
      let staged: Stage<T> | undefined;
      try {
        signal.throwIfAborted();
        staged = await prepare(signal);
        if (performance.now() >= end) timeout();
        signal.throwIfAborted();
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
        finally { this.jobs.delete(id); trace?.('drain', id); }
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
