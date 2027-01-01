import { drawDeckBands } from '../../terrain/street-bridges';
import { bed, clipZ, cross, mains, mouthZ, stationZ } from './north-track';
import type { Row } from './packets';
import type { Face } from './lindbergh';

declare const __CITY_STRIP__: boolean;

// Garson and Lindbergh Drives. OSM centre lines, USGS class 17 cross
// sections (s along road, pavement in NAVD88 m). Estimate the landings
// beyond the last deck returns to meet the 5 m ground on both sides.
const roads = __CITY_STRIP__ || import.meta.env.MODE === 'test' ? [
  {x:1923,z:-7244,angle:53,left:-7,right:7,rows:[[-25,260],[-18,260.8],[15,260.1],[28,259.2]]},
  {x:1996,z:-7469,angle:7,left:-19,right:15,rows:[[-22,265],[-10,264.8],[25,264.4],[31,264.2]],lanes:[2,2]},
].map(({x,z,angle,left,right,rows,lanes})=>{
  const c=Math.cos(angle*Math.PI/180), s=Math.sin(angle*Math.PI/180);
  return {lanes, rows:rows.map(([u,h])=>{
    const edge=(v:number)=>[x+c*u-s*v,z+s*u+c*v,h-.12];
    const walk=2.2/(right-left);
    return [...edge(left),...edge(right),walk,.5,1-walk];
  })};
}) : [];

// Remove the second, painted crossing in the cut on both paint sheets.
// Each span lies wholly within a single leaf.
export function paintCut(ctx:CanvasRenderingContext2D,row:Row,x:number,y:number,size:number) {
  for (const {rows:[,a,b]} of roads) {
    const [west,north,east,south]=row.coverage;
    if(a[0]<west || a[0]>=east || a[1]<north || a[1]>=south) continue;
    const f=(size-1)/800;
    ctx.save();
    // Colour only: the sheet's alpha carries the lamp pools, which this repaint must keep.
    ctx.globalCompositeOperation='source-atop';
    ctx.beginPath();
    for(const [r,i] of [[a,0],[b,0],[b,3],[a,3]] as const)
      ctx.lineTo(x+.5+(r[i]-west)*f,y+.5+(r[i+1]-north)*f);
    ctx.fillStyle='#958e79';
    ctx.fill();
    ctx.restore();
  }
}

