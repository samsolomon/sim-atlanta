import { CAR_FLOOR, CAR_WIDTH } from '../../vignette/cq400';
import { bed, cross, gradeCuts, mains, stationZ } from './north-track';

export type Gain = number | [number,number,number,number];
export type Face = (a:number[],b:number[],c:number[],d:number[],colour:string,gain?:Gain)=>void;

// Bend the rail-kit Lindbergh section onto the two running lines. The
// platform edges follow each chord. The concourse runs on a straight
// local grid, with the same fall as the track below it.
export function drawLindbergh(quad:Face, pavement:Face=quad) {
  const floor=.07+CAR_FLOOR, lip=CAR_WIDTH/2+.13;
  const north=stationZ-92.2, south=stationZ+92.2;
  const posts=[49,66,83];
  const localZ=(x:number,u:number)=>stationZ+.976*u+.218*x;
  function edges(z:number) {
    const [l,r]=mains.map(m=>cross(m.pts,z));
    const d=lip/.976;
    return [l+d,r-d,r+d,r+d+6/.976];
  }
  const stone='#b7b2a5', metal='#595b60', cream='#e2ded0', tile='#b3a99a', stripe='#eeca69';
  for(const j of [0,2]) {
    // Split each platform under its own masts and halfway between them.
    // The local grid rotates the side platform south of the island.
    const masts=posts.map(u=>localZ(j?11:0,u));
    const lighting=masts.flatMap(z=>[z-.976*8.5,z]);
    const cuts=[north,...[...gradeCuts,...lighting,...mains.flatMap(m=>m.pts.map(p=>p[1]))]
      .filter(z=>z>north && z<south).sort((a,b)=>a-b),south];
    for(let i=1;i<cuts.length;i++) {
      const a=cuts[i-1], b=cuts[i];
      const p=(z:number,right:number,h:number,w=0)=>[edges(z)[j+right]+w,bed(z)+h,z];
      for(const k of [0,1]) {
        quad(p(a,k,-2),p(b,k,-2),p(b,k,floor),p(a,k,floor),stone);
        if(j && k) continue;
        const w=k?-.37:.37;
        quad(p(a,k,floor+.02),p(b,k,floor+.02),p(b,k,floor+.02,w),p(a,k,floor+.02,w),stripe,1.8);
      }
      const light=(z:number)=>{
        const distance=Math.min(...masts.map(v=>Math.abs(z-v)));
        return -(.08+2.5/(1+(distance/3.6)**2));
      };
      quad(p(a,0,floor),p(a,1,floor),p(b,1,floor),p(b,0,floor),tile,[light(a),light(a),light(b),light(b)]);
      for(const z of [a,b]) if(z===north || z===south)
        quad(p(z,0,-2),p(z,1,-2),p(z,1,floor),p(z,0,floor),stone);
    }
  }

  const x0=mains.reduce((s,m)=>s+cross(m.pts,stationZ)/2,0);
  function point(x:number,u:number,h:number) {
    const z=localZ(x,u);
    return [x0+.976*x-.218*u,bed(z)+h,z];
  }
  function slab(x:number,u:number,w:number,l:number,y:number,h:number,c:string,caps:'both'|'top'|'bottom'|'none'='both', tops:Face=quad) {
    const ring=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const p=(i:number,t:number)=>point(x+ring[i%4][0]*w/2,u+ring[i%4][1]*l/2,y+t);
    for(let i=0;i<4;i++) quad(p(i,0),p(i+1,0),p(i+1,h),p(i,h),c);
    if(caps==='both' || caps==='bottom') quad(p(0,0),p(1,0),p(2,0),p(3,0),c);
    if(caps==='both' || caps==='top') tops(p(0,h),p(1,h),p(2,h),p(3,h),c);
  }
  const street=6.4;
  const plazaMasts = [-52,-38,-24,-10,35];
  const plazaEdges = [-15,-7,1,9,17];
  const plazaCuts = [-58,-52,-45,-38,-31,-24,-17,-10,-4,28,35,41];
  // Subdivide the existing deck within its footprint. The samples under
  // the ten lamps stay in the shared rail draw and fade to the deck edges.
  slab(1,-29,32,140,street-.6,.6,stone,'bottom');
  const plazaLight = (x:number,u:number) => {
    const distance = Math.hypot(Math.abs(Math.abs(x-1)-8), Math.min(...plazaMasts.map(m=>Math.abs(u-m))));
    return -2.7 * Math.max(0,1-distance/6.5) ** 2;
  };
  pavement(point(-15,-99,street),point(17,-99,street),point(17,-58,street),point(-15,-58,street),stone,[0,0,0,0]);
  for (let j=1;j<plazaCuts.length;j++) for(let i=1;i<plazaEdges.length;i++) {
    const a=plazaEdges[i-1], b=plazaEdges[i], u=plazaCuts[j-1], v=plazaCuts[j];
    pavement(point(a,u,street),point(b,u,street),point(b,v,street),point(a,v,street),stone,
      [plazaLight(a,u),plazaLight(b,u),plazaLight(b,v),plazaLight(a,v)]);
  }
  // Return the plaza edges to street level on both sides of
  // the cut. Step down before the northern pocket turnouts.
  // The deck and fixture housings cover the post ends. Leave those
  // internal faces out to pay for the extra deck samples.
  for(const s of [-1,1]) {
    const edge=1+s*16;
    slab(edge+s*3,13,6,224,-2,street+2,'#9a9487','both',pavement);
    for(const [a,b] of [[-99,-92],[41,125]]) {
      slab(edge,(a+b)/2,.45,b-a,street,1,'#898479');
      slab(edge,(a+b)/2,.55,b-a,street+1,.15,cream);
      // The west north-end strip carries the north bus loop.
      if (s > 0 || a !== -99) slab(edge+s*4,(a+b)/2,2,b-a,street,.7,'#767c50');
    }
    for(let i=0;i<2;i++) {
      const top=street*(2-i)/3;
      slab(edge+s*3,130+i*10,6,10,-2,top+2,stone);
      slab(edge+s*3,130+i*10,5,10,top,.45,'#767c50');
    }
    slab(1+s*11,-31,3.5,46,street,.4,'#aaa190');
    slab(1+s*11,-31,3,45,street+.4,.32,'#788252');
    for(const z of plazaMasts) {
      const x=1+s*8;
      slab(x,z,.22,.22,street,3.5,metal,'none');
      slab(x,z,1.45,.8,street+3.5,.18,metal);
      // Visible rim of the downward-facing lamp.
      const rim=(w:number,h:number)=>point(x+w,z+.41,street+h);
      quad(rim(-.65,3.36),rim(.65,3.36),rim(.65,3.5),rim(-.65,3.5),'#fff3da',54);
      const p=(w:number,v:number)=>point(x+w,z+v,street+3.43);
      quad(p(-.65,-.35),p(.65,-.35),p(.65,.35),p(-.65,.35),'#fff3da',54);
    }
  }
  for(const z of [-59,-54,-8,-3,32,37]) slab(1,z,32,.35,street,.03,cream);
  for(const x of [0,11]) {
    for(const u of [-88,-55,-20,15,38]) slab(x,u,.65,.65,floor,street-.6-floor,stone,'none');
    // South of the concourse both platforms are open to the sky.
    // Twin heads on a single mast, with a lit underside and rim.
    for(const u of posts) {
      const p=(w:number,v:number,h:number)=>point(x+w,u+v,h);
      slab(x,u,.22,.22,floor,5,metal,'top');
      for(const side of [-1,1]) {
        const tip=side*1.28;
        quad(p(0,0,floor+4.82),p(tip*.42,0,floor+4.72),p(tip*.42,0,floor+4.88),p(0,0,floor+5),metal);
        quad(p(tip,-.21,floor+4.6),p(tip,.21,floor+4.6),p(tip*.42,.21,floor+4.7),p(tip*.42,-.21,floor+4.7),'#fff2d9',68);
        quad(p(tip,.21,floor+4.6),p(tip,.21,floor+4.79),p(tip*.42,.21,floor+4.89),p(tip*.42,.21,floor+4.7),'#fff2d9',68);
      }
    }
  }
  // Two entrance halls. A folded fascia projects past the glazed ends.
  // The two clerestories sit over a green band and clear entry glazing.
  for(const u of [-77,14]) {
    const eave=street+5.55;
    const profile=[[-16,0],[-12,0],[-5,1.75],[7,1.75],[14,0],[18,0]];
    for(let i=1;i<profile.length;i++) {
      const [a,h]=profile[i-1], [b,k]=profile[i];
      const l=(v:number,y:number)=>point(a,u+v,eave+h+y);
      const r=(v:number,y:number)=>point(b,u+v,eave+k+y);
      for(const y of [0,.48]) quad(l(-15,y),r(-15,y),r(15,y),l(15,y),metal);
      // Standing seams catch light across the folded metal roof.
      for(let z=-12;z<=12;z+=4) quad(l(z,.49),r(z,.49),r(z+.13,.49),l(z+.13,.49),'#77808a');
      for(const s of [-1,1]) {
        const v=s*15;
        quad(l(v,0),r(v,0),r(v,.48),l(v,.48),metal);
        quad(l(v+s*.02,.29),r(v+s*.02,.29),r(v+s*.02,.45),l(v+s*.02,.45),cream);
        if(h+k) quad(point(a,u+s*12,eave-.03),point(b,u+s*12,eave-.03),r(s*12,0),l(s*12,0),'#74538e',21);
      }
    }
    for(const s of [-1,1]) {
      const side=1+s*14;
      quad(point(side,u-12,street),point(side,u+12,street),point(side,u+12,eave),point(side,u-12,eave),'#395468',3);
      slab(side,u,.34,24,.1+street,1.1,stone);
      for(let v=-12;v<=12;v+=4) slab(side,u+v,.28,.22,street,5.55,metal);
      const end=u+s*12;
      slab(1,end+s*.95,13,1.9,street+2.5,.25,metal);
      for(let x=-4;x<=6;x+=2) {
        const p=(w:number,h:number)=>point(x+w,end+s*.18,street+h);
        quad(p(-.93,0),p(.93,0),p(.93,2.5),p(-.93,2.5),'#233c48',3);
        const q=(w:number,h:number)=>point(x+w,end+s*.2,street+h);
        quad(q(-.83,.91),q(.83,.91),q(.83,1.04),q(-.83,1.04),cream);
      }
      for(const x of [-4,1,6]) {
        const p=(w:number,h:number)=>point(x+w,end+s*1.91,street+h);
        quad(p(-.72,2.46),p(.72,2.46),p(.72,2.67),p(-.72,2.67),'#fff3da',54);
      }
      for(const [h,k,c,g] of [[0,2.5,'#656e74',6],[2.5,3.85,'#286d3e',26],[3.85,5.55,'#355f90',16]] as const) {
        const p=(x:number,y:number)=>point(x,end,street+y);
        quad(p(-13,h),p(15,h),p(15,k),p(-13,k),c,g);
        slab(1,end,28,.28,street+k-.13,.13,'#273844');
      }
      for(let x=-13;x<=15;x+=3.5) slab(x,end,.17,.26,street,5.55,'#273844');
      // Round flanking columns and caps under the projecting eaves.
      for(const x of [-12,14]) {
        for(let j=0;j<8;j++) {
          const p=(i:number,r:number,h:number)=>point(x+r*Math.cos(i*Math.PI/4),end+s*1.75+r*Math.sin(i*Math.PI/4),h);
          quad(p(j,.48,street),p(j+1,.48,street),p(j+1,.48,eave-.55),p(j,.48,eave-.55),cream);
          quad(p(j,.48,eave-.55),p(j+1,.48,eave-.55),p(j+1,.71,eave+.1),p(j,.71,eave+.1),stone);
        }
      }
      for(const x of [-9,-3,5,11]) {
        const y=eave+Math.min(1.75,(13-Math.abs(x-1))*.25)-.12;
        const p=(w:number,v:number)=>point(x+w,end+s*1.9+v,y);
        quad(p(-.35,-.35),p(.35,-.35),p(.35,.35),p(-.35,.35),'#fff3da',72);
      }
      const x=1+s*17;
      quad(point(x,u-15,eave),point(x,u+15,eave),point(x,u+15,eave+.48),point(x,u-15,eave+.48),metal);
    }
  }
}
