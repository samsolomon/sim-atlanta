import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Raycaster, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCongressCenter } from '../city/congress-center';
import fixture from '../city/fixtures/gulch-slab.json';
import { GroundGrid } from './grid';
import { slab, slabApplies, slabAt, slabPaint, slabTop } from './slab';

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
  it('stands no terrace above the deck heights the lidar shows', () => {
    const levels = [...new Set(fixture.slabs.map(s => s.y))].sort((a, b) => a - b);
    expect(levels.length).toBeGreaterThan(1);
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

  // A step in the deck inks a line across the paving: the doors and the lawn share one level.
  it('keeps the doors and the plaza on one level, and the raised street square', () => {
    for (const [x, z] of [[-689, -495], [-503, -522], [-686, -451], [-625, -380]]) expect(slabAt(x, z)).toBe(slabAt(-625, -380));
    const street = (fixture.slabs as { street?: boolean; rings: number[][][] }[]).filter(s => s.street);
    expect(street.length).toBe(2);
    for (const { rings: [ring] } of street) {
      expect(ring.length).toBe(4);
      // Its two ends are cut across the street (the second and fourth sides), within 15 degrees of square.
      for (const [e, side] of [[1, 0], [3, 2]]) {
        const v = (i: number) => [ring[(i + 1) % 4][0] - ring[i][0], ring[(i + 1) % 4][1] - ring[i][1]];
        const a = v(e), b = v(side);
        expect(Math.abs(a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)).toBeLessThan(0.26);
      }
    }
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
