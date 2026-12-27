import { runSync } from '../core/slice';
import * as THREE from 'three';
import { Builder, compactAttributes, Line, type P2 } from '../vignette/geom';
import { brookwoodBedNavd88M } from './brookwood';
import fixture from './fixtures/norcross-north-study.json';

// Main 2 carries the illustrative freight. Its source way joins the station row
// at the first vertex and leaves the private board at the last one.
const main1 = fixture.rail.find(run => run.id === 'osm:way:144485854')!;
const main2 = fixture.rail.find(run => run.id === 'osm:way:874902949')!;
export const northFreightMain = new Line(main2.pts as P2[]);
const RAIL_STEP = 1.5;

/** The Brookwood mains and siding continue on the same three OSM ways. Vehicle
 * service is separate. Sample the mounted terrain so both tiers carry the bed. */
export function norcrossNorthRails(...args: Parameters<typeof norcrossNorthRailSteps>) {
  return runSync(norcrossNorthRailSteps(...args));
}
export function* norcrossNorthRailSteps(groundAt: (x: number, z: number) => number | null, zero: number) {
  const geometry = new Builder();
  const profiles = new Map<string, (s: number) => number>();
  for (const run of fixture.rail) {
    const line = new Line(run.pts as P2[]);
    const bed = (s: number) => {
      const p = line.at(s);
      const edge = brookwoodBedNavd88M(p.x) - zero;
      let crest = -Infinity;
      for (const u of [-1.8, -.9, 0, .9, 1.8]) {
        const h = groundAt(p.x + u * p.nx, p.z + u * p.nz);
        if (h !== null) crest = Math.max(crest, h);
      }
      if (!Number.isFinite(crest)) throw Error('NS continuation outside mounted ground: ' + run.id);
      return THREE.MathUtils.lerp(edge, crest, Math.min(1, s / 8));
    };
    // Use the same longitudinal stations as the running-rail strip. The truck
    // sampler interpolates the rendered heights between those vertices.
    if (run === main2 || run === main1) {
      const heights: number[] = [];
      for (let i = 0; i <= Math.ceil(line.length / RAIL_STEP); i++) {
        if (i % 128 === 0) yield 'Norcross profile';
        heights.push(bed(Math.min(i * RAIL_STEP, line.length)) + 0.32);
      }
      profiles.set(run.id, distance => {
        const s = THREE.MathUtils.clamp(distance, 0, line.length);
        const i = Math.min(Math.floor(s / RAIL_STEP), heights.length - 2);
        const end = Math.min((i + 1) * RAIL_STEP, line.length);
        return THREE.MathUtils.lerp(heights[i], heights[i + 1], (s - i * RAIL_STEP) / (end - i * RAIL_STEP));
      });
    }
    const station = (s: number, width: number, offset: number, lift: number) => {
      const p = line.at(s), y = bed(s) + lift;
      return [-width / 2, width / 2].map(side => {
        const u = offset + side;
        let x = p.x + u * p.nx, z = p.z + u * p.nz;
        // The old mesh has a horizontal clipping plane through its diagonal end.
        if (s === 0 && z < -5700) {
          x += p.dx * (-5700 - z) / p.dz;
          z = -5700;
        }
        return [x,y,z];
      });
    };
    let work = 0;
    function* strip(start: number, end: number, width: number, offset: number, lift: number, colour: string) {
      let prev = station(start,width,offset,lift);
      for (let s = start; s < end;) {
        if (++work % 64 === 0) yield 'Norcross rails';
        s = Math.min(end, s + RAIL_STEP);
        const next = station(s,width,offset,lift);
        geometry.quad(prev[0],prev[1],next[1],next[0],colour);
        prev = next;
      }
    };
    yield* strip(0,line.length,3.6,0,.12,'#807a70');
    for (let s = .3; s < line.length; s += .72)
      yield* strip(s,Math.min(s + .22,line.length),2.5,0,.19,'#665c50');
    for (const u of [-.7175,.7175]) yield* strip(0,line.length,.085,u,.32,'#b0ae9f');
  }
  const mesh = new THREE.Mesh(compactAttributes(geometry.geometry()),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name = 'NS Norcross mains and siding north of Brookwood';
  mesh.userData.ways = fixture.rail.map(run => run.id);
  mesh.receiveShadow = true;
  return {
    mesh,
    freightRailhead: profiles.get(main2.id)!,
    passengerRailhead: profiles.get(main1.id)!,
  };
}
