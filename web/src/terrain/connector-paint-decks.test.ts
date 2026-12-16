import { expect, it } from 'vitest';
import type { Ribbon, Section } from './connector-corridor';
import { DECK_APPROACH_REACH_M, offStreetDecks } from './connector-paint';
import type { TerrainCity } from './transport-data';

const row = (x: number, s: number): Section => ({ s, inner: [x, 0], outer: [x, 3.5] } as Section);
const city = (cls: string) => ({
  terrainTransport: { version: 1, rail: [], roads: [{ cls, kind: 'bridge', pts: [[-50, 40], [50, 40]] }] },
}) as unknown as TerrainCity;
const strip = { r: {} as Ribbon, rows: Array.from({ length: 41 }, (_, i) => row(-20 + i, i)) };

it('cuts a ground ramp strip where it lies on a street deck or the fill beside it', () => {
  // The deck's carriageway is roads-width wide about z = 10; the strip runs z 0..3.5, so widen by reach.
  const near = { terrainTransport: { version: 1, rail: [], roads: [{ cls: 'secondary', kind: 'bridge', pts: [[-50, 5], [50, 5]] }] } } as unknown as TerrainCity;
  expect(offStreetDecks(near, [strip])).toHaveLength(0);
  expect(DECK_APPROACH_REACH_M).toBeGreaterThan(0);
});

it('keeps the strip when the deck is a motorway or far away', () => {
  expect(offStreetDecks(city('motorway'), [strip])).toEqual([strip]);
  expect(offStreetDecks(city('footway'), [strip])).toEqual([strip]);
  expect(offStreetDecks(city('secondary'), [strip])).toEqual([strip]);
});
