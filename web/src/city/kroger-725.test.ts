import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { pointInRing } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { groceryId, groceryMass, groceryRampCut } from './kroger-725';

it('keeps both Ponce-side parking lanes below the retail roof and clear of the S6 ground', () => {
  const source = new URL('../../../pipeline/prototypes/square-board/east-s6/', import.meta.url);
  const read = (name: string) => readFileSync(new URL(name,source));
  const buildings: VBuilding[] = JSON.parse(read('context.json').toString()).buildings;
  const store = groceryMass(buildings.find(b => b.id === groceryId)!);
  expect(store.h).toBeLessThan(12);
  const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
  const ground = new GroundSurface(grid,'high');
  const [cut] = groceryRampCut(buildings);
  ground.carve([cut]);
  const office = buildings.find(b => b.id === "osm:way:741961703")!;
  for (const [front, back] of [[0,3],[1,2]]) {
    const [x0,z0] = cut.ring[front], [x1,z1] = cut.ring[back];
    for (let step=1; step<=20; step++) {
      const x = x0 + (x1-x0)*step/20, z = z0 + (z1-z0)*step/20;
      expect(pointInRing(x,z,office.rings[0])).toBe(false);
      expect(pointInRing(x,z,store.rings[0])).toBe(true);
    }
  }
  // Surveyed north wall runs nearly east–west. These points are inside the two portals.
  for (const x of [2599,2607]) {
    for (const z of [-2006,-2000,-1991]) {
      expect(pointInRing(x,z,store.rings[0])).toBe(true);
      expect(pointInRing(x,z,cut.ring)).toBe(true);
      expect(ground.sampleScene(x,z)).toBeCloseTo(cut.floor(x,z),1);
    }
    expect(cut.floor(x,-1991)).toBeLessThan(cut.floor(x,-2006)-2);
  }
});
