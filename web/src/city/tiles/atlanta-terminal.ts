// Overture 2026-11-18 rail and OpenStreetMap waterways, in City metres.
// Source IDs, clipping, inferred dimensions and licence in the #1614 handoff.
import survey from './atlanta-terminal.json';
import type { GroundAt } from './buckhead-bores';
import type { Box } from './packets';

export const terminalTriangles = {low:64, high:3100};
const {west, east, span, peachtree, northFork, southFork, clearCreek} = survey;
const channels = [
  {path:peachtree,width:10}, {path:northFork,width:6},
  {path:southFork,width:6}, {path:clearCreek,width:5},
];
const corridors = [...channels, ...[west,span,east].map(path=>({path,width:4.2}))];

// Use the same rounded South Fork for the crowns on the parent chart
// and for actual trunks on the detailed leaves.
export function terminalClearance(x:number,z:number,radius:number) {
  if (z < -7230 || x < 470 || x > 3130) return false;
  for (const {path,width} of corridors) {
    const w=width/2+1.2+radius*.45;
    for (let i=1;i<path.length;i++) {
      const [u,v]=path[i-1], [a,b]=path[i];
      if (x<Math.min(u,a)-w || x>Math.max(u,a)+w || z<Math.min(v,b)-w || z>Math.max(v,b)+w) continue;
      const dx=a-u, dz=b-v;
      const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
      if ((x-u-t*dx)**2+(z-v-t*dz)**2<w*w) return true;
    }
  }
  return false;
}

export function paintTerminal(ctx:CanvasRenderingContext2D, bounds:Box, x:number, y:number, size:number, low:boolean) {
  const [left,top,right,bottom]=bounds;
  if (bottom!==-6500 || right<490) return;
  const sx=(size-1)/(right-left), sz=(size-1)/(bottom-top);
  const X=(u:number)=>x+.5+(u-left)*sx, Y=(v:number)=>y+.5+(v-top)*sz;
  function stroke(path:number[][],width:number,colour:string|CanvasGradient) {
    ctx.beginPath();
    ctx.moveTo(X(path[0][0]),Y(path[0][1]));
    for (let i=1;i<path.length;i++) ctx.lineTo(X(path[i][0]),Y(path[i][1]));
    ctx.lineWidth=width;
    ctx.strokeStyle=colour;
    ctx.stroke();
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,size,size);
  ctx.clip();
  ctx.globalCompositeOperation='source-atop'; // preserve the lamp channel
  ctx.lineCap=ctx.lineJoin='round';
  ctx.save();
  // Piedmont's two carriageways are painted here. Leave the road above water.
  if (left<=2286 && right>=2286) {
    ctx.beginPath();
    ctx.rect(x,y,size,size);
    ctx.moveTo(X(2286-.15*36-11),Y(-7038-36));
    for (const [d,offset] of [[-36,11],[36,11],[36,-11]])
      ctx.lineTo(X(2286+.15*d+offset),Y(-7038+d));
    ctx.closePath();
    ctx.clip('evenodd');
  }
  // Infer small width changes along the mapped centre lines. Build in
  // metres so the narrow east tile, parent chart and sharp grid agree.
  // Paint all banks before any water to leave the branch mouths open.
  const streams=channels.map(({path,width})=>{
    const points:number[][]=[];
    for (let i=1;i<path.length;i++) {
      const [a,b]=path[i-1], [c,d]=path[i], steps=Math.ceil(Math.hypot(c-a,d-b)/6);
      for (let j=0;j<steps;j++) points.push([a+(c-a)*j/steps,b+(d-b)*j/steps]);
    }
    points.push(path[path.length-1]);
    const edge=(side:number)=>points.map(([a,b],i)=>{
      const [p,q]=points[Math.max(i-1,0)], [r,s]=points[Math.min(i+1,points.length-1)];
      const half=width*.5*(.96+.1*Math.sin(a*.064+b*.037)+.055*Math.cos(b*.13-a*.047));
      const w=side*half/Math.hypot(r-p,s-q);
      return [a+(q-s)*w,b+(r-p)*w];
    });
    const [u,v]=path[0], [h,k]=path[path===clearCreek?2:1];
    const scale=(path===clearCreek?31:68)/Math.hypot(h-u,k-v);
    return {outline:[...edge(1),...edge(-1).reverse()],u,v,du:(h-u)*scale,dv:(k-v)*scale};
  });
  function layer(colour:string,offset:number) {
    for (const {outline,u,v,du,dv} of streams) {
      const fade=ctx.createLinearGradient(X(u),Y(v),X(u+du),Y(v+dv));
      fade.addColorStop(0,colour+'00');
      fade.addColorStop(1,colour);
      ctx.beginPath();
      for (const [a,b] of outline) ctx.lineTo(X(a+offset*.5),Y(b+offset));
      ctx.closePath();
      ctx.fillStyle=fade;
      ctx.fill();
    }
  }
  layer('#333d37',-1.95);
  layer('#c8ba99',1.64);
  layer('#5f6b68',0);
  ctx.restore();
  // Extend the tangent through the half-texel rim, stopping at the clip.
  for (const path of [west,east]) {
    const j=path===west?0:path.length-1;
    const [u,v]=path[j], [a,b]=path[j===0?1:j-1];
    const points=path.slice();
    points[j]=[u+(u-a)*6/(v-b),v+6];
    stroke(points,Math.max(4.05*sz,low?1.11:0),low?(size<=192?'#655b55':'#706456'):'#837869');
  }
  ctx.restore();
}

