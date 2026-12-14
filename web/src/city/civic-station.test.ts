import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { inConnectorLanes } from '../terrain/connector-paint';
import { pierObstacles } from '../terrain/pier-clearance';
import type { TerrainCity } from '../terrain/transport-data';
import { northConnectorGround } from '../square-board/connector-ground';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { Builder, Line } from '../vignette/geom';
import { civicAxis } from './civic-center';
import { civicPiers, civicStation } from './civic-station';

it('keeps the Civic Center shafts off the freeway', () => {
  const base = new URL('../../../pipeline/prototypes/square-board/north-band/', import.meta.url);
  const json = (name: string) => JSON.parse(readFileSync(new URL(name, base), 'utf8'));
  const city: TerrainCity = json('context.json');
  const clear = pierObstacles(city.roads.filter(r => !r.bridge), inConnectorLanes);
  const grid = northConnectorGround(json('ground.json'), Uint8Array.from(readFileSync(new URL('ground.i16',base))).buffer);
  expect(civicPiers).toHaveLength(9);
  for (const [x, z] of civicPiers) {
    expect(clear(x, z, 0, 1, .8, .8), [x, z].join()).toBe(true);
    expect(grid.sample(x, z)!).toBeLessThan(300);
  }
});

it('seats all nine supports and leaves the car envelopes clear between portals', () => {
  const builder = new Builder();
  civicStation(builder, 0, () => 294);
  const mesh = new Mesh(builder.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  for (const [x, z] of civicPiers) {
    ray.set(new Vector3(x, 299, z), new Vector3(0, 1, 0));
    const hit = ray.intersectObject(mesh);
    // The centre shafts meet the rail deck (drawn separately at 300.31 m).
    if (x !== 379) expect(hit[0].point.y).toBeLessThan(301.4);
    expect(hit.some(h => Math.abs(h.point.y - 301.4) < .01)).toBe(true);
  }
  ray.far = 305.8 - 301.55;
  for (let z = -1461; z < -1335; z += 3) {
    for (const side of [-1, 1]) {
      ray.set(new Vector3(civicAxis(z) + side * 3.8, 301.55, z), new Vector3(0, 1, 0));
      expect(ray.intersectObject(mesh)).toHaveLength(0);
    }
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

it('lands the concourse at both edges of West Peachtree without covering the road', () => {
  const city: TerrainCity = JSON.parse(readFileSync(new URL(
    '../../../pipeline/prototypes/square-board/north-band/context.json', import.meta.url), 'utf8'));
  const road = new Line(city.roads.find(r => r.pts[0].join() === '379.2,-1333.16')!.pts);
  const builder = new Builder();
  civicStation(builder, 0, () => null);
  const mesh = new Mesh(builder.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  for (let s = 3; s < road.length - 3; s += 2) {
    const p = road.at(s);
    for (const side of [-1, 1]) {
      const top = (d: number) => {
        ray.set(new Vector3(p.x + d * side, 315, p.z), new Vector3(0, -1, 0));
        return ray.intersectObject(mesh)[0]?.point.y ?? -Infinity;
      };
      expect(top(4.45)).toBeLessThan(303);
      expect(top(4.55)).toBeGreaterThan(307);
    }
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});
