import * as THREE from 'three';
import { Builder, Line } from '../../src/vignette/geom';
import { CAR_GAP, CAR_LENGTH, cq400Geometry, cq400Material, LINE_COLORS } from '../../src/vignette/cq400';
import { yardBumpers } from '../../src/city/yard-kit';
import { checkJoin } from './junction';
import type { RailEdge } from './route-interval';
import { approach, branchLength, drawTurnout, exit, gauge, trackPort, type Turnout } from './turnout';

export const trainLength = 6*CAR_LENGTH + 5*CAR_GAP;
// Last segment of OSM way 429222724 in its own tangent frame.
// Nothing upstream of 4283507018 or beyond the lab ports is placed.
const leadLength = Math.hypot(.0001402*92500,.0002297*111000);
const socket = { id:'4283507019', x:0, z:approach, dx:0, dz:-1, grade:0, railhead:0, gauge, finish:'ballast' };
const easing = 24;
type Lengths = [number,number,number];

// Local chainage runs north. The input is the free end of a yard lead,
// never a replacement for the existing R16 main-line turnout.
export function ladder(hand: 1 | -1, lengths: Lengths = [304,162,174], clear = 8) {
  if (!Number.isFinite(clear) || clear < 8) throw Error('Unsafe exclusion');
  const one: Turnout = { track:'first', x:0, z:0, railhead:0, grade:0, hand };
  const two: Turnout = { ...one, track:'second', z:-exit-approach, hand: hand === 1 ? -1 : 1 };
  checkJoin(socket,{...trackPort(one,'stem'),id:socket.id});
  checkJoin(trackPort(one,'north'),{...trackPort(two,'stem'),id:trackPort(one,'north').id});
  const branches = [trackPort(one,'400'),trackPort(two,'400'),trackPort(two,'north')];
  const roads = branches.map((port,i) => {
    const bend = port.dx === 0 ? 0 : easing;
    const x = port.x + bend*port.dx/(-2*port.dz);
    const start = port.z - bend, length = lengths[i];
    if (!Number.isFinite(length) || length < trainLength + 2*clear) throw Error('Short berth');
    const line = new Line([[x,start],[x,start-length]]);
    const bendPoints: [number,number][] = [];
    for (let z=port.z; z>=start; z-=4)
      bendPoints.push([x+(port.x-x)*((z-start)/easing)**2,z]);
    return { port, x, start, line, stop:start-length, occupied:i!==2, bendPoints };
  });
  // Directed physical inventory only. No passenger route owns these edges.
  const edges: RailEdge[] = [];
  function edge(id:string,from:string,to:string,length:number) {
    edges.push({id,from,to,length,uses:[]});
  }
  edge('429222724','4283507018',socket.id,leadLength);
  edge('first/stem',socket.id,'first/toe',approach);
  edge('first/north','first/toe','second/toe',exit+approach);
  for (const {port,line,bendPoints} of roads) {
    edge(port.id,port===branches[0]?'first/toe':'second/toe',port.id+'/stop',
      (port.dx===0 ? exit : branchLength)+new Line(bendPoints).length+line.length);
  }
  return { one, two, roads, edges, clear };
}

type Yard = ReturnType<typeof ladder>;
export function drawLead(b: Builder, low: boolean) {
  const end = approach+leadLength;
  function strip(x:number,half:number,y:number,a:number,c:number,colour:string) {
    b.quad([x-half,y,a],[x+half,y,a],[x+half,y,c],[x-half,y,c],colour);
  }
  strip(0,1.6,-.07,end,approach,low?'#786d5e':'#898375');
  if (!low) for (let z=approach+.5;z+.11<end;z++) strip(0,1.28,-.03,z+.11,z-.11,'#65594f');
  for(const s of [-1,1]) strip(s*gauge/2,.045,0,end,approach,low?'#c0b7a9':'#d4cebf');
}

export function drawYard(b: Builder, yard: Yard, low: boolean) {
  drawTurnout(b,yard.one,low);
  drawTurnout(b,yard.two,low);
  for (const {port,x,start,stop} of yard.roads) {
    // Ease the diverging 1:20 rail to parallel on a parabola. At the
    // first cut use the turnout's transverse offsets exactly.
    function centre(z: number) {
      return z <= start ? x : x+(port.x-x)*((z-start)/easing)**2;
    }
    function panel(a: number, c: number) {
      function strip(offset: number, half: number, y: number, colour: string) {
        const u = centre(a)+offset, v = centre(c)+offset;
        b.quad([u-half,y,a],[u+half,y,a],[v+half,y,c],[v-half,y,c],colour);
      }
      strip(0,1.6,-.07,low ? '#786d5e' : '#898375');
      for (const sign of [-1,1]) strip(sign*gauge/2,.045,0,low ? '#c0b7a9' : '#d4cebf');
    }
    for (let z=port.z; z>start; z-=4) panel(z,z-4);
    panel(start,stop-1);
    if (!low) for (let z=port.z-.5; z>stop-1; z--) {
      const u = centre(z+.11), v = centre(z-.11);
      b.quad([u-1.28,-.03,z+.11],[u+1.28,-.03,z+.11],
        [v+1.28,-.03,z-.11],[v-1.28,-.03,z-.11],'#65594f');
    }
    // Orange braces are visible beyond the silver ends in both yard views.
    for (const side of [-1,1]) {
      const m = new THREE.Matrix4().makeRotationX(.52).setPosition(x+side*.72,.48,stop+.78);
      b.box(.24,.24,1.8,0,0,0,'#ed791e',m);
    }
    b.box(2.2,.25,.38,x,1,stop,'#f5942e');
  }
  const bumpers = yard.roads.map(({port,line}) =>
    ({way:port.id, chainage:line.length, orientation:'forward' as const}));
  yardBumpers(b,{strings:[],stacks:[],bumpers},way=>yard.roads.find(r=>r.port.id===way)?.line,()=>0,!low);
}

export function parked(yard: Yard, night: {value:number}) {
  const blue = LINE_COLORS.blue;
  const cab = cq400Geometry({cab:true,u0:0,u1:.25},blue);
  const middle = cq400Geometry({cab:false,u0:.25,u1:.5},blue);
  const material = cq400Material(blue,{value:0},night);
  return yard.roads.filter(r=>r.occupied).flatMap(({port,x,stop}) =>
    Array.from({length:6},(_,i) => {
      const car = new THREE.Mesh(i===0 || i===5 ? cab : middle,material);
      car.name = 'Illustrative parked CQ400';
      car.userData = { truth:'illustrative', card:'Armour Yard · Illustrative parked train', berth:port.id };
      car.position.set(x,0,stop+yard.clear+CAR_LENGTH/2+i*(CAR_LENGTH+CAR_GAP));
      if (i<3) car.rotation.y = Math.PI;
      car.castShadow = true;
      return car;
    }));
}
