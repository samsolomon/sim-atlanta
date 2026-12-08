import { readFileSync } from 'node:fs';
import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import type { VBuilding } from '../vignette/world';
import { createTwoUrbanLicks, twoUrbanLicksId } from './two-urban-licks';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s7/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const buildings: VBuilding[] = JSON.parse(read('context.json').toString()).buildings;
const site = buildings.find(b => b.id === twoUrbanLicksId)!;

it('keeps the mapped warehouse and removes the dining lamps when the tenancy is switched off', () => {
  const vacant = createTwoUrbanLicks(buildings, site, grid, false)!;
  const occupied = createTwoUrbanLicks(buildings, site, grid)!;
  expect(vacant.buildings).toEqual(buildings.filter(b => b !== site));
  expect(vacant.group.children).toHaveLength(1);
  expect(occupied.group.children).toHaveLength(2);
  const count = (mesh: Mesh) => mesh.geometry.getAttribute('position').count;
  expect(count(vacant.group.children[0] as Mesh)).toBeGreaterThan(36);
  expect(count(occupied.group.children[0] as Mesh)).toBeGreaterThan(count(vacant.group.children[0] as Mesh));
});
