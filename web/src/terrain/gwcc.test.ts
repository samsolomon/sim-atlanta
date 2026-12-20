import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { createCongressCenter } from '../city/congress-center';
import { GroundGrid } from './grid';
import { hallRailway, hallTracks } from './gwcc';
import { slabAt, slabEdges } from './slab';
import { GroundSurface } from './surface';
import { createSurfaceTransport, type BakedTransport } from './transport';
import type { TerrainCity } from './transport-data';

const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'ground.json', 'ground.i16'].every((file) => existsSync(resolve(dir, file)));
const json = (name: string) => JSON.parse(readFileSync(resolve(dir, name), 'utf8'));

it.skipIf(!staged)(
  'keeps all three covered alignments, their switch nodes and the separate active freight path',
  () => {
    const data: TerrainCity = json('vignette.json');
    const rail = data.terrainTransport!.rail;
    const runs = hallRailway(rail, () => -12, 323.8);
    expect(runs.slice(rail.length).map((r) => r.pts)).toEqual(hallTracks);
    expect(runs.filter((r) => r.freightS)).toEqual(rail.filter((r) => r.freightS));
    for (const [i, north, south] of [
      [0, 2, 3],
      [1, 0, 29],
      [2, 1, 30],
    ]) {
      const r = runs[rail.length + i];
      expect(rail[north].pts).toContainEqual(r.pts[0]);
      expect(rail[south].pts).toContainEqual(r.pts.at(-1));
      expect(r.pts[0][1]).toBeLessThan(-532);
      expect(r.bedAt!(-567, -430) + 323.8).toBeCloseTo(312.33, 1);
      expect(r.freightS).toBeUndefined();
    }
    expect(runs[3].treadLift).toBeGreaterThan(0);
    expect(runs[17].treadLift).toBeGreaterThan(0);
    const missing = rail.filter((_, i) => i !== 2);
    expect(hallRailway(missing, () => 0, 323.8)).toBe(missing);
  },
);

it.skipIf(!staged).each(['low', 'high'] as const)(
  '%s clears the railheads under the hall, slab and arena street after replay',
  (tier) => {
    const grid = new GroundGrid(json('ground.json'), Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const city: TerrainCity = json('vignette.json');
    const surface = new GroundSurface(grid, tier, []);
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const transport = city.terrainTransport!;
    const building = createCongressCenter(city.buildings, grid)!.group;
    building.updateMatrixWorld(true);
    const shell = new Mesh(
      slabEdges(ground, transport.rail, transport.roads),
      new MeshBasicMaterial({ side: DoubleSide }),
    );
    let bake!: BakedTransport;
    createSurfaceTransport(city, grid, ground, undefined, undefined, { record: (b) => (bake = b) }).dispose();
    const replay = createSurfaceTransport(city, grid, ground, undefined, undefined, { replay: bake });
    const crossing = transport.roads[97];
    for (const p of crossing.pts) {
      expect(slabAt(...p)).toBe(-1.6);
      expect(replay.deckAt(...p, crossing)).toBe(-1.6);
    }
    const track = replay.group.getObjectByName('Freight track') as Mesh;
    const roads = replay.group.getObjectByName('Decks and embedded rails') as Mesh;
    for (const m of [roads, track, building]) (m.material as MeshBasicMaterial).side = DoubleSide;
    const ray = new Raycaster();
    for (const [i, pts] of hallTracks.entries()) {
      const through = transport.rail[[29, 30, 5][i]].pts;
      for (const z of [
        -533, -530, -526, -522, -518, -513, -508, -506, -501, -495, -465, -430, -380, -330, -310, -242, -237, -233,
        -230, -227, -224, -221, -218, -214, -210, -206, -202,
      ]) {
        const path = z < -307 ? pts : through;
        const k = path.findIndex((p, j) => j > 0 && (p[1] - z) * (path[j - 1][1] - z) <= 0);
        const [a, b] = k < 0 ? [path[0], path[1]] : [path[k - 1], path[k]];
        const x = a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
        const label = [i, x, z].join(' ');
        if (z === -430) expect(replay.clearOfFreight(x, z), label).toBe(false);
        ray.set(new Vector3(x, 10, z), new Vector3(0, -1, 0));
        const hit = ray.intersectObject(track)[0];
        expect(hit, label).toBeDefined();
        const y = hit.point.y;
        expect(y, label).toBeGreaterThan(ground(x, z)! - 0.02);
        for (const dx of [-1.7, 0, 1.7]) {
          ray.set(new Vector3(x + dx, y + 0.01, z), new Vector3(0, 1, 0));
          const roof = ray.intersectObjects([building, shell, roads])[0];
          if (z === -518 || z === -237) expect(roof, label).toBeDefined();
          if (roof) expect(roof.point.y - y, label + ' ' + dx + ' ' + roof.object.name).toBeGreaterThanOrEqual(7);
        }
      }
    }
    // The upward rays see soffits. Sweep horizontally too, through the
    // facade and both slab edges, where vertical posts have no plan area.
    for (const [x, z, end, y] of [
      [-571.21, -532, -496, 311.8],
      [-567.08, -532, -496, 311.8],
      [-562.87, -532, -496, 311.8],
      [-567.55, -236, -213, 313.8],
      [-562.85, -236, -213, 313.8],
      [-559.3, -236, -213, 313.8],
    ]) {
      for (const dx of [-1.7, 0, 1.7])
        for (const dy of [0.5, 3, 6.95]) {
          ray.set(new Vector3(x + dx, y + dy - grid.manifest.vertical.sceneZeroNavd88M, z), new Vector3(0, 0, 1));
          ray.far = end - z;
          const hit = ray.intersectObjects([building, shell, roads])[0];
          expect(hit?.object.name, [x + dx, y + dy, z, hit?.point.z].join(' ')).toBeUndefined();
        }
    }
    replay.dispose();
    surface.geometry.dispose();
    shell.geometry.dispose();
    shell.material.dispose();
    building.geometry.dispose();
    building.material.dispose();
  },
  30000,
);
