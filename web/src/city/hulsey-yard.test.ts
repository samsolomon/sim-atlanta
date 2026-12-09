import { readFileSync } from 'node:fs';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import s9 from '../../../pipeline/prototypes/square-board/east-s9/context.json';
import s10 from '../../../pipeline/prototypes/square-board/east-s10/context.json';
import rail from './fixtures/hulsey-rail.json';
import { drawHulseyGuideway, hulseyServiceWay } from './hulsey-yard';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { Builder } from '../vignette/geom';
import type { VRoad } from '../vignette/world';

describe('Hulsey Yard source alignment', () => {
  it('keeps the ground texture on the same cross-row seams as both physical mains and the MARTA pair', () => {
    for (const id of [144595771, 539939093, 905879530, 905879533]) {
      const s9 = rail['east-s9'].find(r => r.id === `osm:way:${id}`)!;
      const s10 = rail['east-s10'].find(r => r.id === s9.id)!;
      const end = s9.pts.find(([, z]) => z === 280);
      expect(end).toBeDefined();
      expect(s10.pts).toContainEqual(end);
    }
    const mainEnds = rail['east-s9'].filter(r => [144595771, 539939093].some(id => r.id === `osm:way:${id}`))
      .map(r => r.pts.at(-1));
    expect(mainEnds[0]).not.toEqual(mainEnds[1]);
  });

  it('retints only the yard access lanes, including the seam cut and excluding adjacent driveways', () => {
    expect((s9.roads as VRoad[]).filter(hulseyServiceWay)).toHaveLength(15);
    expect((s10.roads as VRoad[]).filter(hulseyServiceWay)).toHaveLength(1);
  });

  it.each(['low', 'high'] as const)('keeps the east deck landing above the drawn terrain at %s', quality => {
    const source = new URL('../../../pipeline/prototypes/square-board/east-s9/', import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('ground.json', source), 'utf8'));
    const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', source))).buffer);
    const surface = new GroundSurface(grid, quality);
    const builder = new Builder();
    const ground = (x: number, z: number) => surface.sampleScene(x, z);
    const city = { bounds: s9.bounds, roads: s9.roads as VRoad[] };
    const cuts = drawHulseyGuideway(builder, 'east-s9', city, manifest.vertical.sceneZeroNavd88M, ground, quality === 'high');
    const geometry = builder.geometry();
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    const [x, z] = [3017.029, -44.129];
    const ray = new Raycaster(new Vector3(x, 0, z), new Vector3(0, -1, 0));
    const y = ray.intersectObject(mesh)[0].point.y;
    expect(ground(x, z)).toBeGreaterThan(y);
    surface.carve(cuts);
    expect(ground(x, z)).toBeLessThan(y);
    mesh.material.dispose();
    geometry.dispose();
    surface.geometry.dispose();
  });
});
