import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Builder } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import { gardenFinish } from './botanical-garden';

const row = new URL('../../../pipeline/prototypes/square-board/midtown-upper/context.json', import.meta.url);
const buildings: VBuilding[] = JSON.parse(readFileSync(row, 'utf8')).buildings;

it('dresses only Fuqua, keeping the clerestory and fanlight on Low', () => {
  const counts = [false, true].map(high => {
    const select = gardenFinish(high);
    const matched = buildings.filter(select);
    expect(matched.map(b => b.id)).toEqual(['osm:way:185621177']);
    const b = matched[0], finish = select(b)!;
    expect(finish.snowFrom?.(-25)).toBe(-25);
    const body = new Builder(), lamps = new Builder();
    finish.drawRing!(body, b.rings[0], false, 0, finish.fallbackHeight!, lamps);
    expect(lamps.pos.length).toBeGreaterThan(0);
    expect(body.pos.every(Number.isFinite)).toBe(true);
    const heights = body.pos.filter((_, i) => i % 3 === 1);
    expect(Math.max(...heights)).toBe(22);
    expect(heights).toContain(12.5);
    return (body.pos.length + lamps.pos.length) / 9;
  });
  expect(counts[0]).toBeLessThan(1500);
  expect(counts[1]).toBeGreaterThan(counts[0]);
});
