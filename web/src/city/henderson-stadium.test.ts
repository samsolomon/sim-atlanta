import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { Builder } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { drawHendersonEquipment, hendersonFinish, hendersonId } from './henderson-stadium';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s5/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const ground = (x: number, z: number) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M;
const site: VBuilding = JSON.parse(read('context.json').toString()).buildings.find((b: VBuilding) => b.id === hendersonId);

it.each([false, true])('keeps both banks and six unlit towers outside the playing field (high=%s)', high => {
  expect(site.name).toBe('Eddie S. Henderson Stadium');
  const west = new Builder(), equipment = new Builder(), lights = new Builder();
  const finish = hendersonFinish(high, ground);
  expect(finish.replacesRoof).toBe(true);
  finish.drawRing!(west, site.rings[0], false, ground(1957, -2987), 0, lights);
  drawHendersonEquipment(equipment, ground, high);
  expect(lights.vertices).toBe(0);
  const grade = ground(1996, -2987);
  const towers = new Set<string>();
  let eastTop = -Infinity;
  for (const mesh of [west, equipment]) {
    expect(mesh.pos.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const [x, y, z] = mesh.pos.slice(i, i + 3);
      if (Math.abs(z + 2987) < 54) expect(Math.abs(x - 1996)).toBeGreaterThan(38);
      if (y > grade + 20) towers.add([x < 1996, Math.round((z + 2987) / 36)].join());
      if (x >= 2035 && x <= 2052) eastTop = Math.max(eastTop, y);
    }
  }
  expect(eastTop - grade).toBeCloseTo(8.4, 0);
  expect(Math.max(...west.pos.filter((_, i) => i % 3 === 1)) - grade).toBeCloseTo(13.5, 0);
  expect(towers.size).toBe(6);
  expect((west.vertices + equipment.vertices) / 3).toBeLessThanOrEqual(high ? 2400 : 720);
});
