import * as T from 'three';
import {surfaces,type Surface} from '../../../materials';
import type {GroundYield} from '../../../terrain/surface';
import {blocks,bridges,bridgeRoof,bridgeUnderside,atrium} from './massing';

// Facade, base, entrance and opening detail for the AFC lab shell. Everything is a flat
// colour band or a shallow block in the shell's own batch; night light goes in the
// existing night-only marker batch. Sources: docs/log/afc-tower-detail/README.md.
export type Wall={a:T.Vector2;b:T.Vector2;out:T.Vector2;length:number};
export type Sheet=(wall:Wall,u0:number,u1:number,lo:number,hi:number,proud:number,color:number)=>void;
/** `day` is the colour of the wall behind a lit pane at a height, so an unlit pane cannot be told from it. */
export type Light=(wall:Wall,u0:number,u1:number,lo:number,hi:number,proud:number,color:number,day:number|((height:number)=>T.Color))=>void;
/** A free-standing wall between two points, closed on every side, with a sloping top. */
export type Rail=(a:T.Vector2,b:T.Vector2,width:number,lo:number,topA:number,topB:number,color:number)=>void;
/** `city` is the grid finish with its lit panes in the wall's own colour and pattern by day, for the strip's single mesh. */
export type Finish='grid'|'batch'|'city';
type Kit={tier:'high'|'low';finish:Finish;face:Sheet;light:Light;block:Sheet;rail:Rail;paint:(s:Surface,draw:()=>void)=>void;rings:number[][][]};

// Photos show dark mullions on bright glass, the reverse of the library default, so the
// strength is negative. The 1.85 m glazing row and 1.5 m panes are ESTIMATED from photos
// (docs/log/afc-tower-detail/README.md, Bridge clearances).
export const glazing=surfaces.curtainGlass({mullion:1.5,floor:1.85,strength:-1.6});
export const panels=surfaces.precast({width:3,height:3});
const CONCRETE=0xa9a59c;
export const PANE=0x22313b;
const LOBBY=0x7f9ba4;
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

export const GLASS=[0x5f8ba6,0x537d98,0x5984a0],ATRIUM_GLASS=0x55809a;
export const PANE_W=1.5,FLOOR_H=3.7,ROW_H=1.85;
const FLOOR_LINE=310.5;
// Line spacing for the batch finish, across and up, in metres.
const GRID={high:[4.5,7.4],low:[6,7.4]} as const;
/** The library shader measures u along the wall and v up it from the scene origin. */
const paneStart=(w:Wall,step:number)=>{
  const u=w.a.dot(w.b.clone().sub(w.a).divideScalar(w.length));
  return Math.ceil(u/step)*step-u;
};
const lineAbove=(level:number,step:number)=>Math.ceil((level-323.8)/step)*step+323.8;
const lineTone=(w:Wall)=>new T.Color(0x35566a).multiplyScalar(.75+.35*glassTone(w.out.x,w.out.y,340)).getHex();
// Dim to bright. Few distinct tones, because each is one glow run in the City's batch.
export const OFFICE=[0x643f14,0x94672f,0xbf8a45,0xe3ad60,0xf6cf8d];

/** Mirror glass takes its tone from what each facet faces: sky to the west, dark towers behind. */
export function glassTone(nx:number,nz:number,height:number){
  const facet=.5+.5*Math.cos(Math.atan2(nz,nx)*3-.6);
  return (.5+.95*facet*facet)*(.72+.5*T.MathUtils.clamp((height-300)/75,0,1));
}

/** Colour of a mirror wall at a height. The shell shades its corners and blends between them. */
export function wallColour(w:Wall,color:number,lo:number,hi:number){
  const at=(y:number)=>new T.Color(color).multiplyScalar(glassTone(w.out.x,w.out.y,y)),a=at(lo),b=at(hi);
  return (y:number)=>a.clone().lerp(b,(y-lo)/(hi-lo));
}

const inside=(ring:number[][],x:number,z:number)=>ring.reduce((hit,[ax,az],i)=>{
  const [bx,bz]=ring[(i+1)%ring.length];
  return (az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax?!hit:hit;
},false);

const noise=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};

