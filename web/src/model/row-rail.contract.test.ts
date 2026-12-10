import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { RowRailRun } from './types';
import { drawRowRailBridges, drawRowRailGround, modelledLegacyRail, splitRowRail, type RowTrackIndex } from '../square-board/row-rail';
import type { TransportRun } from '../terrain/transport-data';
import { runSync } from '../core/slice';
import { TRACK_RAIL_LIFT } from '../terrain/track-bed';
import { Builder, Line } from '../vignette/geom';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import hulsey from '../city/fixtures/hulsey-rail.json';
import legacyNorth from '../city/fixtures/midtown-rail.json';

const prototypes = new URL('../../../pipeline/prototypes/', import.meta.url);
const root = new URL('../../public/data/scene/square-board/', import.meta.url);
const rowCounts = {
  'brookwood-station': 20, r16: 26, 'east-s1': 2, 'east-s9': 18, 'east-s10': 9,
  'brookwood-south': 9, 'midtown-central': 2, 'midtown-south': 14, 'midtown-upper': 7,
  'north-band': 20, 'south-band': 9, 'summerhill-north': 4,
};
type Row = keyof typeof rowCounts;
const rows = Object.keys(rowCounts) as Row[];
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
type Packet = { bounds: Bounds; terrainTransport: { version: 1; rail: RowRailRun[] } };

const staged = (row: Row) => new URL(`${row}/context.json`, root);
const packet = (row: Row): Packet => JSON.parse(readFileSync(staged(row), 'utf8'));
const protectedRows: Row[] = ['r16', 'brookwood-station', 'brookwood-south'];

