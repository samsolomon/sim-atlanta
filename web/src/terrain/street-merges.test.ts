import { expect, it } from 'vitest';
import { streetMerges } from './transport';
import type { TransportRun } from './transport-data';

// F2 (north-corner board): Andrew Young's overpass and its ramp deck meet at one node from the east.
const road = (cls: string, pts: [number, number][], sub?: string): TransportRun => ({ cls, sub, kind: 'bridge', pts } as TransportRun);
const overpass = road('secondary', [[1155.2, -705.7], [1147.4, -700.8]]);
const ramp = road('secondary_link', [[1159.4, -700.2], [1147.4, -700.8]]);
const west = road('secondary', [[1147.4, -700.8], [1057, -657], [1045, -652]]);

it('pairs two street decks ending at one node from the same side, the narrower as the minor', () => {
  const m = streetMerges([overpass, ramp, west]);
  expect(m.get(overpass)?.map(x => x.run)).toEqual([ramp]);
  expect(m.get(ramp)?.map(x => x.run)).toEqual([overpass]);
  expect(m.get(ramp)![0].minor).toBe(true);
  expect(m.get(overpass)![0].minor).toBe(false);
  // The deck carrying on beyond the node is a continuation, not a merge.
  expect(m.has(west)).toBe(false);
});

it('leaves motorways, walkways and crossing decks alone', () => {
  const across = road('secondary', [[1147.4, -680], [1147.4, -700.8]]);
  const walk = road('footway', [[1159.4, -702], [1147.4, -700.8]]);
  const motorway = road('motorway', [[1159.4, -699], [1147.4, -700.8]]);
  const m = streetMerges([overpass, across, walk, motorway]);
  expect(m.size).toBe(0);
});
