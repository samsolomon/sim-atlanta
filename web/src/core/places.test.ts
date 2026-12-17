import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { cardPlaceAt, loadPlaces, neighborhoodAt, placeAt, sceneToLonLat } from './places';
import piedmont from './piedmont-places.json';

const origin = { lon: -84.3916, lat: 33.7539 };
const at = (x: number, z: number) => cardPlaceAt(...sceneToLonLat(origin, x, z));

it('keeps the card outlines identical to the mapped ground on both sides of the row seams', () => {
  const rows = ['midtown-central', 'midtown-upper', 'brookwood-south', 'east-s3', 'east-s4', 'east-s5'];
  const covers = rows.flatMap(row => {
    const url = new URL(`../../../pipeline/prototypes/square-board/${row}/context.json`, import.meta.url);
    return JSON.parse(readFileSync(url, 'utf8')).ground as { name: string; rings: number[][][] }[];
  });
  for (const [name, polys] of Object.entries(piedmont)) {
    expect(polys).toEqual(covers.filter(g => g.name === name).map(g => g.rings));
  }
});

it('names the garden and park across clipped rows without changing surrounding labels or neighbourhood queries', async () => {
  const geometry = { type: 'Polygon', coordinates: [[[-85,33],[-84,33],[-84,34],[-85,34],[-85,33]]] };
  vi.stubGlobal('fetch', async () => Response.json({ features: [{ properties: { name: 'Neighbourhood' }, geometry }] }));
  try {
    await loadPlaces();
    for (const [x,z] of [[1603,-3915], [1713,-4100], [1737,-4267], [1800,-4240], [1834,-4227]]) {
      expect(at(x,z)).toBe('Atlanta Botanical Garden');
    }
    for (const [x,z] of [[1522,-3222], [1680,-3550], [1798,-4105], [1778,-4351], [1981,-4407],
      [1864,-3710], [1941,-3201], [1800,-3300]]) expect(at(x,z)).toBe('Piedmont Park');
    for (const [x,z] of [[0,0], [450,-3050], [1300,-4200], [2140,-3400], [1600,-3100]]) {
      expect(at(x,z)).toBe('Neighbourhood');
    }
    const lawn = sceneToLonLat(origin, 1603, -3915);
    expect(neighborhoodAt(...lawn)).toBe('Neighbourhood');
    expect(placeAt(...lawn)).toBe('Neighbourhood');
    expect(cardPlaceAt(-84.5, 33.6)).toBe('Neighbourhood');
    expect(cardPlaceAt(-83, 33)).toBe('Georgia');
  } finally {
    vi.unstubAllGlobals();
  }
});
