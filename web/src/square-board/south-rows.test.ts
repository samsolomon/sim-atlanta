/**
 * The committed data of row 1 of the south band, `summerhill-north` (docs/south-band-plan.md).
 * City loads it under ?stream=1 (a white-floor row, docs/streaming-plan.md); these checks hold what the wiring relies on.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { sceneToLonLat } from '../core/places';
import { GroundGrid } from '../terrain/grid';
import type { TerrainCity } from '../terrain/transport-data';
import type { P2 } from '../vignette/geom';
import { bounds, joins, southRows, verifySeam } from './sections';

const prototypes = new URL('../../../pipeline/prototypes/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, prototypes));
const json = (file: string) => JSON.parse(read(file).toString());
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

const row = 'square-board/summerhill-north';
const box = { minX: -1000, maxX: 1800, minZ: 1100, maxZ: 1500 };
const grid = (path: string) => new GroundGrid(json(path + '/ground.json'), Uint8Array.from(read(path + '/ground.i16')).buffer);
const context: TerrainCity & { name: string; source: { sha256: string } } = json(row + '/context.json');
const north: TerrainCity = json('square-board/south-band/context.json');
const inputs = json(row + '/inputs.json');
const osm = gunzipSync(read('square-board/source/summerhill-north.json.gz'));
type OsmElement = { type: string; id: number; lon: number; lat: number; nodes: number[] };
const elements: OsmElement[] = JSON.parse(osm.toString()).elements;

/** Scene metres of an OSM node, by the inverse of City's own projection. */
const origin = { lon: -84.3916, lat: 33.7539 };
const [east, south] = [sceneToLonLat(origin, 1000, 0)[0] - origin.lon, sceneToLonLat(origin, 0, 1000)[1] - origin.lat];
const project = (lon: number, lat: number): P2 => [(lon - origin.lon) / east * 1000, (lat - origin.lat) / south * 1000];

