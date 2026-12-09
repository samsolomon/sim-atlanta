import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding, VData } from '../vignette/world';
import { frontage } from './ponce-frontage';

export const groceryId = 'osm:way:741961704';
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

export function grocerySite(city: VData): VData {
  const store = city.buildings.find(b => b.id === groceryId)?.rings[0];
  if (!store) return city;
  // The photograph shows continuous paving between the doors and parked cars.
  // Follow the S6 parking polygon on the north and Ford Place on the east.
  const forecourt: P2[] = [store[4],store[3],store[2],[2635.85,-1930],[2639.02,-2009.38],
    [2643.26,-2008.65],[2641.77,-2013.85],[2637.32,-2018.94],[2629.87,-2021.29],
    [2607.44,-2021.92],[2603.59,-2022.91],[2598.51,-2025.63],[2595.65,-2029.48],[2590,-2028]];
  // The walk meets the porch apron from the east edge of the Eastside Trail.
  const porchWalk: P2[] = [[2558.94,-1973.33],[2558.64,-1967.34],[2548.7,-1965.9],[2546.7,-1971.6]];
  return { ...city, buildings: city.buildings.map(groceryMass),
    ground: [...(city.ground ?? []), { kind: 'loading_apron', sub: null, name: null, rings: [forecourt] },
      { kind: 'pedestrian', sub: null, name: null, rings: [porchWalk] }] };
}

