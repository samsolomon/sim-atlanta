/** The phone gate copies r16: User Timing marks into its City timeline. */
export function r16Trace(query: URLSearchParams) {
  if (query.get('trace') !== 'r16') return undefined;
  return (event: string) => performance.mark(`r16:${event}`);
}

/** Duration is in the name because the gate serializes only names and timestamps. */
export function r16SliceTrace(mark: ReturnType<typeof r16Trace>) {
  if (mark) return (label: string, ms: number) => mark(`slice-overrun:${label}:${ms.toFixed(2)}ms`);
}
