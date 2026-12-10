import { surfaces } from '../materials';
import type { BuildingFinish } from '../vignette/world';
import { edge, frame } from './krog-frame';

const junctionId = 'osm:way:1396654871';
const alleyIds = ['osm:way:738377168', 'osm:way:738377169', 'osm:way:738377170'];
const brick = surfaces.brick({ colour: 'brown' }).colour;
const concrete = surfaces.concrete().colour;
const glazing = surfaces.curtainGlass({ tint: 'blueGreen' }).colour;
// Night emission comes from the occupied-window batch. During the day the
// same glass reflects the sky, including over rooms that will be lit later.
const steel = '#3e4546', occupiedGlass = '#76878a', lamp = '#b09a7a';
const shopGlass = '#c6beb2', lobbyGlass = '#b9b1a3';

// The row contains inferred heights for the office and each townhouse run.
// Their common floor lines are visible in the developer and architect galleries.
export function studioplexHeight(id: string) {
  if (id === junctionId) return 19.8;
  if (alleyIds.includes(id)) return 15.3;
}

function junction(high: boolean): BuildingFinish {
  return {
    wall: glazing, roof: '#b0aca1', parapet: .34, windowStyle: 0,
    drawRing: high ? (b, ring, hole, base, top, lamps, warmWash) => {
      if (hole) return;
      const porchCeiling = top - 13.6;
      for (let i = 0; i < ring.length; i++) {
        const face = edge(ring[i], ring[(i + 1) % ring.length]);
        const length = face.length, centre = length / 2;
        // Three long faces turn to the trail. The middle one is recessed in
        // the footprint, between the two projecting glazed end blocks.
        const trail = i === 0 || i === 2 || i === 4;
        const porch = trail ? 3.6 : 0, terrace = i === 2 || i === 10;
        const step = length / Math.max(1, Math.round(length / 5.4));
        face.pane(b, centre, -porch, length, base - .5, porchCeiling, steel);
        if (trail) {
          face.box(b, centre, -porch / 2, length, porch, porchCeiling - .28, porchCeiling, '#a77b57');
          for (const u of [.15, length - .15]) {
            face.box(b, u, -porch / 2, .3, porch, base - .3, porchCeiling, steel);
          }
        }
        for (let bay = 0; bay < Math.round(length / step); bay++) {
          const u = (bay + .5) * step;
          // The dining porch turns onto the street, with lobby glass on the
          // ends and west court. Leave breaks between the occupied suites.
          const publicFront = trail || i === 5 || i === 17;
          const lit = publicFront ? (bay+i)%9 !== 7 : (bay+i)%4 !== 2;
          face.pane(lit ? warmWash ?? lamps : b, u, .05 - porch, step * .89, base + .28, porchCeiling - .5, lit ? (publicFront ? shopGlass : lobbyGlass) : glazing);
          if (trail && bay % 2 === 0) face.box(b, u - step * .45, -.35, .68, .7, base - .3, porchCeiling, concrete);
          if (trail && bay % 3 === 1) {
            face.box(b,u,.65,2.7,1.25,base-.3,base+.55,concrete);
            face.box(b,u,.65,2.45,1.04,base+.55,base+.89,'#62735b');
          }
        }
        for (let floor = 0; floor < 3; floor++) {
          const sill = porchCeiling + floor * 4.5, inset = terrace ? 1.6 : 0;
          face.pane(b, centre, -inset, length, sill, sill + 4.5, steel);
          for (let bay = 0; bay < Math.round(length / step); bay++) {
            const u = (bay + .5) * step;
            const occupied = length > 12 && (bay + 3*i + 7*floor)%13 < 3;
            face.pane(occupied ? lamps : b, u, .05 - inset, step - .24, sill + .27, sill + 4.29, occupied ? occupiedGlass : (i + bay) % 3 ? glazing : '#758e94');
            face.pane(b, u, .09 - inset, .12, sill + .27, sill + 4.29, steel);
          }
          if (terrace) {
            face.box(b, centre, -.25, length, 3.2, sill - .22, sill + .17, '#946e52');
            face.pane(b, centre, 1.34, length - .6, sill + .17, sill + 1.05, '#798b85');
            for (const u of [.16,length-.16]) face.box(b,u,-.7,.32,1.8,sill, sill+4.5,steel);
          } else if (length>12) {
            for (let u=step;u<length-.5;u+=step*2) face.pane(b,u,.16,.52,sill,sill+4.5,'#464b47');
          }
        }
        if (length > 8) face.box(b, centre, .1, length, .66, top - .12, top + .14, '#a8a8a0');
      }
    } : undefined,
    dressRoof(b, _ring, top) {
      if (!high) return;
      const roof = frame(2413, -357, -.17);
      roof.box(b, 0, 0, 11, 28, top, top + 1.7, '#81837d');
      for (const z of [-9, 0, 9]) roof.box(b,0,z,7,4.5,top+1.7,top+2.05,'#5c6260');
    },
  };
}

