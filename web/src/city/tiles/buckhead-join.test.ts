import { expect, it } from 'vitest';
import { Builder } from '../../vignette/geom';
import { GOLD_JOIN } from './buckhead-bores';
import { drawBuckheadGold, goldJoinZ } from './buckhead-gold';
import { drawCanterbury } from './canterbury';
import { railSection } from './buckhead-track';

// Compare directed triangle edges after upload precision rounding. A set of
// vertices alone would miss a reversed face or a second copy of a span.
function goldEdges(mesh: Builder, north: boolean) {
  const edges: number[][] = [];
  const { left, right } = railSection('GOLD', GOLD_JOIN);
  const pos = Float32Array.from(mesh.pos);
  for (let i = 0; i < pos.length; i += 9) {
    const cut = [i, i + 3, i + 6].filter(j => pos[j + 2] === GOLD_JOIN &&
      pos[j] > left.x - 2 && pos[j] < right.x + 2);
    if (cut.length < 2) continue;
    expect(cut).toHaveLength(2);
    const [a, b] = cut;
    // The earthwork gives way to a bridge here. Only the running surfaces
    // continue across the cut, while the webs and slopes end below it.
    if (pos[a + 1] !== pos[b + 1] || pos[a + 1] < Math.fround(left.bed)) continue;
    const c = 3 * i + 9 - a - b;
    expect((pos[c + 2] - GOLD_JOIN) * (north ? -1 : 1)).toBeGreaterThan(0);
    const [u, v] = (b - a === 3) === north ? [a, b] : [b, a];
    edges.push([pos[u], pos[u + 1], pos[v], pos[v + 1]]);
  }
  return edges.sort((a, b) => a[0] - b[0]);
}

it.each(['low', 'high', 'far'] as const)('joins each Gold span once with opposite edge directions on %s', form => {
  expect(goldJoinZ).toBe(GOLD_JOIN);
  const south = new Builder(), north = new Builder();
  drawCanterbury(south, form, () => -64);
  drawBuckheadGold(north, form, () => null, () => false);
  const approach = goldEdges(south, false);
  expect(approach).toHaveLength(form === 'far' ? 2 : 6);
  expect(goldEdges(north, true)).toEqual(approach);
});
