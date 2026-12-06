import { expect, it } from 'vitest';
import features from '../../../pipeline/prototypes/fourth-ward-park/features.json';
import { Builder } from '../vignette/geom';
import type { TerrainCity } from '../terrain/transport-data';
import { drawFourthWardPark, stage, touchesFourthWardPark } from './fourth-ward-park';

const s6 = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 };
const s7 = { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -1300 };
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
  expect(features.walls.every(w => w.osm.startsWith('osm:way:') && w.pts.length >= 2)).toBe(true);
  const ring = features.basin.ring;
  expect(features.basin.osm).toBe('osm:way:182470309');
  expect(ring.length).toBeGreaterThan(20);
  // Open ring (the closing vertex is dropped), all inside the two boards that share the park.
  expect(ring[0]).not.toEqual(ring.at(-1));
  for (const [x, z] of ring) expect(x > 2400 && x < 2520 && z > -1720 && z < -1550).toBe(true);
});

it('draws only on the boards that hold the park', () => {
  expect([touchesFourthWardPark(s6), touchesFourthWardPark(s7)]).toEqual([true, true]);
  expect(touchesFourthWardPark({ minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 })).toBe(false);
  expect(draw({ minX: 1800, maxX: 3500, minZ: -3300, maxZ: -2500 }, bowl).pos.length).toBe(0);
});

it('draws nothing on flat ground, where no wall has a drop', () => {
  // The pond's coping and the stage don't need a drop, the walls do: only the walls disappear.
  expect(draw(s7, flat).pos.length).toBeLessThan(draw(s7, bowl).pos.length);
});

it('keeps each board to its own side of the seam, so one row at a time still shows its half', () => {
  const inside = (m: Builder, b: typeof s6) => {
    for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i] < b.minX - 3 || m.pos[i] > b.maxX + 3 || m.pos[i + 2] < b.minZ - 3 || m.pos[i + 2] > b.maxZ + 3) return false;
    return true;
  };
  const a = draw(s6, bowl), b = draw(s7, bowl);
  expect(a.pos.length).toBeGreaterThan(0);
  expect(b.pos.length).toBeGreaterThan(a.pos.length);
  expect(inside(a, s6)).toBe(true);
  expect(inside(b, s7)).toBe(true);
});

it('puts the amphitheatre stage on the basin\'s south end and its fan south of it', () => {
  const south = Math.max(...features.basin.ring.map(p => p[1]));
  expect(Math.abs(stage[1] - south)).toBeLessThan(8);
  const mesh = draw(s7, bowl);
  let fan = 0;
  for (let i = 0; i < mesh.pos.length; i += 3) if (mesh.pos[i + 2] > stage[1] + 9) fan++;
  expect(fan).toBeGreaterThan(100);
});

it('draws nothing where the ground is missing', () => {
  expect(draw(s7, () => null).pos.length).toBe(0);
});

it('leaves no gap where the pond coping crosses the seam: each segment belongs to one board', () => {
  const quads = (m: Builder) => m.pos.length;
  // The two boards together draw at least what a single board over both would, less nothing at z -1700.
  const both = draw({ minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1300 }, bowl);
  expect(quads(draw(s6, bowl)) + quads(draw(s7, bowl))).toBe(quads(both));
});
