import { surfaces } from '../materials';
import type { Builder, P2 } from '../vignette/geom';
import type { BuildingFinish, VBuilding } from '../vignette/world';
import { citizenFinishes } from './citizen-o4w';
import { edgeBridgeMassing } from './edge-beltline';
import { edge, frame } from './krog-frame';
import { studioplexFinishes, studioplexHeight } from './krog-studioplex';

const stove = 'osm:way:211061297', gravel = 'osm:way:1139043893', butler = 'osm:way:218549887';
const masonry = surfaces.brick({ colour: 'brown' }).colour;
const metal = '#474b4b', glass = '#617074', litGlass = '#ad9477';

// The staged heights predate the three- and four-storey redevelopment.
export function districtBuilding(b: VBuilding): VBuilding {
  const mass = edgeBridgeMassing(b);
  if (mass !== b || b.hTier !== 'inferred') return mass;
  if (b.id === gravel) return { ...b, h: 12.7 };
  if (b.id === butler) return { ...b, h: 16.4 };
  const h = studioplexHeight(b.id);
  return h === undefined ? b : { ...b, h };
}

type Edge = ReturnType<typeof edge>;

function opening(b: Builder, lamps: Builder, face: Edge, u: number, width: number, sill: number, head: number, lit: boolean) {
  face.pane(b, u, .07, width, sill, head, metal);
  for (const side of [-1, 1]) {
    const centre = u + side*width*.24, paneWidth = width*.46;
    face.pane(lit ? lamps : b, centre, .12, paneWidth, sill+.15, head-.82, lit ? litGlass : glass);
    face.pane(b, centre, .12, paneWidth, head-.69, head-.13, '#7e8989');
  }
}

// East-west section through the southern warehouse. The mapped recess on the
// motor-court side gives access to the passage below the continuous roof.
const passageNorth = -252, passageSouth = -240;
const westWallX = (z: number) => 2464.76 - (z+354.27)*21.82/143.58;
function stoveWorks(high: boolean): BuildingFinish {
  const wall = '#927563', roof = '#cbc8ba';
  return {
    wall, roof, windowStyle: high ? 45 : 0, parapet: .17,
    drawRing: high ? (b, ring, hole, base, top, lamps) => {
      if (hole) return;
      for (let i=0; i<ring.length; i++) {
        const a = ring[i], c = ring[(i+1)%ring.length], face = edge(a,c);
        const crosses = Math.min(a[1],c[1]) < passageNorth && Math.max(a[1],c[1]) > passageSouth;
        const cuts = crosses ? [0, ...[passageNorth, passageSouth].map(z => (z-a[1])/(c[1]-a[1])).sort((x,y)=>x-y), 1] : [0,1];
        for (let j=1; j<cuts.length; j++) {
          if (crosses && j===2) continue;
          const start = cuts[j-1]*face.length, run = (cuts[j]-cuts[j-1])*face.length, u = start+run/2;
          const corrugated = a[1] > -260 && c[1] > -260 && i!==0;
          face.pane(b,u,0,run,base-.5,top,corrugated ? '#a8a29a' : wall);
          const count = Math.floor(run/7);
          for (let k=0; k<count; k++) {
            const x = start+(k+.5)*run/count;
            if (corrugated && i===2) face.pane(b,x,.04,5.7,base-.1,top-.5,'#8fa8a0');
            opening(b,lamps,face,x,Math.min(5.1, run/count-1.5),top-4.8,top-1.2,(k+i)%5!==3);
          }
        }
      }
      for (const z of [passageNorth, passageSouth]) {
        const x = westWallX(z);
        const face = z===passageNorth ? edge([x,z],[2497.98,z]) : edge([2497.98,z],[x,z]);
        face.pane(b,face.length/2,0,face.length,base-.5,top,wall);
        for (let i=0; i<6; i++) opening(b,lamps,face,(i+.5)*face.length/6,5.8,base+.25,top-1.1,i!==2);
      }
      const deck = frame(0,0,0);
      for (let x=2453; x<=2497; x+=7.3) {
        deck.box(b,x,-246,.3,12,top-.56,top-.22,metal);
        deck.box(lamps,x,-246,.6,.64,top-.78,top-.56,'#b99f77');
      }
      // The photographs show a metal canopy projecting over the motor court.
      const roofEdge = (x:number, z:number) =>
        [x,top+.18-(x-2497.8)*.041,z];
      const canopy = [roofEdge(2497.8,-252.35),roofEdge(2497.8,-239.65),
        roofEdge(2505.5,-239.65),roofEdge(2505.5,-252.35)];
      b.quad(canopy[0],canopy[1],canopy[2],canopy[3],'#cecbbd');
      const soffit = canopy.map(([x,y,z])=>[x,y-.21,z]);
      b.quad(soffit[3],soffit[2],soffit[1],soffit[0],metal);
      for (let i=1; i<4; i++) {
        const next=(i+1)%4;
        b.quad(canopy[i],soffit[i],soffit[next],canopy[next],'#adb0a6');
      }
      for (const z of [-251.8,-240.2]) deck.box(b,2505.1,z,.32,.32,base-.3,top-.3,metal);
    } : undefined,
    dressRoof(b, _ring, top) {
      if (!high) return;
      const sections = [[-353,-255.1,2514.8,2511.87],[-255.1,-235.14,2497.98,2497.98],[-235.14,-210.7,2484.92,2484.26]];
      for (const [start,end,eastA,eastB] of sections) {
        const profile = (z: number, east: number, t: number) => [westWallX(z)+(east-westWallX(z))*t, top+.23+1.12*(1-Math.abs(2*t-1)), z];
        for (const [left,right] of [[0,.5],[.5,1]]) {
          b.quad(profile(start,eastA,left),profile(end,eastB,left),profile(end,eastB,right),profile(start,eastA,right),left===0 ? '#c7c5ba' : '#dedaca');
        }
        // Close both ends down to the flat roof beneath. The ridge steps
        // sideways where the mapped warehouse narrows.
        for (const [z,east,direction] of [[start,eastA,-1],[end,eastB,1]]) {
          const inset = z - direction * .015;
          const left = profile(inset,east,0), peak = profile(inset,east,.5), right = profile(inset,east,1);
          const ends = direction < 0 ? [right,left] : [left,right];
          b.tri(ends[0], ends[1], peak, '#a5a195');
          b.quad([ends[0][0],top,inset],[ends[1][0],top,inset],ends[1],ends[0],'#a5a195');
        }
      }
      // Paired extractors and low equipment curbs on the pale industrial roof.
      for (const [x,z] of [[2478,-333],[2474,-300],[2469,-265],[2464,-225]]) {
        const local = frame(x,z,-.025);
        local.box(b,0,0,4.6,2.3,top+.65,top+1.65,'#999a91');
        for (const u of [-1.15,1.15]) local.box(b,u,0,1.25,1.3,top+1.65,top+2.55,'#aaa9a1');
      }
    },
  };
}

