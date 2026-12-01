import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import railRows from './fixtures/midtown-rail.json';

// The square board's north band (z -1700 to -1300) once drew no track at all: its patch has no
// rail, and the Midtown fixture had no row for it, so the CSX and NS mains stopped at both seams
// (the 2026-11-27 Gulch tracks investigation, S12). pipeline/scripts/midtown_rail.py bakes it.
type Run = { cls: string; kind: string; pts: [number, number][] };
const band = (railRows as unknown as Record<string, Run[]>)['north-band'];
const ends = (runs: Run[], z: number) => runs.filter(r => r.cls === 'standard_gauge')
  .flatMap(r => [r.pts[0], r.pts.at(-1)!]).filter(p => p[1] === z).map(p => p[0]).sort((a, b) => a - b);
const downtown = new URL('../../public/data/scene/downtown/vignette.json', import.meta.url);

describe('north band rail', () => {
  it('draws standard-gauge track only (its MARTA is the North Line guideway)', () => {
    expect(band.length).toBeGreaterThan(0);
    expect(new Set(band.map(r => r.cls))).toEqual(new Set(['standard_gauge']));
  });

  it('meets Midtown South at z = -1700, track for track', () => {
    const north = ends(band, -1700);
    expect(north).toEqual(ends((railRows as unknown as Record<string, Run[]>)['midtown-south'], -1700));
    expect(north).toHaveLength(8);
  });

  it.skipIf(!existsSync(downtown))('meets downtown at z = -1300, track for track', () => {
    const rail = (JSON.parse(readFileSync(downtown, 'utf8')) as { terrainTransport: { rail: Run[] } }).terrainTransport.rail;
    const south = ends(band, -1300);
    expect(south).toEqual(ends(rail, -1300));
    expect(south).toEqual([-626.39, -624.83, -617.9, -613.89, -609.88, -605.24, -601.42]);
  });
});
