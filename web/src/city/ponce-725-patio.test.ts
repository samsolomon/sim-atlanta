import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { frontage } from './ponce-frontage';
import { Builder, pointInRing, type P2 } from '../vignette/geom';
import type { TerrainCity } from '../terrain/transport-data';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { officePatio } from './ponce-725-patio';
import { eastTrail, TRAIL_WIDTH } from '../terrain/eastside-trail';

it('seats the plaza on the Eastside Trail grade and keeps the site east of the path', () => {
  const dir = new URL('../../../pipeline/prototypes/square-board/east-s6/', import.meta.url);
  const city: TerrainCity = JSON.parse(readFileSync(new URL('context.json', dir), 'utf8'));
  const manifest = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const grid = new GroundGrid(manifest, Uint8Array.from(readFileSync(new URL('ground.i16', dir))).buffer);
  const terrain = (x: number, z: number) => grid.sample(x,z)! - manifest.vertical.sceneZeroNavd88M;
  const surface = new GroundSurface(grid,'high');
  const patio = officePatio(city, terrain)!;
  surface.carve(patio.cuts);
  const paving = new Builder();
  patio.draw(paving, Object.assign((x: number,z: number) => surface.sampleScene(x,z), { triangles:surface }));
  expect(paving.pos.length).toBeGreaterThan(0);
  expect(paving.pos.length).toBe(paving.col.length);
  const ring = city.buildings.find(b => b.id === "osm:way:741961703")!.rings[0];
  // The end apron and the parking-side lobby share one level at their junction;
  // the sloping floor reaches the existing parking grade 18 m along the facade.
  const parking = frontage(ring[8],ring[9]), corner = ring[9];
  expect(patio.parkingGrade(...corner)).toBeCloseTo(patio.grade(...corner),5);
  const [exitX,,exitZ] = parking.point(parking.length-18,0,0);
  expect(patio.parkingGrade(exitX,exitZ)).toBeCloseTo(terrain(exitX,exitZ),5);
  const [px,,pz] = parking.point(parking.length-11,0,-2.5);
  expect(Math.abs(surface.sampleScene(px,pz)!-patio.parkingGrade(px,pz))).toBeLessThan(.15);
  const face = frontage(ring[10],ring[0]);
  const [glassX,,glassZ] = face.point(face.length/2,0,-5.12);
  expect(patio.cuts.some(c => pointInRing(glassX,glassZ,c.ring.map(([x,z]) => [x,z])))).toBe(true);
  for (const depth of [-4.8,-2,-.1,.3]) {
    const [x,,z] = face.point(face.length-.25,0,depth);
    let paved = false;
    for (let i = 0; i < paving.pos.length; i += 9) {
      const tri: P2[] = [i,i+3,i+6].map(j => [paving.pos[j],paving.pos[j+2]]);
      if (pointInRing(x,z,tri)) { paved = true; break; }
    }
    expect(paved).toBe(true);
    expect(Math.abs(surface.sampleScene(x,z)!-patio.grade(x,z))).toBeLessThan(.10);
  }
  const trail = city.roads.find(r => eastTrail(city,r) &&
    r.pts.some(p => p[1] > -2040 && p[1] < -2000))!;
  function centre(z: number) {
    const i = trail.pts.findIndex((p, i) => i > 0 &&
      (p[1]-z)*(trail.pts[i-1][1]-z) <= 0);
    const [a,b] = trail.pts.slice(i-1,i+1);
    return a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]);
  }
  expect(patio.trees).toHaveLength(3);
  for (const [x,z,,radius] of patio.trees)
    expect(x-radius-centre(z)).toBeGreaterThan(TRAIL_WIDTH/2);
  for (const cut of patio.cuts) for (const [x,z] of cut.ring)
    expect(x-centre(z)).toBeGreaterThanOrEqual(TRAIL_WIDTH/2-.01);
  for (const z of [-2040,-2030,-2020,-2010,-2000]) {
    const edgeX = centre(z) + 3;
    const start = surface.sampleScene(edgeX,z)!;
    for (const d of [1,5,10,15]) {
      const x = edgeX+d;
      expect(Math.abs(surface.sampleScene(x,z)!-patio.grade(x,z))).toBeLessThan(.10);
      expect(Math.abs(surface.sampleScene(x,z)!-start)).toBeLessThan(.25);
    }
  }
});
