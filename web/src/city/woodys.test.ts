import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { Builder, segDist, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { woodysFinish, woodysId } from './woodys';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s5/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const ground = (x: number, z: number) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M;
const context = JSON.parse(read('context.json').toString());
const site = context.buildings.find((b: VBuilding) => b.id === woodysId);
const trail: P2[] = context.roads.find((r: { name: string }) => r.name === 'Atlanta Beltline Eastside Trail').pts;

it.each([false, true])('fits the sloping site, with only the windows lit (high=%s)', high => {
  expect(site.rings[0]).toHaveLength(8);
  const body = new Builder(), lamps = new Builder(), finish = woodysFinish(high, ground);
  expect(finish.replacesRoof).toBe(true);
  finish.drawRing!(body, site.rings[0], false, ground(2115, -3009), 0, lamps);
  const triangles = (body.vertices + lamps.vertices) / 3;
  expect(triangles).toBeGreaterThan(high ? 400 : 110);
  expect(triangles).toBeLessThanOrEqual(high ? 640 : 180);
  expect(lamps.vertices).toBe(30);
  const segments = trail.slice(1).map((end, i) => [trail[i], end]);
  for (const b of [body, lamps]) {
    expect(b.pos.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < b.pos.length; i += 3) {
      const [x, y, z] = b.pos.slice(i, i + 3);
      expect(Math.min(...segments.map(([a, b]) => segDist(x, z, a, b)))).toBeGreaterThan(14.5);
      expect(Math.abs(x - 2115)).toBeLessThan(9);
      expect(Math.abs(z + 3009)).toBeLessThan(9);
      if (b === lamps) expect(y).toBeGreaterThan(ground(x, z));
    }
  }
});