export function towerDetail({tier,finish,face,light,block,rail,paint,rings}:Kit){
  const solid=[...blocks.map(b=>({ring:b.ring.length?b.ring:rings[b.tower],lo:b.base,hi:b.roof,name:b.name,tower:b.tower as number})),
    ...bridges.map(b=>({ring:b.ring,lo:bridgeUnderside,hi:bridgeRoof,name:b.name,tower:0})),
    {ring:[...atrium.low,...[...atrium.high].reverse()],lo:300,hi:atrium.head,name:'atrium',tower:2}];
  const covered=(self:string,x:number,z:number,y:number)=>solid.some(s=>s.name!==self&&y>s.lo&&y<s.hi+.6&&inside(s.ring,x,z));

  const hidden=(name:string,w:Wall,u:number,y:number)=>{
    const q=w.a.clone().lerp(w.b,u/w.length).addScaledVector(w.out,.4);
    return covered(name,q.x,q.y,y);
  };
  const glassy=solid.filter(s=>s.name!=='atrium').flatMap(s=>walls(s.ring).map(w=>({s,w})));

  // Batch finish: the City's landmark batcher takes plain vertex colours only, so the grid
  // is drawn as flat dark bands. Every line lies on the shader grid's own lines.
  if(finish==='batch')for(const {s,w} of glassy){
    // The low penthouses are too shallow for lines to read.
    if(w.length<2.5||s.name.endsWith('penthouse'))continue;
    const [col,storey]=tier==='high'?GRID.high:GRID.low,tone=lineTone(w);
    const lo=Math.max(s.lo,s.lo>330?s.lo:FLOOR_LINE);
    for(let y=lineAbove(lo+.5,storey);y<s.hi-.5;y+=storey)
      if(![.2,w.length/2,w.length-.2].every(u=>hidden(s.name,w,u,y)))face(w,0,w.length,y-.17,y+.17,.08,tone);
    for(let u=paneStart(w,col);u<w.length-.5;u+=col)
      if(u>.5&&![lo+.3,(lo+s.hi)/2,s.hi-.3].every(y=>hidden(s.name,w,u,y)))face(w,u-.13,u+.13,lo,s.hi,.08,tone);
  }

  // Lit offices: one glazing row on a 3.7 m floor, because each floor is a window row and a
  // spandrel row. Mostly two to four panes wide, with a few lone ones.
  let seed=0;
  const cell=finish==='batch'?Math.round(GRID[tier][0]/PANE_W):Infinity,bay=tier==='high'&&finish!=='batch'?12:18;
  for(const {s,w} of glassy){
    if(s.name.endsWith('penthouse')||w.length<4)continue;
    const parts=Math.ceil(w.length/bay),start=paneStart(w,PANE_W),count=Math.floor((w.length-start-.2)/PANE_W);
    const first=Math.round((w.a.dot(w.b.clone().sub(w.a).divideScalar(w.length))+start)/PANE_W);
    const day=wallColour(w,GLASS[s.tower],s.lo,s.hi);
    for(let y=lineAbove(s.lo>330?s.lo:BASE_TOP,FLOOR_H);y+FLOOR_H<s.hi;y+=FLOOR_H)for(let k=0;k<parts;k++){
      seed++;
      // Lower floors are busier in the dusk photo, and the top office floor is often lit.
      const busy=y>s.hi-8?.62:y<330?.52:.38;
      if(noise(seed)>(tier==='high'?busy:busy*.5))continue;
      const from=Math.floor(count*k/parts),span=Math.floor(count*(k+1)/parts)-from,pick=noise(seed+.37);
      const wide=Math.min(span,cell,pick<.14?1:2+Math.floor((pick-.14)/.86*3));
      if(wide<1)continue;
      // Keep a group between two modelled mullions, so it never covers one.
      let at=from+Math.floor((span-wide+1)*noise(seed+.71));
      if(cell<Infinity)at-=Math.max(0,T.MathUtils.euclideanModulo(first+at,cell)+wide-cell);
      if(at<0)continue;
      const u0=start+PANE_W*at,u1=u0+PANE_W*wide;
      if([u0,(u0+u1)/2,u1].some(u=>hidden(s.name,w,u,y+.3)||hidden(s.name,w,u,y+ROW_H-.3)))continue;
      light(w,u0+.14,u1-.14,y+.18,y+ROW_H-.12,.14,OFFICE[Math.floor(noise(seed+.13)*OFFICE.length)],day);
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
      if(noise(k*3.1+row*7.7+w.length)<(row?.45:.75))light(w,u0+.3,u1-.3,lo+.25,hi-.2,.46,row?OFFICE[2]:OFFICE[3],PANE);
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

  // Stepped plinth along the North Tower, so its base meets the falling grade on level
  // courses. Drawn ground at this wall falls from 301.8 to 292.7 beside the north mouths.
  for(const w of walls(rings[1]))if(w.out.x<-.9&&w.length>40)
    for(const [from,to,top] of PLINTH){
      const [u0,u1]=(w.a.y>w.b.y?[from,to]:[1-to,1-from]).map(t=>t*w.length);
      paint(panels,()=>block(w,u0,u1,290,top,.9,0x8f8a82));
    }

  // Courtyard lobby: tall glass between concrete piers under the South Tower atrium, then
  // a concrete beam (the existing base), a glazed band and the sloped roof. The survey has
  // the ground near 301 at the west end, so that bay is solid and steps down to the court.
  const {court,pitch}=courtyard(rings[2]),bays=COURT_BAYS;
  const eave=wallColour(court,ATRIUM_GLASS,303.6,atrium.eave);
  for(let k=0;k<=bays;k++){
    const c=T.MathUtils.clamp(k*pitch,.9,court.length-.9);
    if(k)paint(panels,()=>block(court,c-.9,c+.9,COURT-1.5,303.3,.8,CONCRETE));
    if(k<bays)light(court,k*pitch+(k?.9:1.8),(k+1)*pitch-(k===bays-1?1.8:.9),305.2,308.9,.08,k%3===1?OFFICE[1]:OFFICE[2],eave);
    if(k===bays||!k)continue;
    const u0=k*pitch+.9,u1=(k+1)*pitch-(k===bays-1?1.8:.9);
    face(court,u0,u1,COURT+.3,302.4,.06,LOBBY);
    // The canopy line over the doors splits each bay in the courtyard photo.
    if(tier==='high')block(court,u0,u1,299.1,299.5,.6,0x5d5a55);
    light(court,u0+.1,u1-.1,COURT+.38,299,.1,OFFICE[4],LOBBY);
    light(court,u0+.1,u1-.1,299.6,302.3,.1,OFFICE[3],LOBBY);
  }
  paint(panels,()=>block(court,0,court.length,303.3,304.9,.45,CONCRETE));
  // Retaining wall at the step, square to the lobby. The ground behind it falls from 299.6 to
  // 298.0, so the top falls too and stays 0.3 to 0.6 m above it. Its upper side shows, so it is closed.
  // It runs from the building face past the end of the court, over the court's whole west edge.
  const at=(d:number)=>court.a.clone().lerp(court.b,(pitch-.85)/court.length).addScaledVector(court.out,d);
  paint(panels,()=>rail(at(0),at(6.3),.6,COURT-3,300.2,298.5,CONCRETE));
}

// Fractions from the south end of the wall, and the level of each course.
const PLINTH=[[0,.25,297.4],[.25,.5,300],[.5,.75,301.7],[.75,1,302.7]];
const COURT=296,COURT_BAYS=6,COURT_DEPTH=5,COURT_EAST=9,COURT_EASE=3; // Court level from B3 class 2 returns, 295.9 to 296.3.
function courtyard(ring:number[][]){
  const court=walls(ring).find(w=>w.out.y<-.9&&w.length>30)!;
  return {court,pitch:court.length/COURT_BAYS};
}

/**
 * The level court in front of the lobby. Its front and east sides ease back to the drawn ground
 * over COURT_EASE, so no step shows there; the west step stands behind the retaining wall.
 */
export function baseGround(rings:number[][][]):GroundYield[]{
  const {court,pitch}=courtyard(rings[2]);
  const u0=pitch-.9,u1=court.length-COURT_EAST,depth=COURT_DEPTH-2,level=COURT-323.8;
  const along=court.b.clone().sub(court.a).normalize();
  const strip=(ua:number,ub:number,da:number,db:number)=>[[ua,da],[ub,da],[ub,db],[ua,db]].map(([u,d])=>
    court.a.clone().addScaledVector(along,u).addScaledVector(court.out,d).toArray() as [number,number]);
  const eased=(x:number,z:number,y=level)=>{
    const p=new T.Vector2(x,z).sub(court.a);
    const t=T.MathUtils.clamp(Math.max(p.dot(along)-u1,p.dot(court.out)-depth)/COURT_EASE,0,1);
    return level+(y-level)*t;
  };
  const shared={grade:true,conformEdges:true,crisp:true};
  return [
    {...shared,ring:strip(u0,u1,-.6,depth),floor:()=>level},
    {...shared,ring:strip(u0,u1+COURT_EASE,depth,depth+COURT_EASE),floor:eased},
    {...shared,ring:strip(u1,u1+COURT_EASE,-.6,depth),floor:eased},
  ];
}
