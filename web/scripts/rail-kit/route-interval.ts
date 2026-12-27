import type { RouteInterval } from '../../src/city/route-interval';

export interface PathKey {
  path: string;
  direction: 1 | -1;
  track: string;
}

// Ports identify actual connections, including track and level. Never weld by proximity.
// A shared edge has one physical length and a route projection per itinerary.
export interface RailEdge {
  id: string;
  from: string;
  to: string;
  length: number;
  uses: readonly (PathKey & {
    enter: number;
    leave: number;
    next: string | null; // null is an explicit terminus, including a short turn
  })[];
}

export interface PathSpan {
  edge: RailEdge;
  enter: number;
  leave: number;
  offset: number; // physical metres from the start of travel
}

function matches(a: PathKey, b: PathKey) {
  return a.path === b.path && a.direction === b.direction && a.track === b.track;
}

/** Edges are stored in increasing route order. Reverse travel enters at 'to'.
 * Require a single chain covering every projection of this directed path. */
export function resolvePath(edges: readonly RailEdge[], key: PathKey): PathSpan[] {
  const ids = new Set<string>();
  const steps = new Map<string, { edge: RailEdge; use: RailEdge['uses'][number] }>();
  const incoming = new Set<string>();
  for (const edge of edges) {
    if (!edge.id || ids.has(edge.id)) throw Error('Invalid or duplicate edge ID');
    ids.add(edge.id);
    for (const use of edge.uses) {
      if (!matches(use, key)) continue;
      if (steps.has(edge.id)) throw Error('Ambiguous path projection');
      if (!edge.from || !edge.to || !Number.isFinite(edge.length) || edge.length <= 0 ||
          !Number.isFinite(use.leave - use.enter) || (use.leave - use.enter) * key.direction <= 0)
        throw Error('Invalid track span');
      steps.set(edge.id, { edge, use });
      if (use.next !== null) {
        if (incoming.has(use.next)) throw Error('Multiple predecessors');
        incoming.add(use.next);
      }
    }
  }
  const starts = [...steps.keys()].filter(id => !incoming.has(id));
  if (starts.length !== 1) throw Error('Expected one path origin');
  const result: PathSpan[] = [];
  let id: string | null = starts[0];
  let offset = 0;
  while (id !== null) {
    const step = steps.get(id);
    if (!step) throw Error('Missing or wrong-path successor');
    const { edge, use } = step;
    const previous = result.at(-1);
    if (previous) {
      const joined = key.direction === 1 ? previous.edge.to === edge.from : previous.edge.from === edge.to;
      if (!joined || previous.leave !== use.enter) throw Error('Disconnected path');
    }
    result.push({ edge, enter: use.enter, leave: use.leave, offset });
    offset += edge.length;
    id = use.next;
  }
  if (result.length !== steps.size) throw Error('Unreachable path cycle');
  return result;
}

/** Convert a physical car position to permanent metres within its span. */
export function routeMetres(span: PathSpan, distance: number) {
  // Subtracting a non-integer offset can round an exact endpoint past 1.
  if (distance === span.offset + span.edge.length) return span.leave;
  const t = (distance - span.offset) / span.edge.length;
  if (!(t >= 0 && t <= 1)) throw Error('Outside track span');
  return span.enter + t * (span.leave - span.enter);
}

type Cuts = Pick<RouteInterval, 'startEdge' | 'endEdge'>;

/** Presence in drawn means the whole edge is resident. Cuts are keyed by
 * increasing route metre, independent of travel direction. Call carInterval
 * only on these runs, never on individual rows. */
export function routeIntervals(path: readonly PathSpan[], drawn: ReadonlyMap<string, Cuts>): RouteInterval[] {
  const runs: RouteInterval[] = [];
  let run: RouteInterval | undefined;
  for (const { edge, enter, leave } of path) {
    const cuts = drawn.get(edge.id);
    if (!cuts) {
      run = undefined;
      continue;
    }
    if (!run) {
      run = { start: Math.min(enter, leave), end: Math.max(enter, leave),
        startEdge: cuts.startEdge, endEdge: cuts.endEdge };
      runs.push(run);
    } else if (enter < leave) {
      run.end = leave;
      run.endEdge = cuts.endEdge;
    } else {
      run.start = leave;
      run.startEdge = cuts.startEdge;
    }
  }
  return runs;
}
