import { expect, it, vi } from 'vitest';
import { Builder } from '../vignette/geom';
import { drawOfficeFacade } from './ponce-725-office';

it('shares every interior frame edge with its neighbour or its window return', () => {
  const body = new Builder();
  const faces = vi.spyOn(body, 'quad');
  drawOfficeFacade(body, new Builder(), [[0,0],[30,0],[30,12],[0,12]], 0, 40);
  const edges = new Map<string, number>();
  for (const [a,b,c,d] of faces.mock.calls) {
    for (const [p,q] of [[a,b],[b,c],[c,d],[d,a]]) {
      if (p[2] !== 0 || q[2] !== 0) continue;
      if (p[0] === q[0] && (p[0] === 0 || p[0] === 30)) continue;
      if (p[1] === q[1] && (p[1] === 10 || p[1] === 40)) continue;
      const key = [p.join(','),q.join(',')].sort().join('|');
      edges.set(key,(edges.get(key) ?? 0)+1);
    }
  }
  expect(edges.size).toBeGreaterThan(0);
  for (const [edge, count] of edges) expect(count, edge).toBe(2);
});
