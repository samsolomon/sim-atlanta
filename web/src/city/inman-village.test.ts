import { readFileSync } from 'node:fs';
import type { Mesh } from 'three';
import { expect, it } from 'vitest';
import type { P2 } from '../vignette/geom';
import { World, type VBuilding } from '../vignette/world';
import { inmanBuildings, inmanFinish } from './inman-village';
import { steelId } from './north-highland-steel';
import { loftsId } from './ipv-lofts';
import { outsideRings } from './skin-kit';

const file = new URL('../../../pipeline/prototypes/square-board/east-s8/context.json', import.meta.url);
const buildings: VBuilding[] = JSON.parse(readFileSync(file, 'utf8')).buildings;
// The street falls about 4 m north-east along N Highland.
const ground = (x: number) => -27 - Math.min(4.3, Math.max(0, (x - 2907) / 23));

function draw(id: string, quality: 'low' | 'high') {
  const world = new World({
    bounds: { minX: 2700, maxX: 3100, minZ: -1100, maxZ: -700 },
    buildings: inmanBuildings(buildings.filter(b => b.id === id)), roads: [], rail: [], ground: [],
  }, null, { terrain: 'flat', clumps: 1, lightMapMax: 256 });
  world.buildBuildings(() => -33, 8, inmanFinish(quality === 'high', ground), quality);
  return (world.group.children[0] as Mesh).geometry;
}

it.each([steelId, loftsId])('keeps %s on its footprint, lit in the existing building draw', id => {
  const rings = buildings.find(b => b.id === id)!.rings as P2[][];
  const [high, low] = (['high', 'low'] as const).map(q => draw(id, q));
  const position = high.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    expect(Number.isFinite(x + y + z)).toBe(true);
    // Balconies, awnings and the blade sign may stand out over the pavement. The loft
    // building also carries the pond's kerb, east of z -840.
    // Its bridge terrace and name pylon also span the open corner recess.
    const recess = id === loftsId && x < 2942 && z > -885 && z < -867;
    if (!(id === loftsId && x > 2980 && z > -840)) expect(outsideRings(rings, x, z)).toBeLessThan(recess ? 6.5 : 3.2);
    expect(y).toBeLessThan(-33 + 24);
  }
  const styles = new Set(Array.from(high.getAttribute('aStyle').array));
  expect(styles).toContain(-2);
  expect(styles).toContain(-5);
  expect(low.getAttribute('position').count).toBeLessThan(position.count * .75);
  expect(position.count).toBeLessThan(30_000);
  console.log(id, { high: position.count, low: low.getAttribute('position').count });
});