type Quad = (a:number[],b:number[],c:number[],d:number[],colour:string,edge?:number,join?:boolean)=>void;

// Only the flagged Clear Creek span is elevated. Heights are inferred
// from both banks. Peachtree runs alongside the line at Armour.
function drawTerminalSpan(quad:Quad,left:number,right:number,high:boolean) {
  const [x,z]=span[0], [u,v]=span[span.length-1];
  const length=Math.hypot(u-x,v-z), dx=(u-x)/length, dz=(v-z)/length;
  function p(s:number,h:number,w:number) {
    const grade=left+(right-left)*(s+4)/(length+10);
    return [x+s*dx-w*dz,grade+h,z+s*dz+w*dx];
  }
  function box(i:number,j:number,h:number,k:number,w:number,top:string,side:string) {
    const a=p(i,h,-w), b=p(i,h,w), d=p(j,h,-w), e=p(j,h,w);
    const f=p(i,k,-w), g=p(i,k,w), m=p(j,k,-w), n=p(j,k,w);
    quad(a,b,e,d,top); quad(m,n,g,f,side);
    quad(a,d,m,f,side); quad(b,g,n,e,side);
    quad(a,f,g,b,side); quad(d,e,n,m,side);
  }
  box(0,length,.12,-1.1,2.22,high?'#7a746a':'#948976','#665e54');
  for (const [i,j] of [[-4,2],[length-2,length+6]]) box(i,j,.09,-8.5,2.35,high?'#7a746a':'#928875','#867e72');
  if (high) {
    const count=Math.round((length+10)/.8);
    for(let i=0;i<count;i++){
      const s=-4+(i+.5)*(length+10)/count;
      quad(p(s-.1,.165,-1.35),p(s-.1,.165,1.35),p(s+.1,.165,1.35),p(s+.1,.165,-1.35),'#523f33');
    }
  }
  for (const sign of [-1,1]) {
    const w=sign*.7175, edge=sign*2.11;
    quad(p(-4,.21,w-.08),p(-4,.21,w+.08),p(length+6,.21,w+.08),p(length+6,.21,w-.08),high?'#a69b8c':'#484542');
    quad(p(0,.24,edge-.1),p(0,.24,edge+.1),p(length,.24,edge+.1),p(length,.24,edge-.1),'#a29b8e');
  }
}

