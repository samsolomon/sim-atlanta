import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { pierObstacles } from '../terrain/pier-clearance';
import { GroundSurface } from '../terrain/surface';
import { Builder, segDist, type P2 } from '../vignette/geom';
import type { VRoad } from '../vignette/world';
import { drawEastFarDecks } from './east-far-rail';
import fixture from './fixtures/hulsey-rail.json';
import { drawHulseyGuideway } from './hulsey-yard';
import type { PlaceholderAreaData } from './placeholder-data';
import { placeholderGroundAt } from './placeholder';

const rows = ['east-s10', 'east-s9'] as const;
type Row = (typeof rows)[number];
const source = (row: Row, file: string) =>
  readFileSync(new URL(`../../../pipeline/prototypes/square-board/${row}/${file}`, import.meta.url));
const load = (row: Row) => {
  const manifest = JSON.parse(source(row, 'ground.json').toString());
  const grid = new GroundGrid(manifest, Uint8Array.from(source(row, 'ground.i16')).buffer);
  const city = JSON.parse(source(row, 'context.json').toString()) as { roads: VRoad[] };
  return { grid, city, bounds: manifest.bounds, zero: manifest.vertical.sceneZeroNavd88M as number };
};

type Face = number[][];
type Pier = { x: number; z: number; foot: number; top: number };
/** The columns among a builder's quads: their own colour, four faces each. */
function columns(draw: (batch: Pick<Builder, 'quad'>) => void): Pier[] {
  const faces: Face[] = [];
  draw({ quad(a, b, c, d, colour) { if (colour === '#9c978d') faces.push([a, b, c, d]); } });
  expect(faces.length % 4).toBe(0);
  return Array.from({ length: faces.length / 4 }, (_, i) => {
    const points = faces.slice(i * 4, i * 4 + 4).flat();
    const mid = (k: number) => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2;
    return { x: mid(0), z: mid(2), foot: Math.min(...points.map(p => p[1])), top: Math.max(...points.map(p => p[1])) };
  });
}

function built(row: Row, quality: 'high' | 'low') {
  const { grid, city, bounds, zero } = load(row);
  const surface = new GroundSurface(grid, quality);
  const ground = (x: number, z: number) => surface.sampleScene(x, z);
  const piers = columns(batch => {
    const builder = new Builder(), draw = builder.quad.bind(builder);
    builder.quad = (...quad) => { batch.quad(...quad); draw(...quad); };
    drawHulseyGuideway(builder, row, { bounds, roads: city.roads }, zero, ground, quality === 'high');
  });
  surface.geometry.dispose();
  return { piers, ground: piers.map(({ x, z }) => ground(x, z)!) };
}

/** The far form's 40 m ground, sampled from the same grid. */
function far(row: Row) {
  const { grid, bounds, zero } = load(row);
  const surface = new GroundSurface(grid, 'low');
  const step = 40, cols = Math.ceil((bounds.maxX - bounds.minX) / step) + 1;
  const lines = Math.ceil((bounds.maxZ - bounds.minZ) / step) + 1;
  const ground = Int16Array.from({ length: cols * lines }, (_, i) => Math.round(10 * surface.sampleScene(
    Math.min(bounds.minX + (i % cols) * step, bounds.maxX),
    Math.min(bounds.minZ + Math.floor(i / cols) * step, bounds.maxZ))!));
  surface.geometry.dispose();
  const data = { area: { id: row, bounds, ground: { step, cols, rows: lines } }, ground } as unknown as PlaceholderAreaData;
  const piers = columns(batch => drawEastFarDecks(batch, { bounds } as Parameters<typeof drawEastFarDecks>[1], data, [], zero));
  return { piers, ground: piers.map(({ x, z }) => placeholderGroundAt(data, x, z)!) };
}

describe('the Hulsey MARTA viaduct columns', () => {
  const forms = {
    high: rows.map(row => built(row, 'high')), low: rows.map(row => built(row, 'low')), far: rows.map(far),
  };
  const plan = (form: keyof typeof forms) => forms[form].flatMap(r => r.piers)
    .map(({ x, z }): P2 => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]).sort((a, b) => a[0] - b[0]);

  it('run on across the row line, with no column doubled or missing', () => {
    const line = plan('high');
    // King Memorial's last column stands about 26 m west of the first.
    expect(line[0][0]).toBeLessThan(1807);
    expect(line.at(-1)![0]).toBeGreaterThan(2970);
    for (let i = 1; i < line.length; i++) {
      const span = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      // 26 m, with longer spans over Boulevard and Krog and nothing bunched beside them.
      expect(span).toBeGreaterThan(25);
      expect(span).toBeLessThan(43);
    }
    for (const row of forms.high) expect(row.piers.length).toBeGreaterThan(0);
  });

  it('stand in the same places built, on both tiers, and far', () => {
    expect(plan('high')).toHaveLength(46);
    expect(plan('low')).toEqual(plan('high'));
    expect(plan('far')).toEqual(plan('high'));
  });

  it('stand under both track decks', () => {
    const decks = rows.flatMap(row => fixture[row].filter(run => run.kind === 'bridge'));
    for (const [x, z] of plan('high')) {
      // West of the first mapped vertex the two decks are King Memorial's one slab.
      if (x < 1920) continue;
      for (const eastbound of [true, false]) {
        const distances = decks.filter(({ pts }) => (pts[0][0] < pts.at(-1)![0]) === eastbound)
          .flatMap(({ pts }) => pts.slice(1).map((b, i) => segDist(x, z, pts[i] as P2, b as P2)));
        // The decks' axes are up to 4.8 m apart; a 1.6 m column then still reaches 0.45 m under each.
        expect(Math.min(...distances)).toBeLessThan(2.45);
      }
    }
  });

  it('stand clear of every street and freight track', () => {
    // Paths are left out: along DeKalb the columns take the sidewalk's edge.
    const roads = rows.flatMap(row => load(row).city.roads).filter(road => road.cls !== 'footway' && road.cls !== 'steps');
    const rail = rows.flatMap(row => fixture[row].filter(run => run.cls === 'standard_gauge'));
    const clear = pierObstacles(roads, x => Math.abs(x - 2566) < 17, rail as unknown as Parameters<typeof pierObstacles>[2]);
    expect(plan('high').filter(([x, z]) => !clear(x, z, 1, 0, .8, .8))).toEqual([]);
  });

  it.each(['high', 'low', 'far'] as const)('reach from their ground to the deck, %s', form => {
    for (const { piers, ground } of forms[form]) {
      piers.forEach(({ x, foot, top }, i) => {
        expect(foot).toBeLessThan(ground[i]);
        // NAVD88 deck crown: 322.42 at x 1800, 317.95 at 2950; the slab is 1.15 m deep.
        if (x > 1800 && x < 2940) expect(top - foot).toBeGreaterThan(1.5);
      });
    }
  });
});
