import { expect, it } from 'vitest';
import type { RowRailRun } from '../model/types';
import { Builder } from '../vignette/geom';
import { drawRowRailBridges } from './row-rail';

const bounds = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
const options = { zero: 323.8, high: false };
const bridge: RowRailRun = {
  id: 'osm:way:145076183', kind: 'bridge', cls: 'standard_gauge',
  mode: 'freight', heightTier: 'inferred', pts: [[20, 10], [100, 40]],
};

it('reports a clipped bridge whose seam height cannot be sampled', () => {
  const draw = () => drawRowRailBridges(new Builder(), [bridge], x => x === bounds.maxX ? null : 4, bounds, options);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: missing ground sample at 100, 40');
});

it('reports a zero-length bridge before sampling its deck', () => {
  const draw = () => drawRowRailBridges(new Builder(), [{ ...bridge, pts: [[100, 40], [100, 40]] }], () => 4, bounds, options);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: zero-length clip');
});

it('renders a profiled bridge at the same height on both sides of a clipped seam', () => {
  const west = new Builder(), east = new Builder();
  const other: RowRailRun = { ...bridge, pts: [[100, 40], [175, 68.125]], deckNavd88M: [330, 332] };
  drawRowRailBridges(west, [{ ...bridge, deckNavd88M: [328, 330] }], () => null, bounds, options);
  drawRowRailBridges(east, [other], () => null, { ...bounds, minX: 100, maxX: 200 }, options);
  for (const builder of [west, east]) expect(builder.pos.length).toBeGreaterThan(0);
  // The two ends share the same tread height on each shoulder, including the
  // 2.1 m lateral offset made by the deck renderer at the seam centrepoint.
  const seam = (positions: number[]) => {
    const points = [];
    for (let i = 0; i < positions.length; i += 3) {
      const [x, y, z] = positions.slice(i, i + 3);
      if (Math.abs((x - 100) + .375 * (z - 40)) < .00001 && Math.abs(y - 6.2) < .00001) {
        points.push(x.toFixed(5) + ',' + z.toFixed(5));
      }
    }
    return [...new Set(points)].sort();
  };
  expect(seam(west.pos)).toHaveLength(2);
  expect(seam(west.pos)).toEqual(seam(east.pos));
});