// End each approach on the outer edge of the abutment. The two banks
// change elevation when the coarse terrain gives way to the 5 m grid.
const [ax,az]=span[0], [bx,bz]=span[span.length-1];
const length=Math.hypot(bx-ax,bz-az);
const bank=(s:number)=>[ax+s*(bx-ax)/length,az+s*(bz-az)/length];
const approaches=[[west[0],bank(-4)],[bank(length+6),...east.slice(2)]];

// Share a height profile across the bed, sleepers and rails. Low only
// needs the bank samples since the approaches are painted.
export function drawTerminalRails(quad:Quad,ground:GroundAt,high:boolean) {
  function approach(path:number[][],west:boolean) {
    const profile:number[]=[];

    for (const draw of [false,true]) {
      let index=0;
      for (let i=1;i<path.length;i++) {
        const [x,z]=path[i-1], [u,v]=path[i], length=Math.hypot(u-x,v-z), steps=Math.ceil(length/5.51);
        const dx=(u-x)/steps, dz=(v-z)/steps, nx=(z-v)/length, nz=(u-x)/length;
        const section=(t:number,bed:boolean)=>{
          let h=-Infinity;
          for (const w of bed ? [-2.04,-1,0,1,2.04] : [-.82,.82]) {
            const y=ground(x+t*dx+nx*w,Math.min(-6500.01,z+t*dz+nz*w));
            if (y===null) throw Error('Missing Atlanta Terminal terrain');
            h=Math.max(h,y);
          }
          return h;
        };
        if (!high) return section(west ? steps : 0,true);
        for (let j=0;j<steps;j++,index++) {
          const X=x+j*dx, bed=X<943 || X>2810;
          if (!draw) {
            const a=profile[index] ?? section(j,bed), b=section(j+1,bed);
            // Lift both ends only by the part of a crest above their chord.
            // Sharing the boundary sample prevents a step on the next face.
            let crest=0;
            const samples=bed ? 12 : 5;
            for (let k=1;k<samples;k++) {
              const t=k/samples;
              crest=Math.max(crest,section(j+t,bed)-(a+(b-a)*t));
            }
            profile[index]=a+crest;
            profile[index+1]=b+crest;
            continue;
          }
          const a=profile[index], b=profile[index+1];
          // Match the embedded railheads of the R16 and East S1 boards
          // at z -6500. Interpolate the sleepers on that same grade.
          const at=(t:number,w:number,lift:number)=>{
            const start=west && index===0 ? -76.173+(lift-.21)*.75 : a+lift;
            const end=!west && index===profile.length-2 ? -72.4+(lift-.21)*.75 : b+lift;
            const y=start+(end-start)*t;
            return [x+(j+t)*dx+nx*w,y,z+(j+t)*dz+nz*w];
          };
          function strip(s:number,t:number,w:number,r:number,h:number,colour:string,edge?:number) {
            quad(at(s,w-r,h),at(s,w+r,h),at(t,w+r,h),at(t,w-r,h),colour,edge,edge!==undefined && j>0);
          }
          if (bed) strip(0,1,0,1.48,.09,'#7a746a');
          // Close the downhill edge on the steep banks and board joins.
          if (X<760 || X>2860 || (X>825 && X<900)) for (const w of [-1.48,1.48])
            quad(at(0,w,.09),at(1,w,.09),at(1,w,-1.5),at(0,w,-1.5),'#807465');
          if (bed) {
            const n=Math.round(length/steps/.8);
            for (let m=0;m<n;m++) {
              const t=(m+.5)/n, r=.1*steps/length;
              strip(t-r,t+r,0,1.35,.135,'#523f33');
            }
          }
          for (const w of [-.7175,.7175]) strip(0,1,w,.075,.21,'#a69b8c',w<0?0:1);
        }
      }
    }
    return profile[west ? profile.length-1 : 0];
  }
  drawTerminalSpan(quad,approach(approaches[0],true),approach(approaches[1],false),high);
}
