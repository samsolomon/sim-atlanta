// Overture 2026-11-18 rail and OpenStreetMap waterways, in City metres.
// Source IDs, clipping, inferred dimensions and licence in the #1614 handoff.
import survey from './atlanta-terminal.json';
import type { GroundAt } from './buckhead-bores';
import type { Box } from './packets';

export const terminalTriangles = {low:64, high:64+2450};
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
  // All four lines run from the survey limit towards a junction. Paint
  // one continuous water colour so no bank stripe cuts across a mouth.
  for (const {path,width} of channels) {
    const [u,v]=path[0], [h,k]=path[path===clearCreek?2:1];
    const scale=(path===clearCreek?31:68)/Math.hypot(h-u,k-v);
    const fade=ctx.createLinearGradient(X(u),Y(v),X(u+(h-u)*scale),Y(v+(k-v)*scale));
    fade.addColorStop(0,'#908b6800');
    fade.addColorStop(1,'#908b68');
    stroke(path,width*sz,fade);
  }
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

type Quad = (a:number[],b:number[],c:number[],d:number[],colour:string)=>void;

// Only the flagged Clear Creek span is elevated. Heights are inferred
// from both banks. Peachtree runs alongside the line at Armour.
export function drawTerminalSpan(quad:Quad) {
  const [x,z]=span[0], [u,v]=span[span.length-1];
  const length=Math.hypot(u-x,v-z), dx=(u-x)/length, dz=(v-z)/length;
  function p(s:number,h:number,w:number) { return [x+s*dx-w*dz,h-323.8,z+s*dz+w*dx]; }
  function box(i:number,j:number,h:number,k:number,w:number,top:string,side:string) {
    const a=p(i,h,-w), b=p(i,h,w), d=p(j,h,-w), e=p(j,h,w);
    const f=p(i,k,-w), g=p(i,k,w), m=p(j,k,-w), n=p(j,k,w);
    quad(a,b,e,d,top); quad(m,n,g,f,side);
    quad(a,d,m,f,side); quad(b,g,n,e,side);
    quad(a,f,g,b,side); quad(d,e,n,m,side);
  }
  box(0,length,245.62,244.4,2.22,'#948976','#665e54');
  for (const [i,j] of [[-4,2],[length-2,length+6]]) box(i,j,245.59,237,2.35,'#928875','#867e72');
  for (const sign of [-1,1]) {
    const w=sign*.7175, edge=sign*2.11;
    quad(p(-4,245.69,w-.08),p(-4,245.69,w+.08),p(length+6,245.69,w+.08),p(length+6,245.69,w-.08),'#484542');
    quad(p(0,245.72,edge-.1),p(0,245.72,edge+.1),p(length,245.72,edge+.1),p(length,245.72,edge-.1),'#a29b8e');
  }
}

// Group by height so a terrain swap can reseat each layer in place.
// No new draw, vertex lookup table or dependence on the current colours.
export function drawTerminalRails(quad:Quad,ground:GroundAt,vertex:()=>number) {
  const layers=[];
  for (const lift of [.09,.14,.21]) {
    const start=vertex();
    for (const path of [west,east]) for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], [u,v]=path[i], length=Math.hypot(u-x,v-z), steps=Math.ceil(length/5.51);
      const at=(t:number,w:number)=>{
        const a=x+(u-x)*t/steps-w*(v-z)/length, b=z+(v-z)*t/steps+w*(u-x)/length;
        const height=ground(a,Math.min(-6500.01,b));
        if (height===null) throw Error('Missing Atlanta Terminal terrain');
        return [a,height+lift,b];
      };
      for (let j=0;j<steps;j++) {
        const X=x+(u-x)*j/steps, end=X<822 || X>2810;
        if (lift===.09) {
          if (end || X<943) quad(at(j,-2.04),at(j,2.04),at(j+1,2.04),at(j+1,-2.04),'#928774');
        } else if (lift===.14) {
          if (end) for (let m=0;m<4;m++) {
            const t=j+(m+.5)/4;
            quad(at(t-.026,-1.29),at(t-.026,1.29),at(t+.026,1.29),at(t+.026,-1.29),'#64594e');
          }
        } else for (const w of [-.7175,.7175])
          quad(at(j,w-.1),at(j,w+.1),at(j+1,w+.1),at(j+1,w-.1),'#403c39');
      }
    }
    layers.push({start,end:vertex(),lift});
  }
  return layers;
}