function lofts(high: boolean): BuildingFinish {
  return {
    wall: brick, roof: '#c9c4b6', windowStyle: 0, parapet: .2,
    drawRing: high ? (b, ring, hole, base, top, lamps, warmWash) => {
      for (let i = 0; i < ring.length; i++) {
        const face = edge(ring[i],ring[(i+1)%ring.length]);
        const length = face.length;
        face.pane(b,length/2,0,length,base-.5,top,hole ? '#b5ab95' : brick);
        // The eleven surveyed roof openings reveal the old concrete grid.
        // Leave the centres open all the way down to the planted court.
        if (hole) {
          face.topFace(b,length/2,0,length,.38,top+.02,concrete);
          if (i===0 && length>9) {
            const beam=edge(ring[1],ring[2]);
            beam.box(b,beam.length/2,length/2,.30,length,top-.33,top+.04,concrete);
          }
          if (length>3) {
            face.pane(warmWash ?? lamps,length/2,.04,length*.86,top-6.75,top-3.77,shopGlass);
            // A few upper studios face each open court behind the concrete grid.
            if (i===0 || i===2) face.pane(warmWash ?? lamps,length*.41,.06,length*.4,top-2.92,top-.4,lobbyGlass);
          }
          continue;
        }
        const bays = Math.max(1,Math.floor(length/6.25)),step=length/bays;
        for (let j=0;j<bays;j++) {
          const u=(j+.5)*step, width=Math.min(4.35,step*.75);
          for (let floor=0;floor<2;floor++) {
            const lo=top-6.75+floor*3.18;
            const occupied=floor===0 ? (j+i)%13!==9 : (j+2*i)%6<2;
            const paneWidth=floor===0 ? step*.92 : width;
            const sill=floor===0 ? lo-.43 : lo, head=floor===0 ? lo+2.8 : lo+2.52;
            face.pane(b,u,.05,paneWidth,sill,head,steel);
            const lowerLight = occupied && floor===0;
            face.pane(occupied ? warmWash ?? lamps : b,u,.1,paneWidth-.33,sill+.16,head-.15,lowerLight ? shopGlass : occupied ? lobbyGlass : glazing);
            face.pane(b,u,.14,.14,sill+.16,head-.15,steel);
          }
          if (length>22 && j%2===0) {
            face.topFace(b,u,.65,width+.3,1.6,top-3.82,'#89877b');
            face.pane(b,u,1.45,width+.3,top-4.05,top-3.82,'#89877b');
            face.pane(b,u,1.42,width+.3,top-3.59,top-3.08,'#58615c');
          }
        }
      }
    } : undefined,
    dressRoof(b,_ring,top) {
      if (!high) return;
      // The architect's overhead photo shows two fields of low mechanical
      // equipment and square roof lights outside the open central spine.
      const wing=frame(2341,-239,-.042);
      for (const u of [-19,19]) for (let j=-5;j<=5;j++) {
        const v=j*12;
        wing.box(b,u,v,2.25,1.7,top,top+.82,'#928f84');
        wing.topFace(b,u+3.1,v+.5,1.55,1.38,top+.03,'#a8a59a');
        wing.topFace(b,u-4.5,v+3.8,2.35,2,top+.03,'#ddd9ca');
      }
      const entry=frame(2343.65,-317.75,-.042);
      entry.box(b,0,-1.3,14.3,8.4,top+.62,top+.94,'#6b706b');
      for (const x of [-6.3,6.3]) {
        entry.box(b,x,-4.65,.34,.36,top-7.35,top+.62,steel);
        entry.box(b,x,-1.3,.28,7.0,top+.37,top+.62,steel);
      }
    },
  };
}

