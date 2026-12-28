import { drawDeckBands } from '../../terrain/street-bridges';
import { bed, clipZ, cross, mains, mouthZ } from './north-track';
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
    ctx.beginPath();
    for(const [r,i] of [[a,0],[b,0],[b,3],[a,3]] as const)
      ctx.lineTo(x+.5+(r[i]-west)*f,y+.5+(r[i+1]-north)*f);
    ctx.fillStyle='#958e79';
    ctx.fill();
    ctx.restore();
  }
}

export function drawCrossings(quad:Face) {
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
    strip(-3.6,5.6,3.6,5.6,'#9f9889');
    panel(front,-3.6,3.6,4.7,5.6,stone);
    // Shallow projecting lintel, drip edge and raised coping.
    panel(front+.32,-3.7,3.7,5.16,5.8,'#c9bdac');
    strip(-3.7,5.16,3.7,5.16,'#726d68',front+.32,front);
    strip(-3.7,5.8,3.7,5.8,stone,front+.32,front-.6);
    panel(front-.6,-3.7,3.7,5.6,5.8,'#837f79');
    for(const sign of [-1,1]) {
      const j=sign*2.5, k=sign*3.6;
      strip(k,5.6,k,5.95,stone);
      strip(k,5.95,k-sign*.3,5.95,'#cec3ae');
      strip(k-sign*.3,5.95,k-sign*.3,5.6,'#847e72');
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
  // Both tubes disappear under one retained bank. Join the staggered
  // roofs at the shorter hood and run the fill back into the ground.
  const edge=(i:number,w:number,z:number,h:number)=>[cross(mains[i].pts,z)+w,bed(z)+h,z];
  const left=(z:number,h:number)=>edge(0,3.6,z,h);
  const right=(z:number,h:number)=>edge(1,-3.6,z,h);
  quad(left(mouthZ,5.6),right(mouthZ,5.6),right(clipZ,5.6),left(clipZ,5.6),'#9e9989');
  quad(left(mouthZ,-2),right(mouthZ,-2),right(mouthZ,5.6),left(mouthZ,5.6),'#9c9587');
  quad(left(mouthZ+.1,4.9),right(mouthZ+.1,4.9),right(mouthZ+.1,5.6),left(mouthZ+.1,5.6),'#baaf99');
  const bank=(side:number,z:number,h:number,w=3.6)=>edge(side,side?w:-w,z,h);
  const rear=clipZ-30;
  quad(bank(0,clipZ,5.6),bank(1,clipZ,5.6),bank(1,rear,-1,7),bank(0,rear,-1,7),'#989576');
  for (const side of [0,1]) {
    // A shoulder runs from the coping down into the cut, tapering
    // around each wing. Return the turf behind the common black caps.
    const front=side ? -7719 : mouthZ;
    const shoulder=(z:number,h:number,w:number)=>bank(side,z,h,w);
    const toe=(z:number)=>shoulder(z,-2,16);
    const a=shoulder(front,5.6,3.6), b=shoulder(clipZ,5.6,3.6);
    const c=shoulder(rear,-1,7), d=shoulder(front+7,-.1,3.6);
    quad(a,b,shoulder(clipZ,4.9,7),shoulder(front,4.9,7),'#82835b');
    quad(shoulder(front,4.9,7),shoulder(clipZ,4.9,7),toe(clipZ),toe(front),'#999568');
    quad(b,c,shoulder(rear,-1.2,10),shoulder(clipZ,4.9,7),'#85845a');
    quad(shoulder(clipZ,4.9,7),shoulder(rear,-1.2,10),toe(rear),toe(clipZ),'#999568');
    quad(a,shoulder(front,4.9,7),toe(front),d,'#82835b');
  }
}
