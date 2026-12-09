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
  // Surveyed north wall runs nearly east–west. These points are inside the two portals.
  for (const x of [2597,2606]) {
    for (const z of [-2006,-2000,-1991]) {
      expect(pointInRing(x,z,store.rings[0])).toBe(true);
      expect(pointInRing(x,z,cut.ring)).toBe(true);
      expect(ground.sampleScene(x,z)).toBeCloseTo(cut.floor(x,z),1);
    }
    expect(cut.floor(x,-1991)).toBeLessThan(cut.floor(x,-2006)-2);
  }
});