function gravelBuilding(high: boolean): BuildingFinish {
  return {
    wall: masonry, roof: '#bdb8a9', parapet: .15, windowStyle: high ? 8 : 0,
    dressRoof(b,ring,top,lamps) {
      if (!high) return;
      for (let i=0; i<ring.length; i++) {
        const face = edge(ring[i],ring[(i+1)%ring.length]);
        const bays = Math.max(1,Math.round(face.length/5.2)), step = face.length/bays;
        for (let j=0; j<bays; j++) {
          const u = (j+.5)*step;
          for (let floor=0; floor<3; floor++) {
            const sill = top-12.5+floor*4.0;
            opening(b,lamps,face,u,floor===0 ? step-.52 : step-1.65,sill+.35,sill+3.7,floor===0 && (j+i)%5!==2);
          }
          face.box(b,j*step+.32,.19,.62,.46,top-8.2,top+.24,'#795846');
        }
        face.box(b,face.length/2,.45,face.length,.92,top-8.5,top-8.08,metal);
      }
      // Glazed corner above the steps at Lake. Its thin steel roof projects
      // beyond the display glass, with the brick offices set back above it.
      const lake = edge(ring[2], ring[3]);
      lake.box(b,lake.length-8.3,.9,15.3,2.05,top-8.15,top-7.9,metal);
      lake.box(b,lake.length-8.3,.95,15.3,2.15,top-4.46,top-4.16,metal);
      const display=edge(lake.plan(lake.length-15.9,1.86),lake.plan(lake.length-.7,1.86));
      for (let j=0; j<4; j++) opening(b,lamps,display,(j+.5)*3.8,3.74,top-7.9,top-4.48,j!==1);
      // Shallow folded roof and its brick gable ends, visible from Lake Avenue.
      const at = (a:P2,c:P2,t:number,y:number) => [a[0]+(c[0]-a[0])*t,y,a[1]+(c[1]-a[1])*t];
      for (let j=0; j<6; j++) {
        const a=j/6,c=(j+1)/6, low=top+.18, y0=low+(j%2)*1.13,y1=low+((j+1)%2)*1.13;
        b.quad(at(ring[0],ring[1],a,y0),at(ring[0],ring[1],c,y1),at(ring[3],ring[2],c,y1),at(ring[3],ring[2],a,y0),'#cac2af');
        b.tri(at(ring[0],ring[1],a,top+.1),at(ring[0],ring[1],c,top+.1),at(ring[0],ring[1],j%2?a:c,low+1.13),masonry);
        b.tri(at(ring[3],ring[2],c,top+.1),at(ring[3],ring[2],a,top+.1),at(ring[3],ring[2],j%2?a:c,low+1.13),masonry);
      }
      // The aerial shows dark roof lights set into the standing-seam slopes.
      // Follow those slopes with flush strips so their ends do not float.
      for (const j of [1,3,5]) {
        const onRoof = (t:number, depth:number) => {
          const y=top+.23+(1-t)*1.13, along=(j+t)/6;
          const south=at(ring[0],ring[1],along,y),north=at(ring[3],ring[2],along,y);
          return [south[0]+(north[0]-south[0])*depth,y,south[2]+(north[2]-south[2])*depth];
        };
        for (const depth of [.24,.43]) b.quad(onRoof(.19,depth),onRoof(.64,depth),onRoof(.64,depth+.124),onRoof(.19,depth+.124),'#7e8989');
      }
    },
  };
}

