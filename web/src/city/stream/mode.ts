/**
 * What `?stream` asks for. Streaming is on unless `?stream=0` (docs/streaming-plan.md §8): south rows
 * load when wanted and white-floor boards unload to their white. `?stream=eager` takes every unload the
 * rules permit, to measure what a view can free.
 */
export type StreamMode = 'off' | 'on' | 'eager';

export function streamMode(query: URLSearchParams): StreamMode {
  const v = query.get('stream');
  return v === '0' ? 'off' : v === 'eager' ? 'eager' : 'on';
}

/** Whether City loads the east strip's rows (on by default, `?east=0` opts out). They are
 * white-floor rows, so they need streaming, and they stand on Midtown rows, so they need a board
 * that has them (the default, or ?board=midtown). */
export const eastRowsOn = (query: URLSearchParams) => ['1', null].includes(query.get('east')) && streamMode(query) !== 'off' &&
  (query.get('board') ?? 'midtown') === 'midtown';
