import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { RowRailRun } from './types';
import { drawRowRailBridges, splitRowRail } from '../square-board/row-rail';
import { Builder, Line } from '../vignette/geom';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';

const prototypes = new URL('../../../pipeline/prototypes/', import.meta.url);
const root = new URL('../../public/data/scene/square-board/', import.meta.url);
const rows = ['brookwood-station', 'r16'] as const;
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
type Packet = { bounds: Bounds; terrainTransport: { version: 1; rail: RowRailRun[] } };

const staged = (row: typeof rows[number]) => new URL(`${row}/context.json`, root);
const packet = (row: typeof rows[number]): Packet => JSON.parse(readFileSync(staged(row), 'utf8'));

describe.skipIf(!rows.every(row => existsSync(staged(row))))('physical rail row packs', () => {
  it.each(rows)('%s carries the clipped archive and service metadata through staging', row => {
    const data = packet(row), { bounds, terrainTransport } = data;
    const archive = JSON.parse(gunzipSync(readFileSync(new URL(`combined-canopy/${row}.json.gz`, prototypes))).toString());
    expect(terrainTransport).toEqual(archive.terrainTransport);
    expect(terrainTransport.version).toBe(1);
    expect(terrainTransport.rail).toHaveLength(row === 'r16' ? 26 : 20);
    for (const run of terrainTransport.rail) {
      expect(run.id).toMatch(/^osm:way:[1-9]\d*$/);
      expect(['freight', 'heavy_rail']).toContain(run.mode);
      expect(['ground', 'bridge', 'tunnel']).toContain(run.kind);
      expect(run.heightTier).toBe(run.kind === 'tunnel' ? undefined : 'inferred');
      expect(run.pts.length).toBeGreaterThan(1);
      for (const [x, z] of run.pts) {
        expect(x).toBeGreaterThanOrEqual(bounds.minX);
        expect(x).toBeLessThanOrEqual(bounds.maxX);
        expect(z).toBeGreaterThanOrEqual(bounds.minZ);
        expect(z).toBeLessThanOrEqual(bounds.maxZ);
      }
    }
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
    const cuts = drawRowRailBridges(builder, visible, ground, manifest.bounds, quality === 'high');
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
    } finally {
      geometry.dispose();
      material.dispose();
      surface.geometry.dispose();
    }
  });
});
