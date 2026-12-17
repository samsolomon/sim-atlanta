import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { segDist, type P2 } from '../vignette/geom';
import type { TerrainCity, TransportRun } from './transport-data';
import { lowerService, roadOnSlab, slabAt } from './slab';
import slabData from '../city/fixtures/gulch-slab.json';
import { garageLinks, gulchHolds, gulchInterval, gulchJunctions, gulchPieces, gulchSections, lowerStreets, mitchellUnderpass } from '../../scripts/gulch-sections';

const contains = (pts: P2[], at: P2) => pts.some(([x, z]) => x === at[0] && z === at[1]);
const distance = (pts: P2[], at: P2) => Math.min(...pts.slice(1).map((b, i) => segDist(...at, pts[i], b)));

it('uses directed intervals, rejecting an absent or ambiguous arm instead of choosing by array order', () => {
  const a: P2 = [1, 0], b: P2 = [2, 0];
  const run: TransportRun = { cls: 'service', kind: 'bridge', pts: [[0, 0], a, b, [3, 0]] };
  const other = { ...run, cls: 'footway' };
  expect(gulchInterval([other, run], 'service', a, b)).toEqual({ run, i: 1, j: 2 });
  expect(() => gulchInterval([run], 'service', b, a)).toThrow('0 matches');
  expect(() => gulchInterval([{ ...run, pts: [a, b, a, b] }], 'service', a, b)).toThrow('3 matches');
  expect(() => gulchInterval([run, { ...run }], 'service', a, b)).toThrow('2 matches');
});

it('keeps the upper junctions separate from the service and garage network', () => {
  const arms = Object.fromEntries(Object.keys(gulchJunctions).map(key => [key,
    Object.entries(gulchSections).filter(([, s]) => s.from === key || s.to === key).map(([name]) => name).sort(),
  ]));
  expect(arms).toEqual({
    arena: ['andrewYoung', 'arenaWest', 'centennialNorth'],
    arenaDrive: ['arenaEast', 'arenaWest', 'driveNorth'],
    mlkCentennial: ['centennialNorth', 'centennialSouth', 'mlkRail', 'mlkWest'],
    mlkRussell: ['mlkPlaza', 'mlkRail', 'russell'],
    mitchellRussell: ['mitchellEast', 'mitchellRail', 'russell'],
    mitchellTurner: ['mitchellEast', 'turnerSouth'],
    mlkTurner: ['mlkEast', 'mlkPlaza', 'turnerNorth', 'turnerSouth'],
  });
  const tie = gulchJunctions.arenaDrive;
  expect(slabAt(...tie.at)! + 323.8).toBeCloseTo(tie.height.navd88M, 1);
  expect(gulchJunctions.mlkTurner.height.source).toBe('inferred');
});

const source = resolve(__dirname, '../../public/data/scene/downtown/vignette.json');
describe.skipIf(!existsSync(source))('Gulch pins on staged downtown data', () => {
  // A skipped suite still runs its factory in Vitest.
  const read = (): TerrainCity => JSON.parse(readFileSync(source, 'utf8'));

  it('locates every section, approach, walk and crossing without modifying the source', () => {
    const roads = read().terrainTransport!.roads;
    const before = JSON.stringify(roads);
    for (const [name, section] of Object.entries(gulchSections)) {
      const pieces = gulchPieces(roads, section);
      expect(pieces.filter(p => p.run.kind === 'bridge'), name).toHaveLength(1);
      const axis = pieces.flatMap(({ run, i, j }) => run.pts.slice(i, j + 1));
      for (const [from, to] of section.walks) {
        const { run, i, j } = gulchInterval(roads, 'footway', from, to);
        expect(run.sub, name).not.toBe('crosswalk');
        expect(run.pts.slice(i, j + 1).some(p => distance(axis, p) < 15), name).toBe(true);
      }
      if ('crossing' in section) {
        const p = section.crossing;
        expect(contains(axis, p), name).toBe(true);
        expect(roads.filter(r => r.sub === 'crosswalk' && contains(r.pts, p)), name).toHaveLength(1);
      }
    }
    expect(JSON.stringify(roads)).toBe(before);
  });

  it('stops ownership at the State Farm tie and excludes the two unverified landings', () => {
    const roads = read().terrainTransport!.roads;
    const upper = Object.values(gulchSections).flatMap(s => [
      ...gulchPieces(roads, s), ...s.walks.map(([a, b]) => gulchInterval(roads, 'footway', a, b)),
    ]);
    const [north] = gulchPieces(roads, gulchSections.driveNorth);
    for (const [name, { cls, from, to }] of Object.entries(gulchHolds)) {
      const { run, i, j } = gulchInterval(roads, cls, from, to);
      expect(upper.some(p => p.run === run && p.i < j && p.j > i), name).toBe(false);
      if (name === 'driveSouth') {
        expect(run).toBe(north.run);
        expect(i).toBe(north.j);
        expect(contains(gulchPieces(roads, gulchSections.mlkRail)[0].run.pts, run.pts[j])).toBe(true);
      }
    }
  });

  it('keeps Centennial over Mitchell and the two lower streets under the slab approaches', () => {
    const city = read();
    const { upper, lower, at: crossing } = mitchellUnderpass;
    const [centennial] = gulchPieces(city.terrainTransport!.roads, gulchSections[upper]);
    const under = city.roads.find(r => r.name === lower && distance(r.pts, crossing) < .02)!;
    expect(under, lower).toBeDefined();
    expect(under.bridge).toBe(false);
    expect(centennial.run.kind).toBe('bridge');
    expect(distance(under.pts, crossing)).toBeLessThan(.02);
    expect(distance(centennial.run.pts, crossing)).toBeLessThan(.02);
    expect(under.pts.some(p => contains(centennial.run.pts, p))).toBe(false);

    const base = () => -15;
    const height = roadOnSlab({ sha256: slabData.gridSha256 }, base);
    for (const { name, at: point } of lowerStreets) {
      const road = city.roads.find(r => r.name === name && distance(r.pts, point) < .1)!;
      expect(road, name).toBeDefined();
      const [x, z] = point;
      expect(slabAt(x, z), name).not.toBeNull();
      expect(height(x, z, road), name).toBe(base());
    }
  });

  it('accounts for all six lower garage links even at shared arena vertices', () => {
    const roads = read().terrainTransport!.roads;
    const [arena] = gulchPieces(roads, gulchSections.arenaEast);
    const links = garageLinks.map(([a, b]) => {
      const { run } = gulchInterval(roads, 'service', a, b);
      expect([a, b].filter(p => contains(arena.run.pts, p))).toHaveLength(1);
      return run;
    });
    const upper = Object.values(gulchSections).flatMap(s => gulchPieces(roads, s));
    expect(upper.some(piece => links.includes(piece.run))).toBe(false);
    expect(new Set(links).size).toBe(6);
    expect(new Set(roads.filter(lowerService))).toEqual(new Set(links));
  });
});
