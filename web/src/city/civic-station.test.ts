import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { inConnectorLanes } from '../terrain/connector-paint';
import { pierObstacles } from '../terrain/pier-clearance';
import type { TerrainCity } from '../terrain/transport-data';
import { createSurfaceTransport } from '../terrain/transport';
import { northConnectorGround, northConnectorTransport } from '../square-board/connector-ground';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { Builder, Line } from '../vignette/geom';
import { civicAxis } from './civic-center';
import type { FacadeGlow } from '../materials/facade';
import { civicLights, civicPiers, civicStation } from './civic-station';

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
  const base = new URL('../../../pipeline/prototypes/square-board/north-band/', import.meta.url);
  const json = (name: string) => JSON.parse(readFileSync(new URL(name, base), 'utf8'));
  const city = northConnectorTransport(json('context.json'));
  const grid = northConnectorGround(json('ground.json'), Uint8Array.from(readFileSync(new URL('ground.i16', base))).buffer);
  const zero = grid.manifest.vertical.sceneZeroNavd88M;
  const road = new Line(city.roads.find(r => r.pts[0].join() === '379.2,-1333.16')!.pts);
  const ground = (x: number, z: number) => (grid.sample(x, z) ?? 294) - zero;
  const decks = createSurfaceTransport(city, grid, ground, undefined, batch => civicStation(batch, zero, ground));
  const ray = new Raycaster();
  try {
    for (let s = 3; s < road.length - 3; s += 4) {
      const p = road.at(s);
      for (const side of [-1, 1]) {
        const top = (d: number) => {
          ray.set(new Vector3(p.x + d * side, 315 - zero, p.z), new Vector3(0, -1, 0));
          return ray.intersectObject(decks.group, true)[0].point.y + zero;
        };
        const street = top(4.45);
        expect(street).toBeGreaterThan(307);
        expect(top(4.55) - street, [p.z, side].join()).toBeCloseTo(.15, 1);
        expect(top(4.8) - street).toBeCloseTo(.6, 1);
        expect(top(6) - street).toBeCloseTo(.15, 1);
      }
    }
  } finally { decks.dispose(); }
});

it('lights the two floors behind each window wall and keeps the train sightline open', () => {
  const { lamps, setNight } = civicLights(0);
  const glow: FacadeGlow = lamps.material.userData.facade.glow;
  const ray = new Raycaster();
  try {
    setNight(1);
    for (const side of [-1, 1]) {
      // The oblique view sees the floors. At eye level we see through to the cars.
      const z = -1399, axis = civicAxis(z);
      for (const y of [304, 310]) {
        ray.set(new Vector3(axis + side * 18, y, z), new Vector3(0, -1, 0));
        const hit = ray.intersectObject(lamps)[0], vertex = hit.face!.a;
        expect(hit.point.y).toBeCloseTo(y === 304 ? 302.54 : 307.94, 1);
        const run = Array.from({ length: glow.count.value }, (_, i) => i)
          .find(i => vertex >= glow.range.value[i * 2] && vertex < glow.range.value[i * 2 + 1])!;
        const [r, g, b] = glow.rgb.value.slice(run * 3, run * 3 + 3);
        expect(r).toBeGreaterThan(g);
        expect(g).toBeGreaterThan(b);
        expect(b).toBeGreaterThan(0);
      }
      ray.set(new Vector3(axis + side * 24, 304, z), new Vector3(-side, 0, 0));
      expect(ray.intersectObject(lamps)).toHaveLength(0);
    }
    setNight(0);
    expect(glow.rgb.value.every(v => v === 0)).toBe(true);
  } finally {
    lamps.geometry.dispose();
    lamps.material.dispose();
  }
});

it('sets each vertical joint 4 cm proud of the straight concrete face across the rail bend', () => {
  const builder = new Builder();
  civicStation(builder, 0, () => 294);
  const mesh = new Mesh(builder.geometry(), new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  try {
    for (const [side, start, end] of [[-1, -1446, -1346], [1, -1430, -1338]]) {
      for (let z = start + 8; z < end; z += 8) {
        ray.set(new Vector3(civicAxis(z) + side * 25, 307, z + .03), new Vector3(-side, 0, 0));
        const [outer, face, inner] = ray.intersectObject(mesh);
        expect(face.distance - outer.distance).toBeCloseTo(.04, 3);
        expect(inner.distance - face.distance).toBeCloseTo(.04, 3);
      }
    }
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
