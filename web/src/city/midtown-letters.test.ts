import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import upper from '../../../pipeline/prototypes/square-board/midtown-upper/context.json';
import { GroundGrid } from '../terrain/grid';
import { roadWidth, type TerrainCity } from '../terrain/transport-data';
import { Builder, pointInRing, segDist, type P2 } from '../vignette/geom';
import { LETTER_HEIGHT, LETTERS, midtownLetters, slabs } from './midtown-letters';

const city = upper as unknown as TerrainCity;

test('spells seven letters whose faces fill their outlines exactly', () => {
  expect(LETTERS).toHaveLength(7);
  const area = (r: P2[]) => Math.abs(r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0)) / 2;
  const signed = (r: P2[]) => r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0);
  for (const { rings, width } of LETTERS) {
    const [outer, ...holes] = rings;
    // Outlines run counter-clockwise and holes clockwise, so every wall faces out of the plywood.
    expect(signed(outer)).toBeGreaterThan(0);
    for (const hole of holes) expect(signed(hole)).toBeLessThan(0);
    const want = area(outer) - holes.reduce((s, h) => s + area(h), 0);
    const got = slabs(rings).faces.reduce((s, f) => s + area(f.tri), 0);
    expect(got).toBeCloseTo(want, 2);
    expect(Math.max(...outer.map(p => p[0]))).toBeCloseTo(width, 6);
    expect(Math.max(...outer.map(p => p[1]))).toBeCloseTo(LETTER_HEIGHT, 6);
  }
});

test('stands on Midtown Green, clear of the paths, within a small triangle budget', () => {
  const b = new Builder();
  expect(midtownLetters(b, () => 290)).toBe(true);
  expect(b.vertices / 3).toBeLessThan(900);
  const green = city.ground!.find(g => g.name === 'Midtown Green')!.rings[0] as P2[];
  for (let i = 0; i < b.pos.length; i += 3) {
    const x = b.pos[i], z = b.pos[i + 2];
    expect(pointInRing(x, z, green)).toBe(true);
    for (const r of city.roads) for (let k = 1; k < r.pts.length; k++) {
      const a = r.pts[k - 1] as P2, c = r.pts[k] as P2;
      if (Math.abs(a[0] - x) > 40 || Math.abs(a[1] - z) > 40) continue;
      expect(segDist(x, z, a, c)).toBeGreaterThanOrEqual(roadWidth(r) / 2);
    }
  }
});

// The staged grid, when `pnpm data` has run: the pad must not turn into a wall on a slope.
const staged = new URL('../../public/data/scene/square-board/midtown-upper/', import.meta.url);
test.skipIf(!existsSync(new URL('ground.i16', staged)))('stands on level ground', () => {
  const grid = new GroundGrid(JSON.parse(readFileSync(new URL('ground.json', staged)).toString()),
    Uint8Array.from(readFileSync(new URL('ground.i16', staged))).buffer);
  const b = new Builder();
  expect(midtownLetters(b, (x, z) => grid.sample(x, z))).toBe(true);
  const heights: number[] = [];
  for (let i = 0; i < b.pos.length; i += 3) heights.push(grid.sample(b.pos[i], b.pos[i + 2])!);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(.6);
});