// A 3.2 m descent under the store, measured into the lot-facing garage bay.
// The party wall jogs inward behind the west lane. Keep its outer return
// inside that jog for the full length of the ramp.
const rampLeft = 22, rampRight = 36.8;
const rampY = (depth: number) => grade - depth * .16;
export function groceryRampCut(buildings: VBuilding[]) {
  const ring = buildings.find(b => b.id === groceryId)?.rings[0];
  if (!ring) return [];
  const face = frontage(ring[3], ring[4]);
  const plan = (u: number, depth: number): P2 => {
    const [x,,z] = face.point(u, 0, -depth);
    return [x,z];
  };
  const entries = [plan(rampLeft,0), plan(rampRight,0), plan(rampRight,20), plan(rampLeft,20)];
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

// Two flat shapes in the existing night-window batch. A single broad rising
// ribbon across a blue oval stays legible after the scene ink pass.
export function groceryMark(lamps: Builder, face: Face, u: number, y: number, depth: number) {
  const rx = 4, ry = 1.75;
  const rim = (i: number) => {
    const angle = i * Math.PI / 10;
    return face.point(u + rx * Math.cos(angle), y + ry * Math.sin(angle), depth);
  };
  for (let i = 0; i < 20; i++) lamps.tri(face.point(u,y,depth),rim(i),rim(i+1),'#3c65a2');
  const ribbon = [[-2.8,-.36],[-1.3,-.56],[.3,-.08],[1.65,.54],[2.8,.46]];
  for (let i = 1; i < ribbon.length; i++) {
    const [a,h] = ribbon[i-1], [b,k] = ribbon[i];
    lamps.quad(face.point(u+a,y+h-.27,depth+.055),face.point(u+b,y+k-.27,depth+.055),
      face.point(u+b,y+k+.27,depth+.055),face.point(u+a,y+h+.27,depth+.055),'#e8ede9');
  }
}

function canopy(body: Builder, lamps: Builder, face: Face, start: number, end: number, y: number, depth: number) {
  face.shelf(body,start,end,y,depth,steel);
  face.shelf(body,start,end,y+.65,depth,deck);
  face.panel(body,start,end,y,y+.65,depth,steel);
  for (const u of [start,end]) {
    body.quad(face.point(u,y,0),face.point(u,y,depth),face.point(u,y+.65,depth),face.point(u,y+.65,0),steel);
  }
  for (let u=start+1;u<end-1;u+=4.4) {
    face.panel(lamps,u,u+.85,y-.1,y+.04,depth-.07,warm);
  }
}

export function groceryPorch(body: Builder, lamps: Builder, face: Face, ground: (x:number,z:number)=>number) {
  const start = 4, end = face.length - 5;
  const floor = Math.max(...Array.from({length: 24}, (_,i) => start + (end-start)*i/23).map(u=>{
    const [x,,z]=face.point(u,0,3.8);
    return ground(x,z);
  })) + .12;
  face.shelf(body,start,end,floor,3.8,concrete);
  face.panel(body,start,end,floor-2.5,floor,3.8,concrete);
  storefront(body,lamps,face,start,end,floor,.22);
  canopy(body,lamps,face,start,end,floor+4.18,3.8);
  // Tie the pedestrian entry into the existing bank with a short apron.
  const foot = (u: number) => {
    const [x,,z] = face.point(u,0,6);
    return [x,ground(x,z)+.05,z];
  };
  const mid = (start+end)/2;
  body.quad(face.point(mid-3,floor+.02,3.8),foot(mid-3),foot(mid+3),face.point(mid+3,floor+.02,3.8),concrete);
  for (let u=start+.7;u<end;u+=7.5) {
    const [x,,z]=face.point(u,0,3.4);
    body.box(.48,4.18,.48,x,floor+2.09,z,steel);
  }
}

export const groceryFinish: BuildingFinish = {
  wall: concrete, roof: surfaces.precast({colour:'warm'}).colour, parapet: 0,
  drawSigns(signs,ring,top) {
    groceryMark(signs,frontage(ring[3],ring[4]),5.8,top-2.65,.36);
  },
  drawRing(body,ring,_hole,base,top,lamps) {
    for (const [i,a] of ring.entries()) {
      const face=frontage(a,ring[(i+1)%ring.length]);
      const n=face.length;
      if (i === 3) {
        // Parking mezzanine below the ribbon windows. Both mouths share the descending slab.
        face.panel(body,0,n,grade+4.2,top,0,concrete);
        for (const [left,right] of [[0,rampLeft],[28.8,29.9],[rampRight,n]]) {
          face.panel(body,left,right,base-.5,grade+4.2,0,concrete);
        }
        for (const u of [rampLeft,29.9,rampRight]) {
          body.quad(face.point(u,grade,0),face.point(u,rampY(20),-20),
            face.point(u,grade+4.2,-20),face.point(u,grade+4.2,0),deck);
        }
        body.quad(face.point(rampLeft,grade-.20,2),face.point(rampRight,grade-.20,2),
          face.point(rampRight,grade+.04,0),face.point(rampLeft,grade+.04,0),'#767878');
        body.quad(face.point(rampLeft,grade+.04,0),face.point(rampRight,grade+.04,0),
          face.point(rampRight,rampY(20)+.04,-20),face.point(rampLeft,rampY(20)+.04,-20),'#646568');
        face.panel(body,rampLeft,rampRight,rampY(20),grade+4.2,-20,steel);
        face.shelf(body,rampLeft,rampRight,grade+4.2,-20,deck);
        for (const u of [25,33]) {
          face.panel(body,u-.15,u+1.95,grade+3.85,grade+4.2,-3.05,steel);
          face.panel(lamps,u,u+1.8,grade+3.87,grade+4.05,-3,warm);
        }
        // The opening-day photograph has a two-storey glazed bay on the left,
        // then glazed sliding doors under their own narrow, suspended canopy.
        storefront(body,lamps,face,1.2,21,grade,.16);
        face.panel(body,1.2,13,grade+4.1,top-1,.16,steel);
        for (let u=1.5;u<12.5;u+=2.9) {
          face.panel(body,u,u+2.5,grade+4.5,top-1.5,.21,glass);
        }
        canopy(body,lamps,face,13.1,21.5,grade+4.25,3.2);
        for (let u=13.3;u<n-3;u+=9.8) {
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
