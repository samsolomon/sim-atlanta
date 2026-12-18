import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cityRoadHeight } from '../city/road-height';
import { Line, type P2 } from '../vignette/geom';
import { GroundGrid } from './grid';
import { ARENA_PLANE_M, gulchArms, gulchMast, underSouthRamp, underSouthWalk } from './gulch-arms';
import { gulchHolds, gulchInterval, gulchJunctions, gulchPieces, gulchSections, mitchellUnderpass } from './gulch-sections';
import { slabAt } from './slab';
import { GroundSurface } from './surface';
import { createSurfaceTransport, type BakedTransport } from './transport';
import type { TerrainCity } from './transport-data';

const dir = new URL('../../public/data/scene/downtown/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const staged = ['ground.json', 'ground.i16', 'vignette.json'].every((name) => existsSync(new URL(name, dir)));

it('keeps ground scenery and signal poles clear of the upper travel lanes', () => {
  expect(underSouthWalk(-662.5, -33.5)).toBe(true);
  expect(underSouthWalk(-640.5, 32.5)).toBe(false);
  expect(underSouthRamp(-655, 39)).toBe(true);
  expect(underSouthRamp(...mitchellUnderpass.at)).toBe(true);
  expect(underSouthRamp(-640, 11)).toBe(false);
  expect(gulchMast('-802,-17', 1, 0)).toBeUndefined();
  const [x, z] = gulchJunctions.mlkCentennial.at;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const [a, b] = gulchMast('-647,-71', dx, dz)!;
    expect((b - z) * dx - (a - x) * dz).toBeGreaterThan(10);
    expect((a - x) * dx + (b - z) * dz).toBeLessThan(-10);
  }
});

it.skipIf(!staged).each(['low', 'high'] as const)(
  'joins the Gulch arms and carries both landings in the %s bake',
  (quality) => {
    const city: TerrainCity = JSON.parse(read('vignette.json').toString());
    const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
    const surface = new GroundSurface(grid, quality);
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const zero = grid.manifest.vertical.sceneZeroNavd88M;
    const roads = city.terrainTransport!.roads;
    const arms = gulchArms(roads)!;
    let bake!: BakedTransport;
    const built = createSurfaceTransport(city, grid, ground, undefined, undefined, { record: (data) => (bake = data) });
    built.dispose();
    // The 18 cm centre stripe must span the last quad to Centennial's
    // ground paint. Leave the last quad at the Mangum fork unmarked.
    const { pos } = bake.meshes.find((mesh) => mesh.name === 'Decks and embedded rails')!;
    function paintFaces([x, z]: P2, [endX, endZ]: P2) {
      let faces = 0;
      for (let i = 0; i < pos.length; i += 9) {
        const near = (j: number, a: number, b: number) => Math.hypot(pos[j] - a, pos[j + 2] - b) < 0.1;
        if (!near(i, x, z)) continue;
        if ([i + 3, i + 6].some((j) => near(j, endX, endZ))) faces++;
      }
      return faces;
    }
    expect(paintFaces([-661.5, 41], [-662.75, 54])).toBe(2);
    expect(paintFaces([-786.5, -29.25], [-801.3, -16.55])).toBe(0);
    const t = createSurfaceTransport(city, grid, ground, undefined, undefined, { replay: bake });
    try {
      const height = cityRoadHeight(city, ground, t.deckAt);
      for (const key of ['mlkCentennial', 'arena'] as const) {
        const node = gulchJunctions[key];
        for (const section of Object.values(gulchSections)) {
          if (section.from !== key && section.to !== key) continue;
          const run = gulchPieces(roads, section)[0].run;
          expect(t.deckAt(...node.at, run), String(node.at)).toBeCloseTo(
            (key === 'arena' ? ARENA_PLANE_M : node.height.navd88M) - zero,
            2,
          );
        }
      }
      const south = gulchPieces(roads, gulchSections.centennialSouth)[0].run;
      const bridge = t.deckAt(...mitchellUnderpass.at, south)!;
      expect(bridge + zero).toBeCloseTo(325.6, 1);
      expect(bridge - ground(...mitchellUnderpass.at)!).toBeGreaterThan(6);
      for (const section of [gulchSections.centennialSouth, gulchSections.mlkWest]) {
        const [{ run: deck }, { run: approach }] = gulchPieces(roads, section);
        const join = approach.pts[0];
        expect(t.deckAt(...join, deck)).toBeCloseTo(t.deckAt(...join, approach)!, 3);
        const source = city.roads.find(
          (r) => r.cls === deck.cls && r.pts.some(([x, z]) => Math.hypot(x - join[0], z - join[1]) < 0.02),
        )!;
        const line = new Line(approach.pts);
        const gaps: number[] = [];
        let last = height(...join, source)!;
        for (let s = 0.5; s < line.length; s += 0.5) {
          const p = line.at(s),
            h = height(p.x, p.z, source);
          if (h === null || Math.abs(h - last) > 0.17) gaps.push(s);
          last = h!;
        }
        expect.soft(gaps, source.name ?? deck.cls).toEqual([]);
      }
      for (const hold of Object.values(gulchHolds)) {
        const { run } = gulchInterval(roads, hold.cls, hold.from, hold.to);
        expect(arms.owners.has(run)).toBe(false);
      }
      const missing: string[] = [];
      for (const walk of arms.walks) {
        expect(bake.attached).toContain(roads.indexOf(walk));
        if (walk.kind === 'ground') continue;
        const line = new Line(walk.pts);
        for (let s = 0; s <= line.length; s += 1) {
          const { x, z } = line.at(s);
          if (t.deckAt(x, z, walk) === null && slabAt(x, z) === null) {
            missing.push(walk.pts[0] + ' near ' + [x, z].map(Math.round));
            break;
          }
        }
      }
      expect.soft(missing).toEqual([]);
      // Preserve the north walk beyond the Russell boundary.
      const [a, c] = gulchSections.mlkRail.walks[1] as [P2, P2];
      expect(t.deckAt(-391.36, -34, gulchInterval(roads, 'footway', a, c).run)).not.toBeNull();
    } finally {
      t.dispose();
      surface.geometry.dispose();
    }
  },
  30000,
);
