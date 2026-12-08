import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Builder } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { breweryBuildings, breweryId, warehouseId } from './new-realm-brewing';
import { factoryBuildings, factoryFinish, factoryHeight, factoryId } from './telephone-factory';

const path = new URL('../../../pipeline/prototypes/square-board/east-s7/context.json', import.meta.url);
const buildings: VBuilding[] = JSON.parse(readFileSync(path, 'utf8')).buildings;

it('overrides only the four-storey block and keeps the brewery cut and its footing', () => {
  const cut = breweryBuildings(buildings);
  const rendered = factoryBuildings(cut);
  expect(rendered.filter((b, i) => b !== cut[i]).map(b => b.id)).toEqual([factoryId]);
  const warehouse = rendered.find(b => b.id === warehouseId)!;
  expect(warehouse.parts![0].rings[0].length).toBeGreaterThan(warehouse.rings[0].length);
  expect(factoryFinish(warehouseId)?.dressParts).toBe(true);
  expect(factoryFinish(breweryId)).toBeUndefined();
  expect(buildings.find(b => b.id === factoryId)?.h).toBe(9.1);
  expect(rendered.find(b => b.id === factoryId)?.h).toBe(factoryHeight);
});

it('raises the entrance tower above the four-storey roof and lights a subset of flats', () => {
  const body = new Builder(), windows = new Builder();
  const ring = buildings.find(b => b.id === factoryId)!.rings[0];
  factoryFinish(factoryId)!.drawRing!(body, ring, false, 0, factoryHeight, windows);
  expect(Math.max(...body.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(19);
  expect(windows.pos.length).toBeGreaterThan(0);
  expect(windows.pos.length).toBeLessThan(body.pos.length);
});
