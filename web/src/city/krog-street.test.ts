import { readFileSync } from 'node:fs';
import { Raycaster, Vector3, type Mesh } from 'three';
import { expect, it } from 'vitest';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { World } from '../vignette/world';
import { krogCut, krogFinishes, krogTunnel } from './krog-street';

const source = new URL('../../../pipeline/prototypes/square-board/east-s9/', import.meta.url);
it.each(['low', 'high'] as const)('keeps both traffic lanes open below the rail deck at %s', tier => {
  const manifest = JSON.parse(readFileSync(new URL('ground.json', source), 'utf8'));
  const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', source))).buffer);
  const ground = new GroundSurface(grid, tier);
  ground.carve([krogCut]);
  const world = new World({ bounds: manifest.bounds, buildings: [krogTunnel], roads: [], rail: [], ground: [] },
    null, { terrain: 'flat', clumps: 1, lightMapMax: 256 });
  world.buildBuildings(() => -15.65, 3, krogFinishes(tier === 'high'), tier);
  const mesh = world.group.children[0] as Mesh;
  const along = new Vector3(38.19, 0, 110.69).normalize();
  const right = new Vector3(along.z, 0, -along.x);
  for (const lane of [-2.3, 2.3]) {
    const origin = new Vector3(2565.76, -13.65, 51.79).addScaledVector(right, lane);
    const ray = new Raycaster(origin.clone().addScaledVector(along, -4), along, 0, 126);
    expect(ray.intersectObject(mesh)).toHaveLength(0);
    for (const station of [1, 29, 58, 87, 116]) {
      const p = origin.clone().addScaledVector(along, station);
      expect(ground.sampleScene(p.x, p.z)).toBeLessThan(-15.65);
      expect(new Raycaster(p, new Vector3(0, 1, 0)).intersectObject(mesh)[0]?.distance).toBeCloseTo(2.65, 2);
    }
  }
  ground.geometry.dispose();
});
