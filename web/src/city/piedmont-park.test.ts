import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import details from '../../../pipeline/prototypes/piedmont-edge/details.json';
import upper from '../../../pipeline/prototypes/square-board/midtown-upper/context.json';
import central from '../../../pipeline/prototypes/square-board/midtown-central/context.json';
import { segDist, type P2 } from '../vignette/geom';
import { roadWidth, type TerrainCity } from '../terrain/transport-data';
import { piedmontLampOffset, piedmontPark, placeBeside } from './piedmont-park';

const flat = () => 290;
const cities = { upper: upper as unknown as TerrainCity, central: central as unknown as TerrainCity };
const within = (c: TerrainCity, [x, z]: P2) => x >= c.bounds.minX && x <= c.bounds.maxX && z >= c.bounds.minZ && z <= c.bounds.maxZ;

test('leaves verge clearance at the wide 10th Street entrance without moving lamps on the narrower side paths', () => {
  const station: P2 = [1740.1, -3116.8];
  const promenade = cities.central.roads.find(r => r.cls === 'pedestrian' && r.pts.some(([x, z]) => x === 1739.75 && z === -3113.75))!;
  expect(piedmontLampOffset(...station)).toBeGreaterThan(roadWidth(promenade) / 2 + .5);
  expect(piedmontLampOffset(1724.3, -3168.4)).toBe(1.4);
  expect(piedmontLampOffset(1740.1, -3184)).toBe(1.4);
});

test('places mapped furniture, the three kiosks, the 14th Street board, the shelters and the Peace Monument across the park rows', () => {
  const placed = Object.values(cities).map(c => piedmontPark(c, flat, 'high'));
  // The two rows split the park at z = −3300: no point is built twice or dropped.
  const mapped = details.furniture.filter(p => Object.values(cities).some(c => within(c, p.at as P2))).length;
  expect(mapped).toBeGreaterThan(50);
  // Three kiosks, one entrance board, two picnic shelters, the Peace Monument and the MIDTOWN letters.
  expect(placed.reduce((s, p) => s + (p?.pieces ?? 0), 0)).toBe(mapped + 4 + 3 + 1);
  const tris = placed.reduce((s, p) => s + (p?.triangles ?? 0), 0);
  // Measured 3,284 for 57 pieces and three kiosks, before the shelters, monument and letters.
  expect(tris).toBeLessThan(6500);
  placed.forEach(p => p?.dispose());
});

test('keeps the lake benches, shelters and Peace Monument on the low tier; the 10th Street gate on both', () => {
  // The fixture row has no water; take Lake Clara Meer's outline from the staged scene when present.
  const staged = new URL('../../public/data/scene/square-board/midtown-upper/context.json', import.meta.url);
  const lake = existsSync(staged) ? (JSON.parse(readFileSync(staged, 'utf8')).ground as { name?: string; kind: string }[]).find(g => g.name === 'Lake Clara Meer' && g.kind === 'water') : undefined;
  const city = lake ? { ...cities.upper, ground: [...(cities.upper.ground ?? []), lake] } as TerrainCity : cities.upper;
  const upper = piedmontPark(city, flat, 'low')!;
  // Two shelters, the monument and the letters, plus the eleven mapped benches within 25 m of the lake.
  expect(upper.pieces).toBe(lake ? 4 + 11 : 4);
  expect(upper.group.getObjectByName('piedmont-furniture')).toBeDefined();
  const low = piedmontPark(cities.central, flat, 'low')!;
  expect(low.pieces).toBe(0);
  expect(low.group.getObjectByName('piedmont-gates')).toBeDefined();
  expect(low.group.getObjectByName('piedmont-furniture')).toBeUndefined();
  upper.dispose();
  low.dispose();
});

test('stands each piece clear of the nearest paving and facing it', () => {
  let checked = 0;
  for (const p of details.furniture) {
    const city = Object.values(cities).find(c => within(c, p.at as P2));
    if (!city) continue;
    const spot = placeBeside(city, p.at as P2);
    let best = { d: Infinity, half: 0, toward: [0, 0] as P2 };
    for (const r of city.roads) {
      if (r.bridge || r.tunnel) continue;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1] as P2, b = r.pts[i] as P2, d = segDist(spot.at[0], spot.at[1], a, b);
        if (d < best.d) best = { d, half: roadWidth(r) / 2, toward: [(a[0] + b[0]) / 2 - spot.at[0], (a[1] + b[1]) / 2 - spot.at[1]] };
      }
    }
    if (best.d > 15) continue;
    checked++;
    // Clear of the paving by at least half a metre (the gap is 0.6 m, less a little for a bend nearby)...
    expect(best.d - best.half).toBeGreaterThan(.45);
    // ...and turned to face it.
    expect(Math.cos(spot.facing) * best.toward[0] + Math.sin(spot.facing) * best.toward[1]).toBeGreaterThan(0);
  }
  expect(checked).toBeGreaterThan(40);
});
