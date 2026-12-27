/**
 * How long a group of reads may go without a byte. A connection that loses packets resends about
 * 1, 3, 7 and 15 s in, so 30 s of silence means four resends in a row went unanswered: most likely
 * a dead connection, not a slow one. A slow file never trips it: every chunk restarts the count.
 */
export const QUIET_LIMIT_S = 30;

/**
 * A progress watchdog for file reads (#1275). A download that stops halfway never settles by itself,
 * so whatever awaits it waits forever. One watch covers a group of reads: when none of them has
 * received anything for QUIET_LIMIT_S, it aborts their fetches and rejects them all. A watch that
 * has fired stays aborted; a retry makes a new one.
 */
export class ReadWatch {
  private readonly controller = new AbortController();
  /** Rejects each pending read. Settled reads leave, so the watch never holds on to their data. */
  private readonly pending = new Set<(error: Error) => void>();
  private quietS = 0;
  private timer?: ReturnType<typeof setInterval>;
  constructor(private readonly signal?: AbortSignal) { }

  /** Fetch `url` and read it with `body`, which gets the response once its headers are in. */
  read<T>(url: string, body: (r: Response) => T | Promise<T>): Promise<T> {
    return this.wait(async () => {
      const r = await fetch(url, { signal: this.controller.signal });
      this.quietS = 0;
      return body(r.ok && r.body ? new Response(r.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform: (chunk, out) => { this.quietS = 0; out.enqueue(chunk); },
      }))) : r);
    });
  }

  /** Bound the wait for work that cannot be aborted: past the limit its result is ignored. */
  wait<T>(work: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.pending.size) this.start();
      this.pending.add(reject);
      const settled = () => { if (this.pending.delete(reject) && !this.pending.size) this.stop(); };
      (async () => work())().then(value => { settled(); resolve(value); }, error => { settled(); reject(error); });
    });
  }

  private readonly cancel = () => this.controller.abort(this.signal!.reason);
  // Counts seconds the page was awake for, not wall time: a phone that slept mid-download gets its
  // connection back before the watch can fire.
  private readonly tick = () => {
    if (++this.quietS < QUIET_LIMIT_S) return;
    const error = Error(`No data for ${QUIET_LIMIT_S} s`), stalled = [...this.pending];
    this.pending.clear();
    this.stop();
    this.controller.abort(error);
    for (const reject of stalled) reject(error);
  };
  private start() {
    this.quietS = 0;
    if (this.signal?.aborted) this.cancel();
    else this.signal?.addEventListener('abort', this.cancel);
    this.timer = setInterval(this.tick, 1000);
  }
  private stop() {
    clearInterval(this.timer);
    this.signal?.removeEventListener('abort', this.cancel);
  }
}
