import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { RowRailRun } from './types';
import { drawRowRailBridges, drawRowRailGround, modelledLegacyRail, splitRowRail } from '../square-board/row-rail';
import type { TransportRun } from '../terrain/transport-data';
import { runSync } from '../core/slice';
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

describe.skipIf(!rows.every(row => existsSync(staged(row))))('physical rail row packs', () => {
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
    const [[x0, z0], [x1, z1]] = bridge.pts;
    const builder = new Builder();
    const cuts = drawRowRailBridges(builder, visible, ground, manifest.bounds, {
      zero: manifest.vertical.sceneZeroNavd88M, high: quality === 'high',
    });
    const geometry = builder.geometry(), material = new MeshBasicMaterial();
    try {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      const hits = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObject(new Mesh(geometry, material));
      expect(hits[0].point.y).toBeCloseTo((ground(x0, z0)! + ground(x1, z1)!) / 2 + .04, 3);
      expect(hits[0].point.y - ground(x, z)!).toBeGreaterThan(4);
      expect(visible.every(run => run.kind !== 'tunnel')).toBe(true);
      // The shoulder of the south landing crosses the slab on the coarse DEM.
      const landing = new Line(bridge.pts).at(.5);
      const at = [landing.x - 1.8 * landing.nx, landing.z - 1.8 * landing.nz] as const;
      const head = new Raycaster(new Vector3(at[0], 50, at[1]), new Vector3(0, -1, 0))
        .intersectObject(new Mesh(geometry, material))[0].point.y;
      expect(ground(...at)).toBeGreaterThan(head);
      surface.carve(cuts);
      expect(ground(...at)).toBeLessThan(head);
      const approach = visible.find(run => run.id === 'osm:way:92986352')!;
      const formation = new Builder();
      surface.carve(runSync(drawRowRailGround(formation, [approach], ground, quality === 'high', new Map(), manifest.bounds)));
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
