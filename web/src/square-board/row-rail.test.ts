import { expect, it } from 'vitest';
import type { RowRailRun } from '../model/types';
import { Builder } from '../vignette/geom';
import { drawRowRailBridges } from './row-rail';

const bounds = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
const bridge: RowRailRun = {
  id: 'osm:way:145076183', kind: 'bridge', cls: 'standard_gauge',
  mode: 'freight', heightTier: 'inferred', pts: [[20, 10], [100, 40]],
};

it('reports a clipped bridge whose seam height cannot be sampled', () => {
  const draw = () => drawRowRailBridges(new Builder(), [bridge], x => x === bounds.maxX ? null : 4, bounds, false);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: missing ground sample at 100, 40');
});

it('reports a zero-length bridge before sampling its deck', () => {
  const draw = () => drawRowRailBridges(new Builder(), [{ ...bridge, pts: [[100, 40], [100, 40]] }], () => 4, bounds, true);
  expect(draw).toThrow('Row rail bridge osm:way:145076183: zero-length clip');
});
