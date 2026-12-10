import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Line } from '../vignette/geom';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { createSurfaceTransport } from './transport';
import type { TerrainCity } from './transport-data';

const directory = new URL('../../../pipeline/prototypes/square-board/east-s8/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, directory));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const context: TerrainCity = JSON.parse(read('context.json').toString());
const fork = [2917.97, -1142.46] as const;

it.each(['high', 'low'] as const)('lands both branches of the Freedom Parkway fork on %s terrain', quality => {
  const city = auburnTransport({ ...context, roads: context.roads.filter(r =>
    r.pts.some(([x, z]) => x > 2850 && x < 3050 && z > -1240 && z < -1100)) });
  const branches = city.terrainTransport!.roads.filter(r => r.cls === 'trunk' &&
    r.pts[0][0] === fork[0] && r.pts[0][1] === fork[1]);
  expect(branches).toHaveLength(2);
  const surface = new GroundSurface(grid, quality);
  const ground = Object.assign((x: number, z: number) => surface.sampleScene(x, z), { footingTerrain: surface });
  const deck = createSurfaceTransport(city, grid, ground);
  try {
    const toe = ground(...fork)!;
    for (const run of branches) {
      const line = new Line(run.pts);
      const levels = [0, 5, 10, 20, 30].map(s => {
        const { x, z } = line.at(s);
        const y = deck.deckAt(x, z, run);
        expect(y, 'drawn tread at ' + s + ' m').not.toBeNull();
        return y!;
      });
      expect(Math.abs(levels[0] - toe)).toBeLessThan(.2);
      expect(levels[4] - toe).toBeGreaterThan(1.4);
      for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]);

      // The deck should ease out of the shared grade over the whole approach.
      const heightAt = (s: number) => {
        const { x, z } = line.at(s);
        const y = deck.deckAt(x, z, run);
        expect(y).not.toBeNull();
        return y!;
      };
      for (let s = 30; s < 64; s += 2) {
        expect((heightAt(s + 2) - heightAt(s)) / 2, `grade at ${s} m`).toBeLessThan(.14);
      }
      // Centerline crossings of the mapped BeltLine at the two decks.
      const trail = line.at(run.sub === 'link' ? 41.72 : 48.77);
      expect(deck.deckAt(trail.x, trail.z, run)! - ground(trail.x, trail.z)!).toBeGreaterThan(3.5);
    }
  } finally {
    deck.dispose();
    surface.geometry.dispose();
  }
});
