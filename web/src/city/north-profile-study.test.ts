import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { runSync } from '../core/slice';
import type { RowRailRun } from '../model/types';
import { splitRowRail } from '../square-board/row-rail';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { Line } from '../vignette/geom';
import { nearestOnLine } from './line-distance';
import { ARMOUR_LEAD_ID, armourLead, extensions, studyRailsSteps } from './north-profile-study';

const r16 = new URL('../../../pipeline/prototypes/square-board/r16/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, r16));
const main = extensions.find(profile => profile.track === 'NR')!;

it('mounts the mapped Armour yard lead with MARTA only, at the eastern main switch', () => {
  const runs: RowRailRun[] = JSON.parse(read('context.json').toString()).terrainTransport.rail;
  const source = runs.find(run => run.id === ARMOUR_LEAD_ID)!;
  const lead = armourLead(() => -63);
  expect(source.mode).toBe('heavy_rail');
  expect(lead.line.pts).toEqual(source.pts);
  const start = lead.line.at(0);
  const joint = nearestOnLine(main.line, start.x, start.z);
  expect(joint.d).toBeLessThan(.02);
  expect(lead.at(0)).toBeCloseTo(main.at(joint.s), 8);
  const { visible, legacy } = splitRowRail('r16', runs);
  expect(visible.some(run => run.id === ARMOUR_LEAD_ID)).toBe(false);
  expect(legacy).toHaveLength(0);
  for (const freight of runs.filter(run => run.mode === 'freight')) {
    const line = new Line(freight.pts);
    for (let s = 0; s <= lead.line.length; s += .5) {
      const { x, z } = lead.line.at(s);
      expect(nearestOnLine(line, x, z).d).toBeGreaterThan(4.2);
    }
  }
});

it.each(['low', 'high'] as const)('clears the full NR ballast and both ends of every tie at Armour Yard on %s', quality => {
  const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
  const surface = new GroundSurface(grid, quality);
  const terrainAt = surface.sampleScene.bind(surface);
  const lead = armourLead((x, z) => grid.sample(x, z)! - grid.manifest.vertical.sceneZeroNavd88M);
  const rim = grid.manifest.bounds.minZ;
  // The outer skirt keeps the uncarved surface's edge heights. Check the
  // crossing point across the width of each rail against that original rim.
  for (const profile of [main, lead]) {
    const end = profile.line.at(profile.line.length), rail = profile.at(profile.line.length) + .07;
    for (const offset of [-.7625, -.7175, -.6725, .6725, .7175, .7625]) {
      const along = (rim - end.z - end.nz * offset) / end.dz;
      const x = end.x + end.nx * offset + end.dx * along;
      const skirt = terrainAt(x, rim);
      expect(skirt, `skirt at x=${x}`).not.toBeNull();
      expect(rail - skirt!, `skirt at x=${x}`).toBeGreaterThan(.01);
    }
  }
  const rail = runSync(studyRailsSteps({ grid, terrainAt, carveSteps: surface.carveSteps.bind(surface) }, quality));
  try {
    let minimum = Infinity, testPoint = "";
    // Walk both rails, the sleeper ends, and the full width of the ballast.
    // The step also catches ground poking through between sleeper centres.
    for (let s = 970; s <= main.line.length; s += .25) {
      const { x, z, nx, nz } = main.line.at(s);
      for (const offset of [-1.55, -1.28, -.7175, 0, .7175, 1.28, 1.55]) {
        const xx = x + nx * offset, zz = z + nz * offset;
        if (zz < grid.manifest.bounds.minZ) continue;
        const ground = terrainAt(xx, zz);
        expect(ground, `station ${s}, offset ${offset}`).not.toBeNull();
        const clearance = main.at(s) - ground!;
        if (clearance < minimum) { minimum = clearance; testPoint = `${s} ${offset} at ${xx}/${zz}`; }
      }
    }
    expect(minimum, testPoint).toBeGreaterThan(.01);
    for (let s = 1.5; s <= lead.line.length; s += .5) {
      const { x, z, nx, nz } = lead.line.at(s);
      for (const offset of [-.7175, .7175]) {
        const xx = x + nx * offset, zz = z + nz * offset;
        if (zz < grid.manifest.bounds.minZ) continue;
        const ground = terrainAt(xx, zz);
        expect(ground, `lead station ${s}, offset ${offset}`).not.toBeNull();
        expect(lead.at(s) + .07 - ground!, `lead station ${s}, offset ${offset}`).toBeGreaterThan(.01);
      }
    }
  } finally {
    rail.geometry.dispose();
    rail.material.dispose();
    surface.geometry.dispose();
  }
}, 30000);
