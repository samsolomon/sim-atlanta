import * as T from 'three';
import {surfaces,type Surface} from '../../../src/materials';
import {blocks,bridges,bridgeRoof,bridgeUnderside,atrium} from './afc-massing';

// Facade, base, entrance and opening detail for the AFC lab shell. Everything is a flat
// colour band or a shallow block in the shell's own batch; night light goes in the
// existing night-only marker batch. Sources: docs/log/afc-tower-detail/README.md.
export type Wall={a:T.Vector2;b:T.Vector2;out:T.Vector2;length:number};
export type Sheet=(wall:Wall,u0:number,u1:number,lo:number,hi:number,proud:number,color:number)=>void;
type Kit={tier:'high'|'low';face:Sheet;light:Sheet;block:Sheet;paint:(s:Surface,draw:()=>void)=>void;rings:number[][][]};

// Photos show dark mullions on bright glass, the reverse of the library default, so the
// strength is negative. 1.85 m is the measured glazing row; 1.5 m panes are ESTIMATED.
export const glazing=surfaces.curtainGlass({mullion:1.5,floor:1.85,strength:-1.6});
export const panels=surfaces.precast({width:3,height:3});
const CONCRETE=0xa9a59c, PANE=0x22313b;
export const BASE_TOP=310.5; // ESTIMATED from the dusk photo, scaled by the measured roofs.

export function walls(ring:number[][]):Wall[]{
  const p=ring.map(([x,z])=>new T.Vector2(x,z));
  const turn=Math.sign(p.reduce((s,v,i)=>s+v.cross(p[(i+1)%p.length]),0));
  return p.map((v,i)=>{
    const [a,b]=turn>0?[v,p[(i+1)%p.length]]:[p[(i+1)%p.length],v];
    const d=b.clone().sub(a),length=d.length();
    return {a,b,length,out:new T.Vector2(d.y,-d.x).divideScalar(length)};
  });
}

/** Mirror glass takes its tone from what each facet faces: sky to the west, dark towers behind. */
export function glassTone(nx:number,nz:number,height:number){
  const facet=.5+.5*Math.cos(Math.atan2(nz,nx)*3-.6);
  return (.5+.95*facet*facet)*(.72+.5*T.MathUtils.clamp((height-300)/75,0,1));
}

const inside=(ring:number[][],x:number,z:number)=>ring.reduce((hit,[ax,az],i)=>{
  const [bx,bz]=ring[(i+1)%ring.length];
  return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!hit:hit;
},false);

const noise=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

export function towerDetail({tier,face,light,block,paint,rings}:Kit){
  const solid=[...blocks.map(b=>({ring:b.ring.length?b.ring:rings[b.tower],lo:b.base,hi:b.roof,name:b.name,tower:b.tower as number})),
    ...bridges.map(b=>({ring:b.ring,lo:bridgeUnderside,hi:bridgeRoof,name:b.name,tower:0})),
    {ring:[...atrium.low,...[...atrium.high].reverse()],lo:300,hi:atrium.head,name:'atrium',tower:2}];
  const covered=(self:string,x:number,z:number,y:number)=>solid.some(s=>s.name!==self&&y>s.lo&&y<s.hi+.6&&inside(s.ring,x,z));

  // Warm broken office bands. Runs sit in the upper glazing row of a 3.7 m floor.
  let seed=0;
  for(const s of solid){
    if(s.name==='atrium'||s.name.endsWith('penthouse'))continue;
    for(const w of walls(s.ring)){
      if(w.length<4)continue;
      const first=s.lo>330?s.lo+1.9:313,parts=Math.ceil(w.length/22),part=w.length/parts;
      for(let y=first;y<s.hi-1.6;y+=3.7)for(let k=0;k<parts;k++){
        seed++;
        // Lower floors are busier in the dusk photo, and the top office band is often lit.
        const busy=y>s.hi-6?.62:y<330?.52:.4;
        if(noise(seed)>(tier==='high'?busy:busy*.5))continue;
        const run=Math.min(part-1,1.5*Math.round(2+6*noise(seed+.37)));
        const u=k*part+.5+Math.floor((part-1-run)*noise(seed+.71)/1.5)*1.5;
        if([u,u+run/2,u+run].some(e=>{
          const q=w.a.clone().lerp(w.b,e/w.length).addScaledVector(w.out,.4);
          return covered(s.name,q.x,q.y,y);
        }))continue;
        light(w,u,u+run,y,y+1.45,.08,[0xf0b765,0xc98f48,0xffd899,0xa87a40][Math.floor(noise(seed+.13)*4)]);
      }
    }
  }

  // Concrete base with two storeys of recessed windows: the East core front and lobes, and
  // the North Tower's street side. The East shoulders stay glass down to the deck.
  const based=(w:Wall,bays:number)=>{
    paint(panels,()=>block(w,0,w.length,303.4,BASE_TOP,.35,CONCRETE));
    const pitch=w.length/Math.max(1,bays);
    for(let k=0;k<bays;k++)for(const [row,lo,hi] of [[0,304.5,306.5],[1,307.5,309.6]]){
      const u0=k*pitch+pitch*.14,u1=(k+1)*pitch-pitch*.14;
      if(tier==='low'&&row===0)continue;
      face(w,u0,u1,lo,hi,.4,PANE);
      if(noise(k*3.1+row*7.7+w.length)<(row?.45:.75))light(w,u0+.3,u1-.3,lo+.25,hi-.2,.46,row?0xe0a65a:0xf2b052);
    }
  };
  const byName=(name:string)=>walls(solid.find(s=>s.name===name)!.ring);
  for(const w of byName('east core'))if(w.out.x<-.3&&w.length>10){
    // The panelled centre under the ridge has no windows in the photos.
    based(w,Math.abs(w.length-16.93)<.1?0:2);
  }
  for(const n of ['lobe west','lobe north'])for(const w of byName(n)){
    const m=w.a.clone().add(w.b).multiplyScalar(.5).addScaledVector(w.out,.5);
    if(!covered(n,m.x,m.y,306))based(w,w.length>5?1:0);
  }
  for(const w of walls(rings[1]))if(w.out.x<-.5||w.out.y<-.7)based(w,w.length>40?8:w.length>9?1:0);

  // Courtyard lobby: tall glass between concrete piers under the South Tower atrium, then
  // a concrete beam (the existing base), a glazed band and the sloped roof.
  const court=walls(rings[2]).find(w=>w.out.y<-.9)!;
  const bays=6,pitch=court.length/bays;
  for(let k=0;k<=bays;k++){
    const c=T.MathUtils.clamp(k*pitch,.9,court.length-.9);
    paint(panels,()=>block(court,c-.9,c+.9,294.5,303.3,.8,CONCRETE));
    if(k===bays)break;
    const u0=k*pitch+(k?.9:1.8),u1=(k+1)*pitch-(k===bays-1?1.8:.9);
    face(court,u0,u1,294.6,302.4,.06,0x7f9ba4);
    // The canopy line over the doors splits each bay in the courtyard photo.
    if(tier==='high')block(court,u0,u1,298.5,298.9,.6,0x5d5a55);
    light(court,u0+.1,u1-.1,294.7,298.4,.1,0xf2cf98);
    light(court,u0+.1,u1-.1,299,302.3,.1,0xd8bd92);
    light(court,u0,u1,305.2,308.9,.08,k%3===1?0x8a6a42:0xc79558);
  }
  paint(panels,()=>block(court,0,court.length,303.3,304.9,.45,CONCRETE));
}