describe.skipIf(!rows.some(row => existsSync(staged(row))))('physical rail row packs', () => {
  it.each(rows)('%s carries the clipped archive and service metadata through staging', row => {
    const data = packet(row), { bounds, terrainTransport } = data;
    const archive = JSON.parse((protectedRows.includes(row)
      ? gunzipSync(readFileSync(new URL(`combined-canopy/${row}.json.gz`, prototypes)))
      : readFileSync(new URL(`square-board/${row}/context.json`, prototypes))).toString());
    expect(terrainTransport).toEqual(archive.terrainTransport);
    expect(terrainTransport.version).toBe(1);
    expect(terrainTransport.rail).toHaveLength(rowCounts[row]);
    for (const run of terrainTransport.rail) {
      expect(run.id).toMatch(/^osm:way:[1-9]\d*$/);
      expect(['freight', 'heavy_rail']).toContain(run.mode);
      expect(['ground', 'bridge', 'tunnel']).toContain(run.kind);
      expect(run.heightTier).toBe(run.kind === 'tunnel' ? undefined : 'inferred');
      expect(run.pts.length).toBeGreaterThan(1);
      if (run.deckNavd88M) {
        expect(run.kind).toBe('bridge');
        expect(run.deckNavd88M).toHaveLength(run.pts.length);
        expect(run.deckNavd88M.every(Number.isFinite)).toBe(true);
      }
      for (const [x, z] of run.pts) {
        expect(x).toBeGreaterThanOrEqual(bounds.minX);
        expect(x).toBeLessThanOrEqual(bounds.maxX);
        expect(z).toBeGreaterThanOrEqual(bounds.minZ);
        expect(z).toBeLessThanOrEqual(bounds.maxZ);
      }
    }
  });

  it('carries both South Line decks continuously across the South Band and Summerhill seam', () => {
    for (const id of ['osm:way:46225717', 'osm:way:319512604']) {
      const ends = (['south-band', 'summerhill-north'] as const).map(row => {
        const run = packet(row).terrainTransport.rail.find(run => run.id === id)!;
        const i = run.pts.findIndex(([, z]) => z === 1100);
        return [run.pts[i], run.deckNavd88M![i]];
      });
      expect(ends[0]).toEqual(ends[1]);
      expect(ends[0][0]).toBeDefined();
      expect(ends[0][1]).toBeGreaterThan(310);
    }
  });

  it('keeps freight and city rail ground vertices separate, including at row seams', () => {
    const ground = new Map<string, RowRailRun>();
    for (const row of rows) for (const run of packet(row).terrainTransport.rail) {
      if (run.kind !== 'ground') continue;
      for (const point of run.pts) {
        const previous = ground.get(String(point));
        if (previous) expect(previous.mode, `${previous.id} and ${run.id} at ${point}`).toBe(run.mode);
        ground.set(String(point), run);
      }
    }
  });

  it('hands occupied ways and tunnel clips to their existing owners', () => {
    for (const row of ['east-s9', 'east-s10'] as const) {
      const rail = packet(row).terrainTransport.rail;
      expect(rail.map(({ id, pts, kind }) => ({ id, pts, kind }))).toEqual(
        hulsey[row].map(({ id, pts, kind }) => ({ id, pts, kind })));
      expect(splitRowRail(row, rail).visible).toEqual(rail.filter(run => run.kind === 'ground'));
    }
    for (const row of ['north-band', 'midtown-south'] as const) {
      const rail = packet(row).terrainTransport.rail;
      expect(rail.filter(r => r.mode === 'freight').map(r => r.pts)).toEqual(legacyNorth[row].map(r => r.pts));
      const modelled = splitRowRail(row, rail).visible;
      expect(modelled.every(run => run.kind !== 'tunnel')).toBe(true);
      expect(modelledLegacyRail(legacyNorth[row] as TransportRun[], modelled).every(run => run.replaced)).toBe(true);
    }
    for (const row of ['midtown-central', 'midtown-upper', 'brookwood-south'] as const) {
      expect(splitRowRail(row, packet(row).terrainTransport.rail).visible).toEqual([]);
    }
    const east = splitRowRail('east-s1', packet('east-s1').terrainTransport.rail).visible;
    expect(east.map(run => run.kind)).toEqual(['bridge', 'ground']);
    expect(east[0].pts.at(-1)?.[0]).toBe(3500);
    expect(east[0].deckNavd88M?.at(-1)).toBeCloseTo(255.196, 2);
  });

  it('preserves the individual mains and siding across the north row seam', () => {
    const atSeam = (row: typeof rows[number]) => packet(row).terrainTransport.rail
      .flatMap(run => run.pts.filter(([, z]) => z === -5700).map(pt => [run.id, pt]));
    const station = atSeam('brookwood-station');
    expect(station).toHaveLength(6);
    expect(atSeam('r16')).toEqual(station);
    expect(new Set(station.map(([, pt]) => String(pt))).size).toBe(station.length);
  });

  it.each(['low', 'high'] as const)('sets the CSX bridge over the cut at %s', quality => {
    const path = new URL('r16/', root);
    const manifest = JSON.parse(readFileSync(new URL('ground.json', path), 'utf8'));
    const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', path))).buffer);
    const surface = new GroundSurface(grid, quality);
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const { visible } = splitRowRail('r16', packet('r16').terrainTransport.rail);
    const bridge = visible.find(run => run.id === 'osm:way:92986378')!;
    const north = visible.find(run => run.id === 'osm:way:972819276')!;
    const south = visible.find(run => run.id === 'osm:way:92986352')!;
    const formation = new Builder(), approaches: RowTrackIndex = new Map();
    const approachCuts = runSync(drawRowRailGround(formation, [north, south], ground, quality === 'high', approaches, manifest.bounds));
    const landing = approaches.get(north.id)![0];
    const northBed = landing.railheadAt(landing.line.length) - TRACK_RAIL_LIFT;
    const southBed = approaches.get(south.id)![0].railheadAt(0) - TRACK_RAIL_LIFT;
    const [[x0, z0], [x1, z1]] = bridge.pts;
    const builder = new Builder();
    const cuts = drawRowRailBridges(builder, visible, ground, manifest.bounds, {
      zero: manifest.vertical.sceneZeroNavd88M, high: quality === 'high', approaches,
    });
    const geometry = builder.geometry(), material = new MeshBasicMaterial();
    try {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      const hits = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObject(new Mesh(geometry, material));
      expect(hits[0].point.y).toBeCloseTo((northBed + southBed) / 2, 3);
      expect(hits[0].point.y - ground(x, z)!).toBeGreaterThan(4);
      expect(visible.every(run => run.kind !== 'tunnel')).toBe(true);
      const deck = new Line(bridge.pts);
      for (const [s, bed] of [[.01, northBed], [deck.length - .01, southBed]]) {
        const at = deck.at(s);
        const deckAtAbutment = new Raycaster(new Vector3(at.x, 50, at.z), new Vector3(0, -1, 0))
          .intersectObject(new Mesh(geometry, material))[0].point.y;
        expect(deckAtAbutment).toBeCloseTo(bed, 2);
      }
      // Seat the shoulder of the northern landing in the coarse DEM.
      const rim = deck.at(.5);
      const at = [rim.x - 1.8 * rim.nx, rim.z - 1.8 * rim.nz] as const;
      const head = new Raycaster(new Vector3(at[0], 50, at[1]), new Vector3(0, -1, 0))
        .intersectObject(new Mesh(geometry, material))[0].point.y;
      surface.carve([...cuts, ...approachCuts]);
      expect(ground(...at)).toBeLessThan(head);
      const approachGeometry = formation.geometry();
      try {
        for (const [x, z] of [[-820.843, -5855.007], [-71.482, -6416.99], [-61.492, -6417.274], [-59.023, -6417.346], [709.942, -6494.908]]) {
          const hit = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0))
            .intersectObject(new Mesh(approachGeometry, material))[0];
          expect(hit?.point.y, `${x},${z}`).toBeGreaterThan(ground(x, z)! - .03);
        }
      } finally {
        approachGeometry.dispose();
      }
    } finally {
      geometry.dispose();
      material.dispose();
      surface.geometry.dispose();
    }
  });

  it.each([
    ['east-s1', 'osm:way:145076183', 0.5],
    ['north-band', 'osm:way:702089816', 0.16],
    ['south-band', 'osm:way:46225717', 0.39],
    ['summerhill-north', 'osm:way:46225717', 0.16],
  ] as const)('keeps the %s deck above the mapped crossing', (row, id, fraction) => {
    const path = new URL(`${row}/`, root);
    const manifest = JSON.parse(readFileSync(new URL('ground.json', path), 'utf8'));
    const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', path))).buffer);
    const surface = new GroundSurface(grid, 'low');
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const span = splitRowRail(row, packet(row).terrainTransport.rail).visible.find(run => run.id === id)!;
    const line = new Line(span.pts), at = line.at(line.length * fraction);
    const builder = new Builder();
    drawRowRailBridges(builder, [span], ground, manifest.bounds, { zero: manifest.vertical.sceneZeroNavd88M, high: false });
    const geometry = builder.geometry(), material = new MeshBasicMaterial();
    try {
      const hit = new Raycaster(new Vector3(at.x, 50, at.z), new Vector3(0, -1, 0))
        .intersectObject(new Mesh(geometry, material))[0];
      expect(hit.point.y).toBeGreaterThan(ground(at.x, at.z)! + 3);
    } finally {
      geometry.dispose();
      material.dispose();
      surface.geometry.dispose();
    }
  });
});
