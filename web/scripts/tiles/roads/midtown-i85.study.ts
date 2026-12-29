/** Writes web/src/terrain/i85-viaduct.json: Midtown's I-85 from x 1800 to the strip edge (Refs #1394).
 *
 *   npx vitest run -c scripts/tiles/roads/midtown-i85.config.ts
 *
 * The road kit draws both mapped ways whole, at the levels in i85-join.json and a little past both
 * ends; the result is then cut at x 1800 (where r16's deck stops) and at z -6500 (where the strip's
 * starts). Without I85_WRITE=1 it only checks that the committed pack is what the kit draws. */
import {expect,it} from 'vitest';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {adapt,buildRoadStudy,type Patch} from './adapter';
import {Line, type P2} from '../../../src/vignette/geom';
import {ribbons} from '../../../src/terrain/connector-corridor';
import r16 from '../../../../pipeline/prototypes/highway-four/east-sections.json';
import join from '../../../../pipeline/prototypes/ga400/i85-join.json';

const OUT='src/terrain/i85-viaduct.json';
const WEST=1800, NORTH=join.z, PAST=45, DASH_M=12, EASE_M=20, LIFT=.12, ZERO=323.8;
/** This far into r16's deck, so the ink pass finds no pinholes where the two would only abut. */
const OVER_M=.15;

/** A way's level points in driving order, carried on PAST metres at both ends. */
function axis(levels:number[][], run:string, way:number) {
  const extend=(a:number[],b:number[],by:number)=>{
    const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    return a.map((v,i)=>v+(v-b[i])/d*by);
  };
  // Drop the join's own points past the cut: the extension replaces them.
  const inside=levels.filter(p=>p[0]>WEST && p[1]>=NORTH);
  const first=inside[0], next=inside[1];
  // The kit times its lane dashes from a run's first point, so start a whole number of dashes from
  // where the strip's run starts: the way's own north end going south, x 1800 going north.
  let back:number;
  if(run==='sb') {
    const whole=new Line(ribbons.find(r=>r.id===way)!.pts);
    let at=0, best=Infinity;
    for(let t=0;t<whole.length;t+=.05) {const p=whole.at(t), d=Math.hypot(p.x-first[0],p.z-first[1]); if(d<best){best=d;at=t;}}
    back=PAST+((at-PAST)%DASH_M+DASH_M)%DASH_M;
  } else {
    const toEdge=(first[0]-WEST)*Math.hypot(next[0]-first[0],next[1]-first[1])/(next[0]-first[0]);
    back=toEdge+2*DASH_M;
  }
  const all=[extend(first,next,back), ...inside, extend(inside.at(-1)!,inside.at(-2)!,PAST)];
  // Thin: keep a point only where a straight grade would miss the survey by more than 2 cm.
  const line=new Line(all.map(p=>[p[0],p[1]] as P2));
  const level=(s:number)=>{
    let i=1; while(i<all.length-1 && line.cum[i]<s) i++;
    const t=(s-line.cum[i-1])/(line.cum[i]-line.cum[i-1]);
    return all[i-1][2]+t*(all[i][2]-all[i-1][2]);
  };
  // The ease back to r16's level needs its own rows.
  const atX=(x:number)=>{for(let i=1;i<all.length;i++){const [a,b]=[all[i-1],all[i]];if((a[0]-x)*(b[0]-x)<=0)return line.cum[i-1]+(line.cum[i]-line.cum[i-1])*(x-a[0])/(b[0]-a[0]);}throw Error('x not on axis');};
  const at=[0,line.length,atX(WEST),atX(WEST+EASE_M)];
  for(;;) {
    at.sort((a,b)=>a-b);
    let worst=.02, add=-1;
    for(let s=0;s<line.length;s+=2) {
      let i=1; while(at[i]<s) i++;
      const t=(s-at[i-1])/(at[i]-at[i-1]);
      const miss=Math.abs(level(at[i-1])+t*(level(at[i])-level(at[i-1]))-level(s));
      if(miss>worst){worst=miss;add=s;}
    }
    if(add<0) break;
    at.push(add);
  }
  return {pts:at.map(s=>{const p=line.at(s);return [+p.x.toFixed(3),+p.z.toFixed(3)] as P2;}), deck:at.map(s=>+level(s).toFixed(3))};
}

type V=number[];
/** Sutherland-Hodgman against one axis-aligned plane, keeping p[k] >= at. */
function clip(poly:V[],k:number,at:number):V[] {
  const out:V[]=[];
  for(let i=0;i<poly.length;i++) {
    const a=poly[(i+poly.length-1)%poly.length], b=poly[i];
    if((a[k]<at)!==(b[k]<at)) {
      const t=(at-a[k])/(b[k]-a[k]);
      const p=a.map((v,j)=>v+t*(b[j]-v));
      p[k]=at;
      out.push(p);
    }
    if(b[k]>=at) out.push(b);
  }
  return out;
}

