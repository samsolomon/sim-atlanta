import type { PathKey, RailEdge } from './route-interval';

export const outbound: PathKey = { path: 'west', direction: 1, track: 'main' };

// Synthetic study. A track can carry two branches and a terminating service.
// The east service measures the same trunk from a different GTFS origin.
export function fork(): RailEdge[] {
  const edges: RailEdge[] = [];
  for (const track of ['main', 'parallel']) {
    const origin = track === 'main' ? 0 : 5;
    const id = (name: string) => track + '/' + name;
    const routes = [
      { path: 'west', names: ['south', 'stem', 'west'], start: origin },
      { path: 'east', names: ['south', 'stem', 'east'], start: origin + 500 },
      { path: 'turn', names: ['south', 'stem'], start: origin },
    ];
    for (const [name, from, to, length] of [
      ['south', 'A', 'B', 95], ['stem', 'B', 'C', 110],
      ['west', 'C', 'D', 120], ['east', 'C', 'E', 90],
    ] as const) {
      const uses = routes.flatMap(({ path, names, start }) => {
        const i = names.indexOf(name);
        if (i < 0) return [];
        return ([1, -1] as const).map(direction => {
          const enter = start + 100 * (direction === 1 ? i : i + 1);
          const next = names[i + direction];
          return { path, direction, track, enter, leave: enter + direction * 100, next: next ? id(next) : null };
        });
      });
      edges.push({ id: id(name), from: id(from), to: id(to), length, uses });
    }
  }
  return edges;
}
