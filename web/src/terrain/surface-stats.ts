/** The last downtown ground build in its Worker (terrain/surface-prebuild.ts), for the perf summary.
 * Its own module, so core/perf.ts does not pull the surface builders into the entry chunk. */
export const surfaceWorkerStats = { lastMs: null as number | null };
