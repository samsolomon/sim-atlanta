import { ladderLinks, storageRoads, westSpineEnd } from '../../models/landmarks/armour-yard-plan';
import { shopRoads } from '../../models/landmarks/armour-shop-plan';
import { drawArmourBuffer } from '../../models/landmarks/armour-yard';
import { Line, type Builder, type P2 } from '../../vignette/geom';
import { armourRailhead, armourWorld } from './armour-track';

declare const __CITY_STRIP_TEST__: boolean;

export function fanStudy() {
  if (typeof __CITY_STRIP_TEST__ === 'undefined' || !__CITY_STRIP_TEST__ || typeof location === 'undefined') return;
  const choice = new URLSearchParams(location.search).get('fan');
  if (choice === 'paint' || choice === 'ribbon' || choice === 'high') return choice;
}

export function extraBerths() {
  return storageRoads.filter(r=>[429222737,429222738,429222739,429222751].includes(r.way))
    .map(r=>new Line(r.points.map(armourWorld)));
}

function additions() {
  const outer = storageRoads.find(r=>r.way===429222751)!.points;
  const split = (u:number)=>outer.findIndex(p=>p[0]===u);
  // City already has the centre of the ladder and road seven from the west sill.
  const roads:P2[][] = [
    [westSpineEnd,...outer.slice(0,split(ladderLinks[3].at(-1)![0])+1)],
    outer.slice(split(shopRoads[6].east.at(-1)![0])),
    ...shopRoads.map(({west,passage,east},i)=>[...west.slice().reverse(),...(i===6?[passage[0]]:[...passage,...east])]),
    ladderLinks[0],ladderLinks[2],
    ...storageRoads.filter(r=>[429222737,429222738,429222739].includes(r.way)).map(r=>r.points),
  ];
  return roads.map(path=>new Line(path.map(armourWorld)));
}

export function drawFanStudy(body:Builder, mode:NonNullable<ReturnType<typeof fanStudy>>) {
  const paths=additions();
  for(const line of extraBerths()) {
    const s=line.length-.48;
    drawArmourBuffer(body,line,s,false,armourRailhead(line,s),false);
  }
  const west=paths[0];
  drawArmourBuffer(body,west,west.cum[1],true,armourRailhead(west,west.cum[1]),false);
  if(mode==='paint') return;
  for(const line of paths) {
    function edge(s:number, offset:number, lift:number) {
      const p=line.at(s);
      return [p.x+p.nx*offset,armourRailhead(line,s)+lift,p.z+p.nz*offset];
    }
    function band(a:number,b:number,c:number,w:number,y:number,colour:string) {
      body.quad(edge(a,c+w,y),edge(a,c-w,y),edge(b,c-w,y),edge(b,c+w,y),colour);
    }
    for(let i=1;i<line.cum.length;i++) {
      const a=line.cum[i-1], b=line.cum[i];
      band(a,b,0,1.6,-.07,'#756d62');
      for(const c of [-.7175,.7175]) band(a,b,c,.10,0,'#d3c9b5');
    }
    if(mode==='high') for(let s=1.2;s+.12<line.length;s+=2.4) band(s-.12,s+.12,0,1.22,-.035,'#4f4438');
  }
}

export function paintFanStudy(ctx:CanvasRenderingContext2D, bounds:readonly number[], x:number,y:number,size:number) {
  const [left,top,right,bottom]=bounds;
  if(bottom!==-6500 || right<1500 || left>2300 || fanStudy()!=='paint') return;
  ctx.save();
  ctx.globalCompositeOperation="source-atop";
  ctx.beginPath();
  ctx.rect(x,y,size,size);
  ctx.clip();
  const scale=(size-1)/800;
  ctx.translate(x+.5,y+.5);
  ctx.scale(scale,scale);
  ctx.translate(-left,-top);
  const paths=additions();
  for(const [offset,width,tint] of [[0,3.2,'#655e55'],[-.7175,.25,'#d3c9b5'],[.7175,.25,'#d3c9b5']] as const) {
    ctx.strokeStyle=tint;
    ctx.lineWidth=width;
    ctx.beginPath();
    for(const line of paths) line.cum.forEach((s,i)=>{
      const p=line.at(s), u=p.x+p.nx*offset, v=p.z+p.nz*offset;
      if(i) ctx.lineTo(u,v);
      else ctx.moveTo(u,v);
    });
    ctx.stroke();
  }
  ctx.restore();
}