function alley(high: boolean, units: number, tables: boolean, ground: (x: number, z: number) => number | null): BuildingFinish {
  return {
    wall: '#c9c2b8', roof: '#d2cfc5', parapet: .42, plainWalls: true,
    drawRing(b,ring,hole,base,top,lamps) {
      for (let i=0; i<ring.length; i++) {
        const face=edge(ring[i],ring[(i+1)%ring.length]), centre=face.length/2;
        face.pane(b,centre,0,face.length,base-.5,top,'#c9c2b8');
        if (hole || (i===0 && high)) continue;
        const count=Math.max(1,Math.round(face.length/5.7)), step=face.length/count;
        const first=top-11.4;
        for (let level=0; level<3; level++) {
          const sill=first+level*3.43, head=sill+2.25;
          for (let j=0; j<count; j++) {
            const occupied=(j*5+i*3+level*7)%19<6;
            face.pane(occupied ? lamps : b,(j+.5)*step,.10,step*.58,sill,head,
              occupied ? occupiedGlass : glazing);
          }
        }
      }
    },
    dressRoof(b,ring,roof,lamps,warmWash = lamps) {
      const front=edge(ring[0],ring[1]), step=front.length/units, bottom=roof-15.3;
      // The trail-level tenants have individual recessed shop windows. The
      // three-storey townhouses stack over them behind projecting glazed bays.
      for (let j=0;j<units;j++) {
        const u=(j+.5)*step, width=step*.76;
        const sill = Math.max(bottom, ground(...front.plan(u,.2)) ?? bottom) + .14;
        const head = bottom+3.65;
        front.pane(b,u,.09,step-.18,bottom+.02,head,['#819a96','#a7896e','#777c77'][j%3]);
        if (sill < head - .8) {
          for (const offset of [-.26, 0, .26]) {
            front.pane(warmWash,u+offset*step,.15,step*.245,sill,head-.33,'#e2ba94');
          }
        }
        if (!high) continue;
        front.topFace(b,u,.67,step-.2,1.42,head,'#636662');
        front.pane(b,u,1.38,step-.2,head-.22,head,'#636662');
        if (tables && (j === 1 || j === 3)) {
          const depth = .97;
          const y = ground(...front.plan(u,depth));
          if (y !== null) {
            front.box(b,u,depth,1.30,.84,y+.64,y+.77,'#8a7658');
            front.box(b,u,depth,.09,.09,y-.13,y+2.18,steel);
            front.box(warmWash,u,depth+.86,.32,.30,y+1.99,y+2.23,'#fff1d2');
            front.box(b,u,depth,2.20,1.75,y+2.05,y+2.2,j%2 ? '#ce8154' : '#c4ad72');
          }
        }
        front.box(b,u,.39,width+.28,1.0,bottom+6.65,roof-.86,'#b4a898');
        for (let floor=0;floor<3;floor++) {
          const lo=bottom+4.18+floor*3.46, v=floor ? .94 : .12;
          const home=(j*3+floor*2)%10<3;
          front.pane(home ? lamps : b,u,v,width,lo,lo+2.52,home ? occupiedGlass : '#6e7e83');
          front.pane(b,u,v+.035,.18,lo,lo+2.52,steel);
          if (floor) {
            front.topFace(b,u,.76,width+.34,1.44,lo,'#555956');
            front.pane(b,u,1.48,width+.34,lo-.27,lo,'#555956');
            front.pane(b,u,1.47,width+.32,lo+.15,lo+.74,'#454d4d');
          }
        }
        front.topFace(b,u,-2.65,step-.22,4.5,roof+.04,'#a99d86');
        front.box(b,j*step+.16,-2.65,.32,4.6,roof,roof+1.12,'#b9b5aa');
        front.box(b,u,-8.4,1.2,1.1,roof,roof+.85,'#83857f');
        front.topFace(b,u+1.34,-8.4,1.1,1.1,roof+.03,'#97988f');
      }
    },
  };
}