// The kit's colours as they come back from the mesh's bytes, by the name the module paints them with.
const NAMES:Record<string,string>={'#55565d':'asphaltHwy','#a7a197':'concreteDark','#c9c4b9':'concrete','#e6c049':'lineYellow','#eeeae0':'lineWhite'};
const COLOURS=Object.values(NAMES);

/** How far under the kit's flat tread r16's crowned one is drawn at x 1800, `side` metres right of
 * the centreline: its row there gives the left, centre and right heights 7 m apart. */
function toR16(pts:P2[]) {
  const line=new Line(pts);
  let at=0;
  for(let t=0;t<line.length;t+=.05) if((line.at(t).x-WEST)*(line.at(t+.05).x-WEST)<=0){at=t;break;}
  const p=line.at(at);
  const row=r16.flatMap(r=>r.rows).reduce((a,b)=>Math.hypot(b[0]-p.x,b[1]-p.z)<Math.hypot(a[0]-p.x,a[1]-p.z)?b:a);
  expect(Math.hypot(row[0]-p.x,row[1]-p.z)).toBeLessThan(3);
  return (x:number,z:number)=>{
    const side=(x-p.x)*-p.dz+(z-p.z)*p.dx;
    return LIFT+Math.abs(side)/7*(row[3]-row[side<0?2:4]);
  };
}

/** Each way's triangles: shared corners in centimetres, three corner numbers and one colour digit a face. */
type Way={way:number;verts:number[];faces:number[];colour:string};
function draw(tier:'low'|'high'):Way[] {
  const bounds={minX:1740,maxX:2180,minZ:-6560,maxZ:-6320};
  const cols=(bounds.maxX-bounds.minX)/5+1, rows=(bounds.maxZ-bounds.minZ)/5+1;
  // Flat ground well under the deck: the levels are absolute, so the ground does not shape the deck.
  const manifest={version:1,bounds,vertical:{crs:'EPSG:5703',sceneZeroNavd88M:ZERO},encoding:'signed int16 little-endian',
    scaleM:.01,offsetM:250,noData:-32768,rows,cols,stepM:5,sha256:'i85-viaduct'} as unknown as Patch['manifest'];
  return Object.entries(join.ways).map(([way,w])=>{
    // One way a study, so its triangles are its own.
    const {pts,deck}=axis(w.levels,w.run,Number(way));
    const roads=[{way:Number(way),cls:'motorway',kind:'bridge' as const,name:'Northeast Expressway',pts,deckNavd88M:deck}];
    const {city,grid}=adapt({manifest,heights:new Array(rows*cols).fill(400),roads,rail:[]});
    const study=buildRoadStudy(city,grid,tier), drop=toR16(pts);
    try {
      const meshes=study.transport.group.children as T.Mesh[];
      expect(meshes).toHaveLength(1);
      const g=meshes[0].geometry, p=g.getAttribute('position'), c=g.getAttribute('color'), n=g.index;
      const verts:number[]=[], faces:number[]=[], seen=new Map<string,number>(), color=new T.Color();
      let colour='';
      const corner=(v:V)=>{
        const q=[v[0],v[1]-drop(v[0],v[2])*Math.max(0,1-(v[0]-WEST)/EASE_M),v[2]].map(x=>Math.round(x*100));
        let i=seen.get(q.join());
        if(i===undefined){seen.set(q.join(),i=verts.length/3);verts.push(...q);}
        return i;
      };
      for(let t=0;t<(n?n.count:p.count)/3;t++) {
        const ids=[0,1,2].map(k=>n?n.getX(3*t+k):3*t+k);
        const name=NAMES['#'+color.fromBufferAttribute(c as T.BufferAttribute,ids[0]).getHexString()];
        expect(name,color.getHexString()).toBeDefined();
        const poly=clip(clip(ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]),0,WEST-OVER_M),2,NORTH);
        for(let j=1;j+1<poly.length;j++) {
          const [a,b,d]=[poly[0],poly[j],poly[j+1]].map(corner);
          if(a===b||b===d||d===a) continue;
          faces.push(a,b,d);
          colour+=COLOURS.indexOf(name);
        }
      }
      return {way:Number(way),verts,faces,colour};
    } finally { study.dispose(); }
  });
}

it('is what the road kit draws from the shared join',()=>{
  const low=draw('low');
  // The kit draws these two decks alike on both tiers, so the pack holds one.
  expect(draw('high')).toEqual(low);
  console.log('triangles',low.map(w=>w.colour.length));
  const pack={about:'Generated by web/scripts/tiles/roads/midtown-i85.study.ts. Centimetres. Do not edit.',zeroM:ZERO,colours:COLOURS,ways:low};
  const text=JSON.stringify(pack)+'\n';
  if(process.env.I85_WRITE) writeFileSync(OUT,text);
  expect(readFileSync(OUT,'utf8')===text).toBe(true);
},60_000);