export function drawCrossings(quad:Face, pavement:Face=quad) {
  for(const deck of roads) {
    drawDeckBands(deck,323.8,([a,b,c,d],colour)=>quad(a,b,c,d,colour));
    const edge=(r:number[],i:number,h:number)=>[r[i],r[i+2]-323.8+h,r[i+1]];
    const [,a,b]=deck.rows;
    quad(edge(a,0,-.8),edge(a,3,-.8),edge(b,3,-.8),edge(b,0,-.8),'#716e68');
    for(const [r,end] of [[a,deck.rows[0]],[b,deck.rows[3]]]) {
      quad(edge(end,0,.12),edge(end,3,.12),edge(end,3,-4),edge(end,0,-4),'#90897c');
      quad(edge(r,0,-.8),edge(r,3,-.8),edge(r,3,-10),edge(r,0,-10),'#aaa498');
      for(const i of [0,3])
        quad(edge(r,i,-.8),edge(end,i,-.8),edge(end,i,-10),edge(r,i,-10),'#968c77');
    }
  }

  // The eastern roof starts about 30 m before the western one. Carry
  // each bore under its own roof. Their common clip is behind both lips.
  for(const [i,line] of mains.entries()) {
    const front=i===0?mouthZ:-7719;
    const point=(w:number,h:number,z:number)=>[cross(line.pts,z)+w,bed(z)+h,z];
    const panel=(z:number,a:number,b:number,h:number,k:number,c:string)=>
      quad(point(a,h,z),point(b,h,z),point(b,k,z),point(a,k,z),c,z===clipZ?0:4);
    const strip=(a:number,h:number,b:number,k:number,c:string,z=front,end=clipZ)=>
      quad(point(a,h,z),point(b,k,z),point(b,k,end),point(a,h,end),c);
    const stone='#b7ad9b', shade='#262627';
    panel(clipZ,-3.6,3.6,-2,4.7,'#101116');
    strip(-2.5,4.7,2.5,4.7,shade);
    panel(front,-3.6,3.6,4.7,5.6,stone);
    // Shallow projecting lintel, drip edge and raised coping.
    panel(front+.32,-3.7,3.7,5.16,5.8,'#c9bdac');
    strip(-3.7,5.16,3.7,5.16,'#726d68',front+.32,front);
    strip(-3.7,5.8,3.7,5.8,stone,front+.32,front-.6);
    panel(front-.6,-3.7,3.7,5.6,5.8,'#837f79');
    for(const sign of [-1,1]) {
      const j=sign*2.5, k=sign*3.6;
      panel(front,j,k,-2,4.7,stone);
      strip(j,-2,j,4.7,shade);
      strip(k,-2,k,5.6,'#918a7d');
      const light=(z:number,h:number)=>point(j-sign*.03,h,z);
      quad(light(front-1,3.92),light(front-5,3.92),light(front-5,4.17),light(front-1,4.17),'#ffdfb8',48);
      const inset=(x:number,h:number)=>point(sign*x,h,front+.02);
      quad(inset(2.32,4.77),inset(1.13,4.77),inset(1.13,5),inset(2.32,5),'#ffdfb8',48);
      // Battered returns either side of the opening.
      const foot=front+7;
      for(const w of [j,k])
        quad(point(w,-2,front),point(w,4.7,front),point(w,.15,foot),point(w,-2,foot),'#a89e8f',2);
      quad(point(j,4.7,front),point(k,4.7,front),point(k,.15,foot),point(j,.15,foot),stone,3);
    }
  }
  // B2 class 2 elevations across the closed bores at station -140 m
  // are 266.0..266.6 m. Extend the street across the roofs, with a
  // vertical return to the open cut at each of the two staggered lips.
  const x0=(cross(mains[0].pts,stationZ)+cross(mains[1].pts,stationZ))/2;
  const street=(x:number,z:number,h=6.4)=>[x,bed(z)+h,z];
  const edge=(i:number,z:number,w:number,h=6.4)=>street(cross(mains[i].pts,z)+w,z,h);
  const back=clipZ-15;
  const paving='#aaa595', stone='#9c9587';
  const join=(i:number,z:number,h=6.4)=>edge(i,z,i?-3.6:3.6,h);
  const skirt=(a:number[],b:number[])=>{
    const lower=([x,y,z]:number[])=>[x,y-2,z];
    quad(a,b,lower(b),lower(a),stone);
  };
  pavement(join(0,mouthZ),join(1,mouthZ),join(1,back),join(0,back),paving);
  skirt(join(0,back),join(1,back));
  quad(join(0,mouthZ,-2),join(1,mouthZ,-2),join(1,mouthZ),join(0,mouthZ),stone);
  for(const i of [0,1]) {
    const front=i?-7719:mouthZ;
    const sign=i?1:-1;
    const wall=(z:number,h=6.4)=>edge(i,z,sign*3.6,h);
    const side=(w:number,z:number,h=6.4)=>street(x0+(1+sign*w-.218*(z-stationZ))/.976,z,h);
    const inner=(z:number,h=6.4)=>side(16,z,h);
    const outer=(z:number)=>side(22,z);
    // End exactly on the two corners of the six-metre station apron.
    const corner=(w:number,h=6.4)=>{
      const x=1+sign*w;
      return street(x0+.976*x+.218*99,stationZ-.976*99+.218*x,h);
    };
    // Share the lip vertex with both paving panels. A single long
    // edge across the change in grade left a dotted crack in the ink.
    pavement(corner(16),corner(22),outer(front),inner(front),paving);
    const cover=(a:number,b:number)=>{
      pavement(inner(a),outer(a),outer(b),inner(b),paving);
      pavement(inner(a),wall(a),wall(b),inner(b),paving);
      pavement(wall(a),join(i,a),join(i,b),wall(b),paving);
      skirt(outer(a),outer(b));
    };
    if(i) cover(front,mouthZ);
    cover(mouthZ,back);
    skirt(corner(22),outer(front));
    skirt(outer(back),inner(back));
    skirt(inner(back),wall(back));
    skirt(wall(back),join(i,back));
    quad(corner(16,-2),corner(16),inner(front),inner(front,-2),stone);
    quad(inner(front,-2),wall(front,-2),wall(front),inner(front),stone);
    quad(wall(front,5.6),join(i,front,5.6),join(i,front),wall(front),'#b7ad9b');
    if(i) quad(join(i,front,5.6),join(i,mouthZ,5.6),join(i,mouthZ),join(i,front),stone);
  }
}
