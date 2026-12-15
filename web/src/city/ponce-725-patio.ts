import { bench } from '../landscape/furniture';
import { surfaces } from '../materials';
import { drapeTriangle, type DrapeGround } from '../terrain/drape';
import { eastTrail, TRAIL_WIDTH } from '../terrain/eastside-trail';
import type { GroundYield } from '../terrain/surface';
import type { TerrainCity } from '../terrain/transport-data';
import { clipRing } from '../vignette/world';
import type { Builder, P2 } from '../vignette/geom';
import { frontage } from './ponce-frontage';

const stone = surfaces.limestone().colour;
const concrete = surfaces.precast().colour;
type Grade = (x: number, z: number) => number | null;
type Quad = [P2, P2, P2, P2];
type Station = { trail: P2; facade: P2; lobby: P2 };

export function officePatio(city: TerrainCity, terrain: Grade) {
  const office = city.buildings.find(b => b.id === 'osm:way:741961703');
  const ring = office?.rings[0];
  if (!office || !ring || ring.length !== 11) return;
  const sideEnd = ring[0];
  const side = frontage(ring[10], sideEnd), end = frontage(ring[9], ring[10]);
  const road = city.roads.find(r => eastTrail(city,r) && r.pts.some(p =>
    p[1] > ring[10][1] && p[1] < ring[0][1]));
  if (!road) return;
  const path = road.pts;
  const zs = path.map(p => p[1]);
  if (Math.min(...zs) > ring[9][1]-8 || Math.max(...zs) < ring[0][1]+8) return;
  const trailDatum = terrain(...path[Math.floor(path.length/2)]);
  if (trailDatum === null) return;
  // Intersect the eastern edge of the mapped path's concrete with a line of constant z.
  function trailEdge(z: number): P2 {
    for (let i = 1; i < path.length; i++) {
      const [x0,z0] = path[i-1], [x1,z1] = path[i];
      if (z0 === z1 || (z-z0)*(z-z1) > 0) continue;
      const slope = (x1-x0)/(z1-z0);
      return [x0 + slope*(z-z0) + TRAIL_WIDTH/2*Math.hypot(1,slope),z];
    }
    throw Error('725 Ponce patio exceeds its mapped trail segment');
  }
  const grade = (x: number,z: number) => {
    const edge = trailEdge(z);
    return (terrain(...edge) ?? trailDatum) + .006*(x-edge[0]);
  };
  const plan = (v: number[]): P2 => [v[0],v[2]];
  // Carry the grade 25 cm behind the glass. The vertical earth skirt of
  // the cut then stays inside the building instead of sharing the glass plane.
  const inset = -5.25, a = side.point(0,0,inset), b = end.point(end.length,0,inset);
  const corner = ring[10], dx = a[0]+b[0]-2*corner[0], dz = a[2]+b[2]-2*corner[1];
  const s = 2*inset*inset/(dx*dx+dz*dz);
  const joint: P2 = [corner[0]+s*dx,corner[1]+s*dz];
  const sections: Station[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = side.length*i/8;
    const lobby = i === 0 ? joint : plan(side.point(u,0,inset));
    const facade = plan(side.point(u,0,0));
    sections.push({ lobby, facade, trail: trailEdge(facade[1]) });
  }
  const paved: Quad[] = [];
  for (let i = 1; i < sections.length; i++) {
    const p = sections[i-1], q = sections[i];
    paved.push([p.trail,p.facade,q.facade,q.trail], [p.facade,p.lobby,q.lobby,q.facade]);
  }
  const parking = frontage(ring[8],ring[9]);
  const northFront = plan(end.point(0,0,1)), parkingCorner = ring[9];
  const back = end.point(0,0,inset), returnBack = parking.point(parking.length,0,inset);
  const mx = back[0]+returnBack[0]-2*parkingCorner[0], mz = back[2]+returnBack[2]-2*parkingCorner[1];
  const miterScale = 2*inset*inset/(mx*mx+mz*mz);
  const northBack: P2 = [parkingCorner[0]+mx*miterScale,parkingCorner[1]+mz*miterScale];
  const exit = plan(parking.point(parking.length-18,0,0)), exitBack = plan(parking.point(parking.length-18,0,inset));
  const exitY = terrain(...exit) ?? grade(...exit);
  // The join follows the mitred glass. Its endpoints match the trail apron;
  // the opposite end meets the parking-side ground after the 18 m opening.
  const cross = (x: number,z: number) => mx*(z-parkingCorner[1])-mz*(x-parkingCorner[0]);
  const parkingGrade = (x: number,z: number) => {
    const t = Math.max(0,Math.min(1,cross(x,z)/cross(...exit)));
    return grade(x,z)*(1-t)+exitY*t;
  };
  const parkingFloor: Quad = [parkingCorner,exit,exitBack,northBack];
  // Share the entire side edge with the trail-facing apron.
  paved.push([sections[0].trail,northFront,ring[9],ring[10]], [ring[10],ring[9],northBack,joint]);
  // Split clipped terrain edges at neighbouring vertices so the feathered bank
  // and plaza share one chain of heights along each original DEM triangle.
  const cuts: GroundYield[] = paved.map(ring => ({ ring, grade:true, conformEdges:true, floor:grade }));
  cuts.push({ ring:parkingFloor, grade:true, conformEdges:true, floor:parkingGrade });
  // Feather the ends into the old landscape. The open route from the trail to
  // the doorway lies entirely on the graded interior, clear of these banks.
  function bank(p: P2, q: P2, offset: P2, design = grade) {
    const to = (v: P2): P2 => [v[0]+offset[0],v[1]+offset[1]];
    const outerP = to(p), outerQ = to(q);
    const cross = (x: number,z: number) => (q[0]-p[0])*z - (q[1]-p[1])*x;
    // Clip the landscaping at the eastern path edge, including its end returns.
    for (const t of [outerP,outerQ]) t[0] = Math.max(t[0],trailEdge(t[1])[0]);
    cuts.push({ ring:[p,q,outerQ,outerP], grade:true, conformEdges:true, floor:(x,z,original) => {
      const along = Math.max(0,Math.min(1,Math.abs(cross(x-p[0],z-p[1])/cross(...offset))));
      return design(x,z)*(1-along)+(original ?? terrain(x,z) ?? design(x,z))*along;
    } });
  }
  bank(sections[0].trail,northFront,[0,-5]);
  // Wrap the filled corner back into the lower parking approach. The small
  // triangular fan joins the two return banks at their shared high corner.
  bank(northFront,parkingCorner,[5,0]);
  bank(parkingCorner,exit,[5,0],parkingGrade);
  const [nx,nz] = northFront;
  cuts.push({ ring:[northFront,[nx,nz-5],[nx+5,nz]], grade:true, conformEdges:true,
    floor:(x,z,original) => {
      const t = Math.max(0,Math.min(1,(x-nx+nz-z)/5));
      return grade(x,z)*(1-t) + (original ?? terrain(x,z) ?? grade(x,z))*t;
    } });
  const last = sections[sections.length-1];
  bank(last.lobby,last.facade,[0,4]);
  bank(last.facade,last.trail,[0,4]);

  function draw(body: Builder, ground: DrapeGround) {
    const source = ground.triangles;
    if (!source) return;
    const vertex = (p: P2) => [p[0],grade(...p)+.045,p[1]];
    // Cast the slabs and joints as adjoining faces at the same elevation. A
    // second set of lines above a warped surface breaks into dots near the columns.
    const alongX = (sideEnd[0]-corner[0])/side.length, alongZ = (sideEnd[1]-corner[1])/side.length;
    const slabSize = 3.4, jointWidth = .26;
    function drawPaving(quad: Quad, design = grade) {
      const local: P2[] = quad.map(([x,z]) => {
        const dx = x-corner[0], dz = z-corner[1];
        return [dx*alongX+dz*alongZ, -dx*alongZ+dz*alongX];
      });
      const us = local.map(p => p[0]), vs = local.map(p => p[1]);
      for (let i=Math.floor(Math.min(...us)/slabSize);i<Math.ceil(Math.max(...us)/slabSize);i++) {
        const u=i*slabSize, nextU=(i+1)*slabSize;
        for (let j=Math.floor(Math.min(...vs)/slabSize);j<Math.ceil(Math.max(...vs)/slabSize);j++) {
          const v=j*slabSize, nextV=(j+1)*slabSize;
          for (const [left,right] of [[u,u+jointWidth],[u+jointWidth,nextU]]) {
            for (const [bottom,top] of [[v,v+jointWidth],[v+jointWidth,nextV]]) {
              const cell = clipRing(local,{minX:left,maxX:right,minZ:bottom,maxZ:top});
              const vertices = cell.map(([along,out]) => {
                const pt = side.point(along,0,out);
                pt[1] = design(pt[0],pt[2])+.045;
                return pt;
              });
              const colour = left===u || bottom===v ? '#b6b1a5' : stone;
              // At a terrain crease the raised drape pieces can expose their
              // open sides at glancing angles. The continuous slab beneath
              // sits 2 cm below its finish and shares the paving colour.
              const backing = vertices.map(([x,y,z]) => [x,y-.02,z]);
              for (let k=2;k<vertices.length;k++) {
                body.tri(backing[0],backing[k],backing[k-1],colour);
                drapeTriangle(source!,vertices[0],vertices[k-1],vertices[k],.045,(p,q,r) =>
                  body.tri(p.slice(0,3),r.slice(0,3),q.slice(0,3),colour));
              }
            }
          }
        }
      }
    }
    for (const quad of paved) drawPaving(quad);
    drawPaving(parkingFloor, parkingGrade);
    const normal = side.point(0,0,1);
    const facing = Math.atan2(normal[2]-corner[1],normal[0]-corner[0]);
    for (const u of [13,28,43]) {
      bench(body,plan(side.point(u,0,1.7)),(x,z) => (ground(x,z) ?? grade(x,z))+.045,facing);
    }
    // WEB-27 and the east-looking panorama show long, low seat-wall planters
    // with straight paved routes between them.
    for (const u of [10,25,40]) for (const out of [4,12]) {
      const corners = [[u,out],[u+5,out],[u+5,out+2.3],[u,out+2.3]].map(([x,d]) => side.point(x,0,d));
      const level = Math.max(...corners.map(p => ground(p[0],p[2]) ?? grade(p[0],p[2]))) + .48;
      const cap = corners.map(p => [p[0],level,p[2]]);
      body.quad(cap[3],cap[2],cap[1],cap[0],concrete);
      for (let k=0;k<4;k++) {
        const j=(k+1)%4;
        body.quad(vertex(plan(corners[k])),vertex(plan(corners[j])),cap[j],cap[k],concrete);
      }
      const bed = [[u+.3,out+.3],[u+4.7,out+.3],[u+4.7,out+2],[u+.3,out+2]].map(([x,d]) => side.point(x,level+.025,d));
      body.quad(bed[3],bed[2],bed[1],bed[0],'#65754d');
    }
  }
  const trees = [[12.7,5.15],[27.5,13.15],[42.5,5.15]].map(([u,out]): [number,number,number,number] => {
    const [x,z] = plan(side.point(u,0,out));
    return [x,z,5.2,1.8];
  });
  return { cuts, draw, grade, parkingGrade, office, trees };
}
export type OfficePatio = NonNullable<ReturnType<typeof officePatio>>;
