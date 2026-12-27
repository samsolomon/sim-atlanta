import { resolvePath, type PathKey, type RailEdge } from './route-interval';
import { approach, branchLength, exit, trackPort, type Leg, type Turnout } from './turnout';

// Local tangent approximation to OSM 945507928 and 2074265178. The
// centre spacing and stagger are rounded. No surveyed elevation here.
export const canterbury: readonly Turnout[] = [
  { track: '945507928', x: 2.4, z: 11.25, hand: 1, railhead: .07, grade: 0 },
  { track: '2074265178', x: -2.4, z: -11.25, hand: -1, railhead: .07, grade: 0 },
];

type Port = ReturnType<typeof trackPort>;

/** A neighbouring panel must identify the same port in increasing
 * route order. A plan crossing, even at the same height, is no link. */
export function checkJoin(a: Port, b: Port) {
  if (!a.id || a.id !== b.id || a.finish !== b.finish ||
      !(['x', 'z', 'dx', 'dz', 'railhead', 'grade', 'gauge'] as const)
        .every(k => Math.abs(a[k] - b[k]) <= 1e-6))
    throw Error('Incompatible track ports');
}

const choices = { red: '400', gold: 'north', turn: null } as const;
type Service = keyof typeof choices;

/** Each physical track owns exactly one toe. The short turn is a test
 * itinerary ending at that toe, not a published route or a crossover. */
export function junction(turnouts: readonly Turnout[]) {
  const edges: RailEdge[] = [];
  const ports = new Map<string, Port>();
  const legs: Leg[] = ['stem', 'north', '400'];
  for (const t of turnouts) {
    if (!t.track || ![t.x, t.z, t.railhead, t.grade].every(Number.isFinite) ||
        Math.abs(t.grade) > .035 || Math.abs(t.hand) !== 1) throw Error('Invalid turnout');
    const toe = t.track + '/toe';
    for (const leg of legs) {
      const port = trackPort(t, leg);
      const id = port.id;
      if (ports.has(id)) throw Error('Conflicting switch connection');
      ports.set(id, port);
      const uses = (Object.keys(choices) as Service[]).flatMap(path => {
        const branch = choices[path];
        if (leg !== 'stem' && leg !== branch) return [];
        // Study route anchors use the tangent distance even when the
        // physical branch is longer. B1 supplies the GTFS projections.
        const start = leg === 'stem' ? 0 : approach;
        const end = leg === 'stem' ? approach : approach + exit;
        return ([1, -1] as const).map(direction => ({
          track: t.track, path, direction,
          enter: direction === 1 ? start : end, leave: direction === 1 ? end : start,
          next: leg === 'stem' ? (direction === 1 && branch ? t.track + '/' + branch : null)
            : direction === -1 ? t.track + '/stem' : null,
        }));
      });
      edges.push({ id, from: leg === 'stem' ? id : toe, to: leg === 'stem' ? toe : id,
        length: leg === 'stem' ? approach : leg === 'north' ? exit : branchLength, uses });
    }
  }
  function path(key: PathKey) {
    return resolvePath(edges, key);
  }
  return { edges, ports, path };
}
