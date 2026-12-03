import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Raycaster, Vector3, type Mesh } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCongressCenter } from '../city/congress-center';
import fixture from '../city/fixtures/gulch-slab.json';
import { GroundGrid } from './grid';
import { onSlab, roadOnSlab, slab, slabApplies, slabAt, slabCovers, slabPaint, slabTop } from './slab';
import { createSurfaceTransport } from './transport';

const shipped = slab.on;
const dir = resolve(__dirname, '../../public/data/scene/downtown');
const staged = ['vignette.json', 'ground.json', 'ground.i16'].every(f => existsSync(resolve(dir, f)));
const json = (f: string) => JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
afterEach(() => { slab.on = false; vi.unstubAllGlobals(); });

describe('the Gulch deck as a built slab', () => {
  it('ships switched off', () => {
    expect(shipped).toBe(false);
    expect(slabApplies({ sha256: (fixture as { gridSha256: string }).gridSha256 })).toBe(false);
  });

  // A lidar scan reads roofs and canopies too: print and bound the highest terrace.
  it('stands nothing above the deck heights the lidar shows', () => {
    const levels = [...new Set(fixture.slabs.map(s => s.y))].sort((a, b) => a - b);
    expect(levels[0]).toBeGreaterThan(-6);
    expect(levels.at(-1)).toBeLessThanOrEqual(3);
  });

  it.skipIf(!staged)('is made for the staged grid, and covers the lawn Sam circled west of the arena', () => {
    const m = json('ground.json');
    expect((fixture as { gridSha256: string }).gridSha256).toBe(m.sha256);
    expect(slabAt(-620, -380)).not.toBeNull();
    expect(slabAt(-900, -380)).toBeNull();
    const city = json('vignette.json');
    const painted = slabPaint(city);
    expect(painted.ground.filter((g: { kind: string }) => g.kind === 'slab_lawn').length).toBe(fixture.lawn.length);
    // The paint only: the data the geometry and traffic read keeps its runs.
    expect(city.terrainTransport.roads.length).toBeLessThan(painted.terrainTransport.roads.length);
    expect(painted.roads).toBe(city.roads);
  });

  // A step in the deck inks a line across the paving: one level, the arena street part of it.
  it('is one level, at the base of the ATLANTA sign, from the doors to the arena street', () => {
    expect(new Set(fixture.slabs.map(s => s.y))).toEqual(new Set([-1.6]));
    for (const [x, z] of [[-689, -495], [-503, -522], [-625, -380], [-430, -277], [-280, -358]]) expect(slabAt(x, z)).toBe(-1.6);
  });

  // Where the street leaves that level it ramps down to r28's own deck: no step at either foot.
  it.skipIf(!staged)('ramps gently from the arena street onto r28\'s deck at both ends', () => {
    const m = json('ground.json'), city = json('vignette.json');
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const transport = createSurfaceTransport(city, grid, (x, z) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M);
    const ramps = (fixture.slabs as { ys?: number[]; rings: number[][][] }[]).filter(s => s.ys);
    expect(ramps.length).toBe(2);
    for (const { ys, rings: [ring] } of ramps) {
      const mid = (i: number, j: number) => [(ring[i][0] + ring[j][0]) / 2, (ring[i][1] + ring[j][1]) / 2];
      const [top, foot] = [mid(0, 3), mid(1, 2)];
      expect((ys![0] - ys![1]) / Math.hypot(foot[0] - top[0], foot[1] - top[1])).toBeLessThan(0.08);
      const [x, z] = [foot[0] + (top[0] - foot[0]) * 0.02, foot[1] + (top[1] - foot[1]) * 0.02];
      const decks = city.terrainTransport.roads.filter((r: { cls: string; kind: string }) => r.cls === 'tertiary' && r.kind === 'bridge')
        .map((r: never) => transport.deckAt(x, z, r)).filter((y: number | null) => y !== null) as number[];
      expect(Math.min(...decks.map(y => Math.abs(y - slabAt(x, z)!)))).toBeLessThan(0.35);
    }
  });

  it.skipIf(!staged)('draws no bridge deck under itself, and still reads that deck\'s height', () => {
    const m = json('ground.json'), grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    const ground = (x: number, z: number) => grid.sample(x, z)! - m.vertical.sceneZeroNavd88M;
    // Drawn faces under the middle of the arena street (clear of its ground), and r28's deck height there.
    const [x, z] = [-358, -300];
    const run = (on: boolean) => {
      slab.on = on;
      const city = json('vignette.json'), transport = createSurfaceTransport(city, grid, ground);
      const mesh = transport.group.getObjectByName('Decks and embedded rails') as Mesh;
      const ray = new Raycaster(new Vector3(x, -1.7, z), new Vector3(0, -1, 0), 0, -1.7 - ground(x, z) - 1.5);
      const decks = city.terrainTransport.roads.filter((r: { kind: string }) => r.kind === 'bridge')
        .map((r: never) => transport.deckAt(x, z, r)).filter((y: number | null) => y !== null) as number[];
      return { hits: ray.intersectObject(mesh).length, deck: Math.max(...decks) };
    };
    const before = run(false), after = run(true);
    expect(slabCovers(x, before.deck, z, ground)).toBe(true);
    expect(before.hits).toBeGreaterThan(0);
    expect(after.hits).toBe(0);
    expect(after.deck).toBe(before.deck);
  });

  it('stands what moves on the deck, and leaves tunnels and higher ways alone', () => {
    const manifest = { sha256: (fixture as { gridSha256: string }).gridSha256 };
    const ground = () => -12, road = (_x: number, _z: number, r: { tunnel?: boolean; y: number }) => r.y;
    expect(onSlab(manifest, ground)).toBe(ground);
    slab.on = true;
    const stood = onSlab(manifest, ground), driven = roadOnSlab(manifest, road);
    expect([stood(-625, -380), stood(0, 0)]).toEqual([-1.6, -12]);
    expect(driven(-625, -380, { y: -12 })).toBe(-1.6);
    expect(driven(-625, -380, { y: -12, tunnel: true })).toBe(-12);
    expect(driven(-625, -380, { y: 3 })).toBe(3);
    expect(driven(0, 0, { y: -12 })).toBe(-12);
    expect(roadOnSlab(manifest, () => null)(-625, -380, {})).toBeNull();
  });

  it('winds its top up, with the ground map coordinates', () => {
    const g = slabTop({ minX: -1000, maxX: 1000, minZ: -1300, maxZ: 700 });
    const p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i += 3) {
      const a = new Vector3().fromBufferAttribute(p, i), b = new Vector3().fromBufferAttribute(p, i + 1), c = new Vector3().fromBufferAttribute(p, i + 2);
      expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThanOrEqual(0);
    }
    expect(uv.getX(0)).toBeCloseTo((p.getX(0) + 1000) / 2000, 6);
    expect(uv.getY(0)).toBeCloseTo((700 - p.getZ(0)) / 2000, 6);
  });

  it.skipIf(!staged)('stands the Congress Center doors on the deck, and buries none of its roofs', () => {
    const m = json('ground.json'), city = json('vignette.json'), zero = m.vertical.sceneZeroNavd88M;
    const grid = new GroundGrid(m, Uint8Array.from(readFileSync(resolve(dir, 'ground.i16'))).buffer);
    slab.on = true;
    const model = createCongressCenter(city.buildings, grid)!;
    model.group.updateMatrixWorld(true);
    const ray = new Raycaster(), down = new Vector3(0, -1, 0);
    // A ray on each canopy's lowest step: 7.16 m over the door sill.
    for (const [x, z] of [[-501, -526.4], [-687, -493.4]]) {
      ray.set(new Vector3(x, 100, z), down);
      expect(ray.intersectObject(model.group)[0].point.y).toBeCloseTo(slabAt(x, z)! + 7.16, 1);
    }
    const campus = city.buildings.find((b: { name?: string }) => b.name === 'Georgia World Congress Center');
    const xs = campus.rings[0].map((p: number[]) => p[0]), zs = campus.rings[0].map((p: number[]) => p[1]);
    const buried: string[] = [];
    let sampled = 0;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 4) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 4) {
      const forecourt = (x >= -552 && x <= -455 && z > -537) || (x >= -718 && x <= -660 && z > -504) || z > -482;
      const y = slabAt(x, z);
      if (forecourt || y === null) continue;
      ray.set(new Vector3(x, 100, z), down);
      const hit = ray.intersectObject(model.group)[0];
      if (!hit) continue;
      sampled++;
      if (y - hit.point.y > 1 && grid.sample(x, z)! - zero < y) buried.push(`${x.toFixed(0)},${z.toFixed(0)} ${(y - hit.point.y).toFixed(1)}`);
    }
    expect(sampled).toBeGreaterThan(50);
    expect(buried).toEqual([]);
  }, 60_000);
});