describe('summerhill-north data', () => {
  it('matches its acceptance record', () => {
    for (const [file, hash] of Object.entries(inputs.outputs)) expect(sha256(read(`${row}/${file}`)), file).toBe(hash);
    expect(sha256(read('square-board/' + inputs.osm.file))).toBe(inputs.osm.sha256);
    expect(sha256(read('square-board/' + inputs.overture.file))).toBe(inputs.overture.sha256);
    expect(context.source.sha256).toBe(sha256(osm));
    expect(context.name).toBe('summerhill-north');
    expect(context.bounds).toEqual(box);
    expect(context.buildings).toHaveLength(inputs.counts.buildings);
    expect(context.roads).toHaveLength(inputs.counts.roads);
  });

  it('is registered as the first south row, south of the south band', () => {
    expect(bounds['summerhill-north']).toEqual(box);
    expect(southRows[0]).toBe('summerhill-north');
    // Its east neighbour, S11, joins last (docs/east-extension-plan.md) and is built only under ?east=1.
    expect(joins('summerhill-north')).toEqual([{ z: 1100, minX: -1000, maxX: 1800 }, { x: 1800, minZ: 1100, maxZ: 1500 }]);
    // Joined last, so the band's existing joins (and their wall names) keep their indices.
    expect(joins('south-band').at(-1)).toEqual({ z: 1100, minX: -1000, maxX: 1800 });
  });

  it("continues south-band's ground node for node", () => {
    const here = grid(row), there = grid('square-board/south-band');
    expect(here.manifest.bounds).toEqual(box);
    expect([here.manifest.rows, here.manifest.cols, json(row + '/ground.json').noDataCount]).toEqual([81, 561, 0]);
    expect(sha256(read(row + '/ground.i16'))).toBe(here.manifest.sha256);
    expect(() => verifySeam(here, there, { z: 1100, minX: -1000, maxX: 1800 })).not.toThrow();
  });

  it('meets every road and walk south-band ends at z 1100, with the same class and bridge flag', () => {
    const seamEnds = (city: TerrainCity) => city.roads.flatMap(road => [road.pts[0], road.pts.at(-1)!]
      .filter(p => p[1] === 1100).map(p => `${p[0]} ${road.cls} ${road.sub ?? ''} ${road.bridge}`)).sort();
    expect(seamEnds(context)).toEqual(seamEnds(north));
    expect(seamEnds(context).filter(end => end.endsWith('motorway link true'))).toHaveLength(5);
  });

  // R2 (west ramps) and R3 (I-20 ramps over the Connector). R1 is MARTA's viaduct, which City draws
  // from its own rail data. Their deck profiles are still to be surveyed (road kit).
  it.each([38964506, 39160881, 181273020, 39160316, 39160317, 358753574, 316454390, 437099818, 39160320])(
    'carries ramp way %i as bridge runs', id => {
      const nodes = new Map(elements.filter(e => e.type === 'node').map(e => [e.id, project(e.lon, e.lat)]));
      const inside = elements.find(e => e.type === 'way' && e.id === id)!.nodes.map(n => nodes.get(n)!)
        .filter(([x, z]) => x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ);
      expect(inside.length).toBeGreaterThan(0);
      const decks = context.roads.filter(road => road.bridge && road.cls === 'motorway').flatMap(road => road.pts);
      for (const [x, z] of inside) expect(Math.min(...decks.map(p => Math.hypot(p[0] - x, p[1] - z))), `${x},${z}`).toBeLessThan(0.05);
    });

  it('gives a building across z 1100 the same height on both sides', () => {
    const published = new Map(north.buildings.map(b => [b.id.split('/')[0], b]));
    const across = context.buildings.filter(b => published.has(b.id.split('/')[0]));
    expect(across).toHaveLength(inputs.overture.acrossNorthSeam.length);
    expect(across.length).toBeGreaterThan(0);
    for (const b of across) {
      const other = published.get(b.id.split('/')[0])!;
      expect([b.h, b.floors, b.hTier], b.id).toEqual([other.h, other.floors, other.hTier]);
    }
  });

  it('keeps Grant Mansion for row 2 and the Convocation Center generic', () => {
    const ids = context.buildings.map(b => b.id.split('/')[0]);
    expect(ids).not.toContain('osm:way:271021207');
    expect(ids).toContain('osm:way:989760078');
  });

  it('marks every estimated height inferred, and drops the ones that read as canopy', () => {
    const estimates: { heights: Record<string, [number, string, number]> } =
      JSON.parse(gunzipSync(read('square-board/' + inputs.overture.file)).toString());
    const marked = context.buildings.filter(b => b.hTier);
    expect(marked).toHaveLength(inputs.counts.heights.inferred);
    for (const b of context.buildings) {
      const estimate = estimates.heights[b.id.split('/')[0]];
      if (b.hTier) {
        expect(b.hTier).toBe('inferred');
        expect(b.h).toBe(estimate[0]);
        expect(estimate[2] >= 300 || estimate[0] <= 14, b.id).toBe(true);
      }
    }
    for (const [id] of inputs.overture.dropped) expect(context.buildings.find(b => b.id === id)!.h).toBeNull();
  });

  it('has crowns inside the row, spaced from south-band crowns and clear of its building corners', () => {
    const { trees, lowCount } = json('expanded-canopy/summerhill-north.json')['summerhill-north'] as
      { trees: [number, number, number, number][]; lowCount: number };
    expect(trees.length).toBeGreaterThan(900);
    expect(lowCount).toBeGreaterThan(400);
    expect(lowCount).toBeLessThan(trees.length);
    const published: [number, number, number, number][] = json('expanded-canopy/crowns.json')['south-band'].trees;
    for (const [x, z, , r] of trees) {
      expect(x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ).toBe(true);
      if (z > 1120) continue;
      for (const [px, pz, , pr] of published)
        expect(Math.hypot(x - px, z - pz), `${x},${z}`).toBeGreaterThanOrEqual(Math.min(7, Math.ceil(1.36 * Math.min(r, pr))));
      for (const b of north.buildings) for (const [bx, bz] of b.rings[0]) expect(Math.hypot(x - bx, z - bz)).toBeGreaterThan(r);
    }
  });
});
