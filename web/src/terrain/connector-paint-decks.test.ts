import { expect, it } from 'vitest';
import { ribbons, type Ribbon, type Section } from './connector-corridor';
import { DECK_APPROACH_REACH_M, offStreetDecks } from './connector-paint';
import type { TerrainCity } from './transport-data';

const row = (x: number, s: number): Section => ({ s, inner: [x, 0], outer: [x, 3.5] } as Section);
const city = (cls: string) => ({
  terrainTransport: { version: 1, rail: [], roads: [{ cls, kind: 'bridge', pts: [[-50, 40], [50, 40]] }] },
}) as unknown as TerrainCity;
const strip = { r: { id: 755543583, link: true } as Ribbon, rows: Array.from({ length: 41 }, (_, i) => row(-20 + i, i)) };

it.each([755543583, 38974051])('cuts the at-grade link %i on a street deck or its approach fill', id => {
  const near = { terrainTransport: { version: 1, rail: [], roads: [{ cls: 'secondary', kind: 'bridge', pts: [[-50, 5], [50, 5]] }] } } as unknown as TerrainCity;
  expect(offStreetDecks(near, [{ r: { id, link: true } as Ribbon, rows: strip.rows }])).toHaveLength(0);
  expect(DECK_APPROACH_REACH_M).toBeGreaterThan(0);
});

it('keeps the strip when the deck is a motorway or far away', () => {
  expect(offStreetDecks(city('motorway'), [strip])).toEqual([strip]);
  expect(offStreetDecks(city('footway'), [strip])).toEqual([strip]);
  expect(offStreetDecks(city('secondary'), [strip])).toEqual([strip]);
});

it('keeps every row of the Connector and the other link under MLK while cutting the ramp onto MLK', () => {
  const mlk = { terrainTransport: { version: 1, rail: [], roads: [
    { cls: 'secondary', kind: 'bridge', pts: [[549.77, 605.77], [649.77, 642.94]] },
  ] } } as unknown as TerrainCity;
  const strips = [119686426, 9236888, 755543583].map(id => {
    const r = ribbons.find(r => r.id === id)!;
    return { r, rows: r.rows };
  });
  const result = offStreetDecks(mlk, strips);
  for (const { r, rows } of strips.slice(0, 2))
    expect(result.filter(s => s.r === r).flatMap(s => s.rows.map(row => row.s))).toEqual(rows.map(row => row.s));
  expect(result.some(s => s.r === strips[2].r && s.rows.includes(strips[2].rows.at(-1)!))).toBe(false);
});
