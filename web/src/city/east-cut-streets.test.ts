import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import model from '../../../pipeline/prototypes/five-points-east-cut/model.json';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import type { TerrainCity, TransportRun } from '../terrain/transport-data';
import { cutPoint, cutSection } from './east-cut';
import { cutFloor, cutOpenings } from './east-cut-ground';
import { cutStreetGrade, excavation, seatCutStreets } from './east-cut-streets';

it('keeps the whole walk independent if just one interval has competing owners', () => {
  const walk: TransportRun = { kind: 'bridge', cls: 'footway', sub: 'sidewalk', pts: [cutPoint(10, 50), cutPoint(90, 50)] };
  const road = { cls: 'tertiary', name: 'Wall Street Southeast', bridge: false, tunnel: false,
    pts: [cutPoint(10, 58), cutPoint(90, 58)] };
  const city = { roads: [road, { ...road, name: 'Pryor Street Southwest', pts: [cutPoint(40, 42), cutPoint(50, 42)] }],
    terrainTransport: { version: 1, roads: [walk], rail: [] } } as TerrainCity;
  seatCutStreets(city);
  expect(walk.kind).toBe('bridge');
  city.roads.pop();
  seatCutStreets(city);
  expect(walk.kind).toBe('ground');
});

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json','ground.json','ground.i16'].every(file => existsSync(resolve(dir, file)));
const json = (name: string) => JSON.parse(readFileSync(resolve(dir, name), 'utf8'));

it.skipIf(!staged)('seats the two road spans and all five false arches, leaving unrelated decks alone', () => {
  const city: TerrainCity = json('vignette.json');
  const runs = city.terrainTransport!.roads;
  const before = runs.map(r => r.kind);
  seatCutStreets(city);
  const changed = runs.flatMap((r,i) => r.kind !== before[i] ? [i] : []);
  expect(changed).toEqual([204,206,244,245,247,250,251,252,253]);
  const lot = city.ground!.find(g => g.kind === 'parking' && g.rings[0].some(([x,z]) => Math.hypot(x-280.69,z-152.57) < 1));
  expect(lot).toBeDefined();
  for (const p of lot!.rings[0]) expect(cutSection(p)[1]).toBeGreaterThan(4.99);
});

for (const tier of ['low','high'] as const) it.skipIf(!staged)(tier + ' keeps the four-track cut clear and the parking level', () => {
  const bytes = Uint8Array.from(readFileSync(resolve(dir,'ground.i16'))).buffer;
  const grid = new GroundGrid(json('ground.json'), bytes);
  const outside = grid.sample(110, 95);
  cutStreetGrade(grid, bytes);
  expect(grid.sample(110, 95)).toBe(outside);
  const slots = cutOpenings(grid);
  expect(slots).toHaveLength(1);
  const terrain = new GroundSurface(grid, tier, slots);
  const top = excavation.grade - grid.manifest.vertical.sceneZeroNavd88M;
  for (const path of Object.values(model.tracks)) for (const [s,u] of path) {
    expect(terrain.sampleScene(...cutPoint(s,u))).toBeNull();
  }
  // Between X's last station and the running line ends used to be an island.
  for (let s = 96; s <= 105; s++) expect(terrain.sampleScene(...cutPoint(s,-9))).toBeNull();
  for (let s = 7; s <= 100; s += 3) {
    expect(terrain.sampleScene(...cutPoint(s, 3))).toBeCloseTo(top, 1);
    expect(terrain.sampleScene(...cutPoint(s, 6))).toBeCloseTo(top, 1);
  }
  const floor = cutFloor(grid);
  const pos = floor.geometry.getAttribute('position');
  // Both full-width beams clear a 7 m loading envelope over rail.
  const rail = model.illustrativeBedNavd88M + .13 - grid.manifest.vertical.sceneZeroNavd88M;
  for (const face of [excavation.pryor, excavation.central]) {
    const offsets = [];
    for (let i = 0; i < pos.count; i++) {
      const [s,u] = cutSection([pos.getX(i), pos.getZ(i)]);
      if (Math.abs(s - face) < .001 && Math.abs(pos.getY(i) - (top - .9)) < .001) {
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
