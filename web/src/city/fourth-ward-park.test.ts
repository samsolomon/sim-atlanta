import { expect, it } from 'vitest';
import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import { Builder } from '../vignette/geom';
import type { TerrainCity } from '../terrain/transport-data';
import { drawFourthWardPark, stage, touchesFourthWardPark } from './fourth-ward-park';

const s6 = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1930 };
const s7 = { minX: 1800, maxX: 3500, minZ: -1930, maxZ: -1300 };
// A made-up seam through the park, as S6 and S7 had until 2026-12-07: the drawing still splits cleanly.
const north = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };
const south = { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -1300 };
const city = (bounds: typeof s6) => ({ bounds }) as unknown as TerrainCity;
/** A slope, so every wall sees a drop across it. */
const bowl = (x: number, z: number) => 280 + 0.4 * x + 0.3 * z;
const flat = () => 280;

function draw(bounds: typeof s6, ground: (x: number, z: number) => number | null) {
  const mesh = new Builder();
  drawFourthWardPark(city(bounds), ground, mesh);
  return mesh;
}

it('has the ten mapped retaining walls and a closed basin from OSM', () => {
  expect(features.walls).toHaveLength(10);
  expect(features.walls.every(w => w.osm.startsWith('osm:way:') && w.pts.length >= 2 && w.pts[0].length === 4 && (w.low === 1 || w.low === -1))).toBe(true);
  const ring = features.basin.ring;
  expect(features.basin.osm).toBe('osm:way:182470309');
  expect(ring.length).toBeGreaterThan(20);
  // Open ring (the closing vertex is dropped), all inside the two boards that share the park.
  expect(ring[0]).not.toEqual(ring.at(-1));
  for (const [x, z] of ring) expect(x > 2400 && x < 2520 && z > -1720 && z < -1550).toBe(true);
});

it('draws only on the boards that hold the park', () => {
  expect([touchesFourthWardPark(s6), touchesFourthWardPark(s7)]).toEqual([false, true]);
  expect(touchesFourthWardPark({ minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 })).toBe(false);
  expect(draw({ minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 }, bowl).pos.length).toBe(0);
});

it('takes wall heights from the DEM nodes, not from the board ground', () => {
  const walls = features.walls as { low: number; pts: number[][] }[];
  const top = Math.max(...walls.flatMap(w => w.pts.map(p => p[3]))) + .08;
  const base = Math.min(...walls.flatMap(w => w.pts.map(p => p[2]))) - .5;
  const ys = (m: Builder) => m.pos.filter((_, i) => i % 3 === 1);
  // Whatever the ground, the walls span the measured low side to the measured high side.
  for (const g of [flat, bowl]) { const y = ys(draw(s7, g)); expect(Math.max(...y)).toBeGreaterThanOrEqual(top - 5); expect(Math.min(...y)).toBeLessThanOrEqual(base + 5); }
  const w0 = draw(s7, flat), w1 = draw(s7, bowl);
  const wallsOnly = (m: Builder) => m.pos.length;
  expect(wallsOnly(w0)).toBeGreaterThan(0);
  expect(wallsOnly(w1)).toBeGreaterThan(0);
});

it('keeps each board to its own side of a seam, so one board at a time still shows its half', () => {
  const inside = (m: Builder, b: typeof s6) => {
    for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i] < b.minX - 12 || m.pos[i] > b.maxX + 12 || m.pos[i + 2] < b.minZ - 12 || m.pos[i + 2] > b.maxZ + 12) return false;
    return true;
  };
  const a = draw(north, bowl), b = draw(south, bowl);
  expect(a.pos.length).toBeGreaterThan(0);
  expect(b.pos.length).toBeGreaterThan(a.pos.length);
  expect(inside(a, north)).toBe(true);
  expect(inside(b, south)).toBe(true);
});

it('puts the amphitheatre stage on the basin\'s south end and its fan south of it', () => {
  const south = Math.max(...features.basin.ring.map(p => p[1]));
  expect(Math.abs(stage[1] - south)).toBeLessThan(8);
  const mesh = draw(s7, bowl);
  let fan = 0;
  for (let i = 0; i < mesh.pos.length; i += 3) if (mesh.pos[i + 2] > stage[1] + 9) fan++;
  expect(fan).toBeGreaterThan(100);
});

it('draws only the walls, which carry their own heights, where the ground is missing', () => {
  const m = draw(s7, () => null), full = draw(s7, bowl);
  expect(m.pos.length).toBeGreaterThan(0);
  expect(m.pos.length).toBeLessThan(full.pos.length);
});

it('leaves no gap where the pond coping crosses the seam: each segment belongs to one board', () => {
  const quads = (m: Builder) => m.pos.length;
  // The two boards together draw at least what a single board over both would, less nothing at z -1700.
  const both = draw({ minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1300 }, bowl);
  expect(quads(draw(north, bowl)) + quads(draw(south, bowl))).toBe(quads(both));
});
