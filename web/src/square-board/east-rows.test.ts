/**
 * The committed data of the east strip's first row, S6 (docs/east-extension-plan.md §4), a
 * white-floor row beside Midtown south that City loads under ?east=1.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bridgeOf } from '../terrain/eastside-trail';
import { GroundGrid } from '../terrain/grid';
import type { TerrainCity } from '../terrain/transport-data';
import { bounds, joins, neighbors, verifySeam } from './sections';

const prototypes = new URL('../../../pipeline/prototypes/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, prototypes));
const json = (file: string) => JSON.parse(read(file).toString());
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const row = 'square-board/east-s6';
const box = { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1930 };
const grid = (path: string) => new GroundGrid(json(path + '/ground.json'), Uint8Array.from(read(path + '/ground.i16')).buffer);
const context: TerrainCity & { name: string; source: { sha256: string } } = json(row + '/context.json');
const west: TerrainCity = json('square-board/midtown-south/context.json');
const inputs = json(row + '/inputs.json');

describe('east-s6 data', () => {
  it('matches its acceptance record', () => {
    for (const [file, hash] of Object.entries(inputs.outputs)) expect(sha256(read(`${row}/${file}`)), file).toBe(hash);
    expect(sha256(read('square-board/' + inputs.osm.file))).toBe(inputs.osm.sha256);
    expect(sha256(read('square-board/' + inputs.overture.file))).toBe(inputs.overture.sha256);
    expect(context.source.sha256).toBe(sha256(gunzipSync(read('square-board/' + inputs.osm.file))));
    expect([context.name, context.bounds]).toEqual(['east-s6', box]);
    expect(context.buildings).toHaveLength(inputs.counts.buildings);
    expect(context.roads).toHaveLength(inputs.counts.roads);
  });

  it("continues Midtown south's ground node for node along x 1800", () => {
    expect(bounds['east-s6']).toEqual(box);
    expect(joins('east-s6')).toEqual([{ x: 1800, minZ: -2500, maxZ: -1930 }]);
    const here = grid(row), there = grid('square-board/midtown-south');
    expect([here.manifest.rows, here.manifest.cols, json(row + '/ground.json').noDataCount]).toEqual([115, 341, 0]);
    expect(sha256(read(row + '/ground.i16'))).toBe(here.manifest.sha256);
    expect(() => verifySeam(here, there, { x: 1800, minZ: -2500, maxZ: -1930 })).not.toThrow();
  });

  it('meets every road and walk Midtown south ends at x 1800, with the same class and bridge flag', () => {
    const seamEnds = (city: TerrainCity) => city.roads.flatMap(road => [road.pts[0], road.pts.at(-1)!]
      .filter(p => p[0] === 1800 && p[1] >= box.minZ && p[1] <= box.maxZ).map(p => `${p[1]} ${road.cls} ${road.bridge}`)).sort();
    expect(seamEnds(context).length).toBeGreaterThan(0);
    expect(seamEnds(context)).toEqual(seamEnds(west));
  });

  it('gives a building across x 1800 the same height on both sides', () => {
    const published = new Map(west.buildings.map(b => [b.id.split('/')[0], b]));
    const across = context.buildings.filter(b => published.has(b.id.split('/')[0]));
    expect(new Set(across.map(b => b.id.split('/')[0])).size).toBe(inputs.overture.acrossWestSeam.length);
    for (const b of across) {
      const other = published.get(b.id.split('/')[0])!;
      expect([b.h, b.floors, b.hTier], b.id).toEqual([other.h, other.floors, other.hTier]);
    }
  });

  it('marks every estimated height inferred', () => {
    const marked = context.buildings.filter(b => b.hTier);
    expect(marked).toHaveLength(inputs.counts.heights.inferred);
    for (const b of marked) expect(b.hTier).toBe('inferred');
  });

  it('has crowns inside the row', () => {
    const { trees, lowCount } = json('expanded-canopy/east-s6.json')['east-s6'] as { trees: [number, number, number, number][]; lowCount: number };
    expect(trees.length).toBeGreaterThan(1100);
    expect(lowCount).toBeGreaterThan(450);
    expect(lowCount).toBeLessThan(trees.length);
    for (const [x, z] of trees) expect(x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ).toBe(true);
  });
});

describe('the S6/S7 seam at z -1930', () => {
  const s7: TerrainCity = json('square-board/east-s7/context.json');
  const parkOf = (city: TerrainCity) => (city as unknown as { ground: { name: string | null; rings: [number, number][][] }[] }).ground
    .filter(g => g.name === 'Historic Fourth Ward Park').flatMap(g => g.rings.flat());

  it('holds Historic Fourth Ward Park in S7 and Ponce City Market in S6, both whole', () => {
    expect(parkOf(context)).toEqual([]);
    expect(parkOf(s7).length).toBeGreaterThan(0);
    expect(Math.min(...parkOf(s7).map(p => p[1]))).toBeGreaterThan(-1930);
    const market = (city: TerrainCity) => city.buildings.filter(b => b.id.split('/')[0] === 'osm:way:184803195');
    expect(market(s7)).toEqual([]);
    expect(market(context).length).toBeGreaterThan(0);
    expect(Math.max(...market(context).flatMap(b => b.rings.flat()).map(p => p[1]))).toBeLessThan(-1930);
  });

  it("leaves North Avenue's west trail bridge to S7 alone", () => {
    const found = (city: TerrainCity) => city.roads.filter(r => r.bridge && bridgeOf(r)?.id === 'north-avenue-west').length;
    expect([found(context), found(s7)]).toEqual([0, 1]);
  });

  it('continues Midtown south along the stretch S7 now shares with it: ground, roads and walks', () => {
    expect(joins('east-s7')).toEqual([{ x: 1800, minZ: -1700, maxZ: -1300 }, { x: 1800, minZ: -1930, maxZ: -1700 }]);
    expect(() => verifySeam(grid('square-board/east-s7'), grid('square-board/midtown-south'), { x: 1800, minZ: -1930, maxZ: -1700 })).not.toThrow();
    const ends = (city: TerrainCity) => city.roads.flatMap(road => [road.pts[0], road.pts.at(-1)!]
      .filter(p => p[0] === 1800 && p[1] > -1930 && p[1] < -1700).map(p => `${p[1]} ${road.cls} ${road.bridge}`)).sort();
    expect(ends(s7).length).toBeGreaterThan(0);
    expect(ends(s7)).toEqual(ends(west));
  });
});

// The other ten rows (S1-S5, S7-S11), staged the same way. Each stands on its parent along x 1800.
const parentDir: Record<string, { ground: string }> = { auburn: { ground: 'sweet-auburn/ground' }, king: { ground: 'king-memorial/ground' } };
const others = ['east-s1', 'east-s2', 'east-s3', 'east-s4', 'east-s5', 'east-s7', 'east-s8', 'east-s9', 'east-s10', 'east-s11'] as const;

describe.each(others)('%s data', id => {
  const dir = 'square-board/' + id;
  const ctx: TerrainCity & { name: string; source: { sha256: string } } = json(dir + '/context.json');
  const rec = json(dir + '/inputs.json');
  const edge = joins(id)[0] as { x: number; minZ: number; maxZ: number };

  it('matches its acceptance record', () => {
    for (const [file, hash] of Object.entries(rec.outputs)) expect(sha256(read(`${dir}/${file}`)), file).toBe(hash);
    expect(sha256(read('square-board/' + rec.osm.file))).toBe(rec.osm.sha256);
    expect(sha256(read('square-board/' + rec.overture.file))).toBe(rec.overture.sha256);
    expect(ctx.source.sha256).toBe(sha256(gunzipSync(read('square-board/' + rec.osm.file))));
    expect([ctx.name, ctx.bounds]).toEqual([id, bounds[id]]);
    expect(bounds[id]).toMatchObject({ minX: 1800, maxX: 3500 });
    expect(ctx.buildings).toHaveLength(rec.counts.buildings);
    expect(ctx.roads).toHaveLength(rec.counts.roads);
    for (const b of ctx.buildings.filter(b => b.hTier)) expect(b.hTier).toBe('inferred');
  });

  it("continues its parent's ground node for node along x 1800", () => {
    expect(edge.x).toBe(1800);
    const here = grid(dir);
    const g = json(dir + '/ground.json');
    expect(g.noDataCount).toBe(0);
    expect(g.bounds).toEqual(bounds[id]);
    expect(sha256(read(dir + '/ground.i16'))).toBe(here.manifest.sha256);
    const parent = neighbors[id][0];
    const there = grid(parentDir[parent]?.ground ?? 'square-board/' + parent);
    expect(() => verifySeam(here, there, edge)).not.toThrow();
  });
});
