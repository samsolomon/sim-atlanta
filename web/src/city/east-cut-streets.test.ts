import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import model from '../../../pipeline/prototypes/five-points-east-cut/model.json';
import { groundAudit, CITY_COLORS } from '../terrain/ground-audit';
import { roadLint } from '../terrain/road-lint';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import type { TerrainCity } from '../terrain/transport-data';
import { fivePointsSections } from '../terrain/five-points-sections';
import { createSurfaceTransport, type BakedTransport } from '../terrain/transport';
import { Line } from '../vignette/geom';
import { cutPoint, cutSection, excavation } from '../terrain/five-points-frame';
import { prepareEastCut } from './east-cut';
import { cityRoadHeight } from './road-height';
import { cutFloor, cutOpenings } from './east-cut-ground';
import { cutStreetGrade, setBackParking } from './east-cut-streets';

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'ground.json', 'ground.i16'].every((file) => existsSync(resolve(dir, file)));
const json = (name: string) => JSON.parse(readFileSync(resolve(dir, name), 'utf8'));

it.skipIf(!staged)('seats the two road spans and all five false arches, leaving unrelated decks alone', () => {
  const city: TerrainCity = json('vignette.json');
  const runs = city.terrainTransport!.roads;
  const { owners } = fivePointsSections(runs);
  const changed = runs.flatMap((r, i) => (owners.includes(r) ? [i] : []));
  expect(changed).toEqual([204, 206, 244, 245, 247, 250, 251, 252, 253]);
  expect(() => fivePointsSections([...runs, runs[204]])).toThrow('2 matches');
  const lot = city.ground!.find(
    (g) => g.kind === 'parking' && g.rings[0].some(([x, z]) => x === 227.17 && z === 166.28),
  );
  setBackParking(city);
  expect(lot).toBeDefined();
  for (const p of lot!.rings[0]) expect(cutSection(p)[1]).toBeGreaterThan(4.99);
});

for (const tier of ['low', 'high'] as const)
  it.skipIf(!staged)(tier + ' keeps the four-track cut clear and the parking level', () => {
    const bytes = Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer;
    const grid = new GroundGrid(json('ground.json'), bytes);
    const outside = grid.sample(110, 95);
    cutStreetGrade(grid, bytes);
    expect(grid.sample(110, 95)).toBe(outside);
    const slots = cutOpenings(grid);
    expect(slots).toHaveLength(1);
    const terrain = new GroundSurface(grid, tier, slots);
    const top = excavation.grade - grid.manifest.vertical.sceneZeroNavd88M;
    for (const path of Object.values(model.tracks))
      for (const [s, u] of path) {
        expect(terrain.sampleScene(...cutPoint(s, u))).toBeNull();
      }
    // Between X's last station and the running line ends used to be an island.
    for (let s = 96; s <= 105; s++) expect(terrain.sampleScene(...cutPoint(s, -9))).toBeNull();
    for (let s = 7; s <= 100; s += 3) {
      expect(terrain.sampleScene(...cutPoint(s, 3))).toBeCloseTo(top, 1);
      expect(terrain.sampleScene(...cutPoint(s, 6))).toBeCloseTo(top, 1);
    }
    const city: TerrainCity = json('vignette.json');
    const cut = prepareEastCut(json('../../ga/routes.json'), json('scene.json'), grid, city.terrainTransport!.rail)!;
    const ground = (x: number, z: number) => terrain.sampleScene(x, z);
    const roads = city.terrainTransport!.roads;
    let bake!: BakedTransport;
    createSurfaceTransport(city, grid, ground, cut, undefined, { record: (data) => (bake = data) }).dispose();
    const built = createSurfaceTransport(city, grid, ground, cut, undefined, { replay: bake });
    for (const run of [...fivePointsSections(roads).owners, roads[249]]) {
      const line = new Line(run.pts);
      let last: number | undefined;
      for (let j = 0; j <= Math.ceil(line.length * 2); j++) {
        const { x, z } = line.at(j / 2);
        const y = built.deckAt(x, z, run);
        const label = roads.indexOf(run) + ' at ' + j / 2;
        expect(y, label).not.toBeNull();
        expect(y!, label).toBeLessThan(top + 1);
        expect(y!, label).toBeGreaterThan(top - 2.5);
        if (last !== undefined) expect(Math.abs(y! - last), label).toBeLessThan(0.17);
        last = y!;
      }
    }
    for (const [road, walk] of [
      [206, 204],
      [247, 250],
      [247, 251],
    ]) {
      for (const p of roads[walk].pts)
        expect(built.deckAt(...p, roads[road])).toBeCloseTo(built.deckAt(...p, roads[walk])!, 3);
    }
    const height = cityRoadHeight(city, ground, built.deckAt, true);
    // Road order can vary between staged extracts. Pin each directed way
    // independently of its array index, including Wall's shared start.
    for (const [x0, z0, x1, z1, index, s, u] of [
      [196.17, 68.38, 63.76, 266.46, 206, -12, 30],
      [161.23, 344.75, 298.3, 149.74, 247, 115, 23],
      [196.17, 68.38, 298.3, 149.74, 245, 55, 60.6],
    ]) {
      const matches = city.roads.filter(
        (r) => r.pts[0][0] === x0 && r.pts[0][1] === z0 && r.pts.at(-1)![0] === x1 && r.pts.at(-1)![1] === z1,
      );
      expect(matches, 'road for D' + index).toHaveLength(1);
      const [source] = matches;
      const p = cutPoint(s, u);
      const y = built.deckAt(...p, roads[index]);
      expect(y).not.toBeNull();
      expect(height(...p, source), 'road for D' + index).toBe(y);
      expect(height(...p, { ...source, bridge: false, pts: [p, cutPoint(s + 1, u)] })).toBe(ground(...p));
    }
    // Include the service entrance and both retained sidewalk caps.
    const bounds = { minX: 120, maxX: 350, minZ: 35, maxZ: 260 };
    terrain.carve(
      built.cutting.filter((y) =>
        y.ring.every(([x, z]) => x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ),
      ),
    );
    // The shared section ends at the two retained caps (u ≈ 76).
    // Avoid counting the separate uphill block at u ≈ 102.
    const terrainAt = (x: number, z: number) => (cutSection([x, z])[1] <= 80 ? ground(x, z) : null);
    const boards = [{ id: 'cut', terrain: [], terrainAt, bounds }];
    expect(roadLint(built.group, boards).boards.cut).toMatchObject({ stackedRoadM2: 0, stackedWalkM2: 0, openM: 0 });
    expect(groundAudit(built.group, boards, { colors: CITY_COLORS, layer: () => 'streets' }).penetrating).toBe(0);
    built.dispose();
    const floor = cutFloor(grid);
    const pos = floor.geometry.getAttribute('position');
    // Both full-width beams clear a 7 m loading envelope over rail.
    const rail = model.illustrativeBedNavd88M + 0.13 - grid.manifest.vertical.sceneZeroNavd88M;
    for (const face of [excavation.pryor, excavation.central]) {
      const offsets = [];
      for (let i = 0; i < pos.count; i++) {
        const [s, u] = cutSection([pos.getX(i), pos.getZ(i)]);
        if (Math.abs(s - face) < 0.001 && Math.abs(pos.getY(i) - (top - 0.9)) < 0.001) {
          expect(pos.getY(i) - rail).toBeGreaterThan(7);
          offsets.push(u);
        }
      }
      expect(Math.max(...offsets) - Math.min(...offsets)).toBeGreaterThan(21);
    }
    floor.geometry.dispose();
    floor.material.dispose();
    terrain.geometry.dispose();
  });
