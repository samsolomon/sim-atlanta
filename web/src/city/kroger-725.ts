import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { frontage, lettering } from './ponce-frontage';

export const groceryId = 'osm:way:741961704';
// Set to the approved plain-text label to enable lettering on both fascias.
const SIGN_LETTERING = '';
const grade = -42.35;
const concrete = surfaces.precast().colour;
const deck = surfaces.concrete().colour;
const steel = '#39434a';
const glass = surfaces.curtainGlass().colour;
const warm = '#ffe0ad';
type Face = ReturnType<typeof frontage>;

export function groceryMass(b: VBuilding): VBuilding {
  return b.id === groceryId ? { ...b, floorY: grade, h: 10.8 } : b;
}

// A 3.2 m descent under the store, measured into the lot-facing garage bay.
const rampY = (depth: number) => grade - depth * .16;
export function groceryRampCut(buildings: VBuilding[]) {
  const ring = buildings.find(b => b.id === groceryId)?.rings[0];
  if (!ring) return [];
  const face = frontage(ring[3], ring[4]);
  const plan = (u: number, depth: number): P2 => {
    const [x,,z] = face.point(u, 0, -depth);
    return [x,z];
  };
  const entries = [plan(22,0), plan(40,0), plan(40,20), plan(22,20)];
  const start = entries[0], end = entries[3];
  return [{ ring: entries, crisp: true, floor: (x: number,z: number) =>
    rampY(((x-start[0])*(end[0]-start[0]) + (z-start[1])*(end[1]-start[1])) / 20) - .15 }];
}

function storefront(body: Builder, lamps: Builder, face: Face, start: number, end: number,
  floor: number, depth: number) {
  const top = floor + 4.1;
  face.panel(body,start,end,floor,top,depth,steel);
  const count = Math.round((end-start)/2.8);
  for (let i=0;i<count;i++) {
    const left = start + i*(end-start)/count + .13, right = start + (i+1)*(end-start)/count - .13;
    face.panel(i % 4 === 0 ? body : lamps,left,right,floor+.3,top-.85,depth+.05,
      i % 4 === 0 ? glass : '#d5bd9b');
    face.panel(body,left,right,top-.69,top-.13,depth+.05,glass);
  }
}

function canopy(body: Builder, lamps: Builder, face: Face, start: number, end: number, y: number, depth: number) {
  face.shelf(body,start,end,y,depth,steel);
  face.shelf(body,start,end,y+.65,depth,deck);
  face.panel(body,start,end,y,y+.65,depth,steel);
  const mid = (start+end)/2;
  face.panel(lamps,mid-4.3,mid+4.3,y+.06,y+.59,depth+.04,'#e6d1ac');
  lettering(lamps,face,SIGN_LETTERING,mid-3,y+.12,depth+.07,.085,warm);
  for (let u=start+1;u<end-1;u+=4.4) {
    face.panel(lamps,u,u+.85,y-.1,y+.04,depth-.07,warm);
  }
}

export function groceryPorch(body: Builder, lamps: Builder, face: Face, ground: (x:number,z:number)=>number) {
  const start = 4, end = face.length - 5;
  const floor = Math.max(...[start,(start+end)/2,end].map(u=>{
    const [x,,z]=face.point(u,0,3.8);
    return ground(x,z);
  })) + .12;
  face.shelf(body,start,end,floor,3.8,concrete);
  face.panel(body,start,end,floor-2.5,floor,3.8,concrete);
  storefront(body,lamps,face,start,end,floor,.22);
  canopy(body,lamps,face,start,end,floor+4.18,3.8);
  for (let u=start+.7;u<end;u+=7.5) {
    const [x,,z]=face.point(u,0,3.4);
    body.box(.48,4.18,.48,x,floor+2.09,z,steel);
  }
}

export const groceryFinish: BuildingFinish = {
  wall: concrete, roof: surfaces.asphaltRoof({colour:'weathered'}).colour, parapet: 0,
  drawRing(body,ring,_hole,base,top,lamps) {
    for (const [i,a] of ring.entries()) {
      const face=frontage(a,ring[(i+1)%ring.length]);
      const n=face.length;
      if (i === 3) {
        // Parking mezzanine below the ribbon windows. Both mouths share the descending slab.
        face.panel(body,0,n,grade+4.2,top,0,concrete);
        for (const [left,right] of [[0,22],[30.7,31.8],[40,n]]) {
          face.panel(body,left,right,base-.5,grade+4.2,0,concrete);
        }
        for (const u of [22,31.8,40]) {
          body.quad(face.point(u,grade,0),face.point(u,rampY(20),-20),
            face.point(u,grade+4.2,-20),face.point(u,grade+4.2,0),deck);
        }
        body.quad(face.point(22,grade+.04,0),face.point(40,grade+.04,0),
          face.point(40,rampY(20)+.04,-20),face.point(22,rampY(20)+.04,-20),'#646568');
        face.panel(body,22,40,rampY(20),grade+4.2,-20,steel);
        face.shelf(body,22,40,grade+4.2,-20,deck);
        for (const u of [25,35]) face.panel(lamps,u,u+1.8,grade+3.5,grade+3.8,-3,warm);
        storefront(body,lamps,face,1.2,21,grade,.16);
        canopy(body,lamps,face,.9,21.5,grade+4.25,3.2);
        for (let u=1.2;u<n-3;u+=9.8) {
          const end=Math.min(n-.9,u+8.5);
          face.panel(body,u,end,grade+6,grade+9, .08,steel);
          for (let x=u+.18;x<end-.35;x+=2) {
            face.panel(body,x,Math.min(end-.15,x+1.8),grade+6.2,grade+8.8,.14,glass);
          }
        }
      } else {
        face.panel(body,0,n,base-.5,top,0,concrete);
        if (i === 2) {
          for (const u of [12,21]) {
            face.panel(body,u,u+5.2,grade+.8,grade+5.8,.08,steel);
            face.panel(body,u+.4,u+4.8,grade+1.2,grade+5.5,.15,'#8c9090');
            for (let y=grade+1.6;y<grade+5.4;y+=.7) face.panel(body,u+.4,u+4.8,y,y+.11,.19,deck);
            face.panel(lamps,u+2,u+3.1,grade+6.05,grade+6.3,.16,warm);
          }
        }
      }
      face.panel(body,0,n,top-.38,top+.2,.12,deck);
    }
  },
  dressRoof(body,_ring,y) {
    // Raised service enclosures and ducts visible against the eastern roof membrane.
    body.box(9,2.6,24,2612,y+1.3,-1961,concrete);
    body.box(13,.8,3,2614,y+.4,-1978,deck);
    for (const z of [-1946,-1955,-1964,-1984]) {
      body.box(3,1.3,4.5,2601,y+.65,z,steel);
      body.box(2.6,.18,3.8,2601,y+1.39,z,deck);
    }
  },
};
