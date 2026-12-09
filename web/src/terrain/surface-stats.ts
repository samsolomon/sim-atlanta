/** The last downtown ground build in its Worker (terrain/surface-prebuild.ts), for the perf summary.
 * Its own module, so core/perf.ts does not pull the surface builders into the entry chunk. Times are
 * ms on the page's clock (performance.now()): posted to the Worker, its build's start and end there
 * (from its own timeOrigin), and the result's arrival here. */
export const surfaceWorkerStats = { lastMs: null as number | null, postedAt: null as number | null, startAt: null as number | null, endAt: null as number | null, receivedAt: null as number | null };
