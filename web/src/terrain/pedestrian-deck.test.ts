import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { auburnTransport } from '../city/sweet-auburn-transport';
import { Line } from '../vignette/geom';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import { createSurfaceTransport } from './transport';

it.each(['high', 'low'] as const)('draws the Park Drive bridge tread across its full width on %s', quality => {
  const dir = new URL('../../../pipeline/prototypes/square-board/east-s4/', import.meta.url);
  const read = (file: string) => readFileSync(new URL(file, dir));
  const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
  const city = auburnTransport(JSON.parse(read('context.json').toString()));
  const run = city.terrainTransport!.roads.find(r => r.kind === 'bridge' && r.name === 'Park Drive Northeast')!;
  const ground = new GroundSurface(grid, quality);
  const walls = globalThis as { __wallRuns?: { cls: string; pts: number[][] }[] };
  const saved = walls.__wallRuns;
  walls.__wallRuns = [];
  const transport = createSurfaceTransport(city, grid, ground.sampleScene.bind(ground));
  try {
    const line = new Line(run.pts), mid = line.at(line.length / 2);
    const height = transport.deckAt(mid.x, mid.z, run)!;
    expect(height).not.toBeNull();
    for (const offset of [-6, -4, 4, 6]) {
      expect(transport.deckAt(mid.x + offset * mid.nx, mid.z + offset * mid.nz, run)).toBeCloseTo(height, 1);
    }
    const onSpan = walls.__wallRuns!.filter(w => w.pts.some(([x, z]) => x > 1850 && x < 1955 && z > -3620 && z < -3580));
    expect(onSpan.map(w => w.cls)).toEqual(['pedestrian', 'pedestrian']);
  } finally {
    walls.__wallRuns = saved;
    transport.dispose();
    ground.geometry.dispose();
  }
});