function parkingDeck(high: boolean): BuildingFinish {
  return {
    wall: concrete, roof: '#a8a59b', windowStyle: 40, plainWalls: high, parapet: .45,
    dressRoof(b,ring,roof,lamps) {
      if (!high) return;
      for (let i=0;i<ring.length;i++) {
        const face=edge(ring[i],ring[(i+1)%ring.length]);
        const bays=Math.max(1,Math.round(face.length/8)),step=face.length/bays;
        for (let floor=0;floor<5;floor++) {
          const lo=roof-16.2+floor*3.24;
          face.pane(b,face.length/2,.12,face.length,lo+.61,lo+2.97,'#414744');
          for (let bay=0;bay<bays;bay++) {
            const u=(bay+.5)*step;
            face.pane(b,bay*step+.31,.16,.62,lo+.61,lo+2.97,concrete);
            if ((bay+floor)%4===1) face.pane(lamps,u,.16,1.35,lo+2.71,lo+2.86,lamp);
          }
        }
      }
      const deck=frame(2323,-136,.03);
      // The contractor's overhead view shows a raised central ramp against
      // the two striped parking rows and a shallow canopy at its upper end.
      const ramp=(u:number,v:number,y:number) => {
        const [x,z]=deck.plan(u,v);
        return [x,y,z];
      };
      const low=roof+.08, highEnd=roof+1.38;
      b.quad(ramp(-32,-3.2,low),ramp(-32,3.2,low),ramp(26,3.2,highEnd),ramp(26,-3.2,highEnd),'#c0bcaf');
      for (const v of [-3.2,3.2]) {
        const corners=[ramp(-32,v,low),ramp(26,v,low),ramp(26,v,highEnd+.35),ramp(-32,v,low+.35)];
        if (v<0) corners.reverse();
        b.quad(corners[0],corners[1],corners[2],corners[3],concrete);
      }
      deck.box(b,29.5,0,7,6.4,roof,highEnd,'#c0bcaf');
      deck.box(b,27,0,7.7,7.1,highEnd+2.4,highEnd+2.63,'#b8b7ac');
      for (const u of [23.6,30.4]) for (const v of [-3.1,3.1]) {
        deck.box(b,u,v,.27,.27,roof,highEnd+2.4,steel);
      }
      for (const z of [-8,8]) for (let j=-11;j<=11;j++) {
        deck.topFace(b,j*2.9,z,.13,5.2,roof+.035,'#dcd5be');
      }
      deck.box(b,-32,-7,5.6,7.8,roof,roof+2.5,'#9a988c');
      // Short pedestrian links span the gap to the warehouse to its north.
      for (const [x, length] of [[-9,5.8],[18,3.8]]) {
        const center = -15.1 - length / 2;
        deck.box(b,x,center,3.1,length,roof-9.3,roof-9.02,concrete);
        for (const side of [-1,1]) deck.box(b,x+side*1.5,center,.14,length,roof-9.02,roof-8.06,steel);
      }
    },
  };
}

export function studioplexFinishes(high: boolean, ground: (x: number, z: number) => number | null) {
  const finishes = new Map<string, BuildingFinish>([
    [junctionId,junction(high)],
    ['osm:relation:11742136',lofts(high)],
    ['osm:way:665457783',parkingDeck(high)],
  ]);
  alleyIds.forEach((id,i)=>finishes.set(id,alley(high,[7,5,7][i],i < 2,ground)));
  return finishes;
}