function butlerBuilding(high: boolean): BuildingFinish {
  return {
    wall: '#815a49', roof: '#a8a49b', parapet: .55, windowStyle: high ? 8 : 0,
    dressRoof(b,ring,top,lamps) {
      if (!high) return;
      for (let i=0; i<ring.length; i++) {
        const a=ring[i],c=ring[(i+1)%ring.length],face=edge(a,c);
        const garage = Math.min(a[0],c[0])>2561 || Math.min(a[1],c[1])> -205;
        const bays=Math.max(1,Math.round(face.length/(garage?7.8:5.6))),step=face.length/bays;
        // The Krog Street photograph shows a charcoal-clad inset between the
        // two brick runs. Keep the windows in front of its cladding.
        if (i===5) face.pane(b,step*4.5,.04,step*3,top-12.35,top+.3,'#535854');
        for (let j=0; j<bays; j++) {
          const u=(j+.5)*step;
          for (let floor=0; floor<4; floor++) {
            const sill=top-16.4+floor*4;
            if (garage) {
              face.pane(b,u,.11,step-.55,sill+.85,sill+3.62,'#383e40');
            } else {
              opening(b,lamps,face,u,step-(floor ? 1.9 : .8),sill+.43,sill+3.78,floor===0 && (j+i)%6!==4);
            }
          }
        }
        if (garage) {
          for (let floor=0; floor<4; floor++) {
            const sill=top-16.4+floor*4;
            face.box(b,face.length/2,.23,face.length,.51,sill+.44,sill+.95,'#a39f92');
          }
        } else face.box(b,face.length/2,.55,face.length,1.12,top-12.7,top-12.28,metal);
      }
      // The brick screen ends in two vehicle bays at the southern approach.
      const entry=edge(ring[0],ring[1]);
      for (const u of [entry.length*.32,entry.length*.66]) {
        entry.box(b,u,.41,5.9,.48,top-16.35,top-12.2,metal);
        entry.pane(b,u,.67,5.3,top-16.35,top-12.65,'#303638');
        entry.box(lamps,u,.73,2.1,.12,top-12.96,top-12.81,'#bbab86');
      }
      const back=frame(2555,-234,-.08);
      for (const side of [-1,1]) for (let bay=0; bay<9; bay++) {
        back.box(b,side*6.9,-23+bay*3.05,5,.15,top+.025,top+.045,'#d4cfc0');
      }
      back.box(b,-8,-21,6.3,9,top,top+2.2,'#736c64');
    },
  };
}

export function districtFinishes(high: boolean, ground: (x: number, z: number) => number | null) {
  const finishes = studioplexFinishes(high, ground);
  const citizen = citizenFinishes(high, ground);
  finishes.set(stove,stoveWorks(high));
  finishes.set(gravel,gravelBuilding(high));
  finishes.set(butler,butlerBuilding(high));
  return (id: string) => finishes.get(id) ?? citizen(id);
}
