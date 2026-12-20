import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { foundation } from '../terrain/model';
import { Builder, segDist, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { virginiaHillFinish, virginiaHillId } from './virginia-hill';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s5/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), new Uint8Array(read('ground.i16')).buffer);
const ground = (x: number, z: number) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M;
const context = JSON.parse(read('context.json').toString());
const site = context.buildings.find((b: VBuilding) => b.id === virginiaHillId);
const trail: P2[] = context.roads.find((r: { name: string }) => r.name === 'Atlanta Beltline Eastside Trail').pts;

it.each([false, true])('keeps both wings grounded and the trail clear (high=%s)', high => {
  const ring: P2[] = site.rings[0];
  expect(ring).toHaveLength(7);
  expect(site.h).toBe(35);
  const foot = foundation(site.rings, ground, 2.5)!;
  const body = new Builder(), lamps = new Builder(), finish = virginiaHillFinish(high, ground);
  finish.drawRing!(body, ring, false, foot, foot + site.h, lamps);
  finish.dressRoof!(body, ring, foot + site.h, lamps);
  const triangles = (body.vertices + lamps.vertices) / 3 + ring.length - 2;
  expect(triangles).toBeLessThanOrEqual(high ? 1650 : 420);
  expect(triangles).toBe(high ? 1642 : 418);
  expect(finish.officeWindows).toBeFalsy();
  // Single panes on Low, paired on High except at the lobby stack.
  // Exclude the always-lit front door when measuring residential occupancy.
  const share = (lamps.vertices / 6 - 1) / (high ? 304 : 160);
  expect(share).toBeGreaterThan(.30);
  expect(share).toBeLessThan(.40);
  for (const [x, z] of ring.filter((_, i) => i !== 5)) {
    expect(body.pos.some((v, i) => i % 3 === 0 && v === x && body.pos[i + 2] === z && body.pos[i + 1] < ground(x, z))).toBe(true);
  }
  for (const b of [body, lamps]) {
    expect(b.pos.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < b.pos.length; i += 3) {
      const [x, y, z] = b.pos.slice(i, i + 3);
      expect(Math.min(...trail.slice(1).map((end, j) => segDist(x, z, trail[j], end)))).toBeGreaterThan(14.5);
      if (b === lamps) expect(y).toBeGreaterThan(ground(x, z));
    }
  }
});
