import { runSync } from '../../core/slice';
import { Matrix4, Vector3 } from 'three';
import { extraStorage, washRoad, northLead, returnLeg } from './armour-west';
import { bed } from './north-track';
import { landOriginY } from './upload';
import { ladderLinks, storageRoads, westSpineEnd } from '../../models/landmarks/armour-yard-plan';
import { shopRoads } from '../../models/landmarks/armour-shop-plan';
import { drawArmourBuffer } from '../../models/landmarks/armour-yard';
import { Line, type Builder, type P2 } from '../../vignette/geom';
import { sweepYardSteps } from '../rail-sweep';
import { TRACK_GAUGE } from '../../terrain/track-bed';
import { armourLayout, armourRailhead, armourWorld } from './armour-track';

function fanRoads() {
  const outer = storageRoads.find(r=>r.way===429222751)!.points;
  const split = (u:number)=>outer.findIndex(p=>p[0]===u);
  // City already has the centre of the ladder and road seven from the west sill.
  const roads:P2[][] = [
    [westSpineEnd,...outer.slice(0,split(ladderLinks[3].at(-1)![0])+1)],
    outer.slice(split(shopRoads[6].east.at(-1)![0])),
    ...shopRoads.map(({west,passage,east},i)=>[...west.slice().reverse(),...(i===6?[passage[0]]:[...passage,...east])]),
    // The first two approaches share the last run into road three.
    // Continuation of OSM 905901893, confirmed on the aerial.
    [shopRoads[0].east.at(-1)!,shopRoads[2].east.at(-2)!],
    ladderLinks[0],ladderLinks[2],
    ...storageRoads.filter(r=>[429222737,429222738,429222739].includes(r.way)).map(r=>r.points),
    ...extraStorage,washRoad,northLead,returnLeg,
  ];
  return roads;
}

export function fanLines() {
  return fanRoads().map(path=>new Line(path.map(armourWorld)));
}

// Give the shared North Line sweep both diverging branches up to the
// first clear cross sections south of the junction. Their shared node
// and the NR point use the through road tangent, as in the pocket.
const leadCut=7, curveCut=1;
// At lead point 7 the ballast shoulders still overlap. Keep both roads
// on the common grade up to the same z, where both wall pairs are clear.
const [lx,lz]=armourWorld(northLead[leadCut]);
const [sx,sz]=armourWorld(northLead[leadCut-1]);
const returnCut=armourWorld(returnLeg[curveCut]);
const fraction=(returnCut[1]-lz)/(sz-lz);
const split:P2=[lx+fraction*(sx-lx),returnCut[1]];
export function northTurnout(nr:P2[]) {
  const approach=northLead.slice(leadCut).reverse().map(armourWorld);
  const join=nr.find(([x,z])=>Math.hypot(x-approach[0][0],z-approach[0][1])<.02);
  if(!join) throw Error('Missing Armour turnout on NR');
  approach[0]=join;
  return [[...approach,split],[approach[approach.length-2],returnCut]];
}

const padHead=landOriginY+249.6+.24+.07;

// The wash straddles 429222750. The roof follows the chord between
// the two surveyed ends. The opening, eaves and tank heights are estimates.
function wash(body:Builder,line:Line) {
  const s=line.cum[7]+54;
  const p=line.at(s), y=padHead;
  const along=new Vector3(-p.dx,0,-p.dz).normalize();
  const across=new Vector3(p.dz,0,-p.dx);
  const frame=new Matrix4().makeBasis(along,across.clone().cross(along),across).setPosition(p.x,y,p.z);
  for(const side of [-1,1]) {
    body.box(25,7.8,.45,0,1.9,side*2.8,'#c0b9a3',frame);
    body.box(25,.85,.55,0,4.95,side*2.8,'#506568',frame);
  }
  body.box(25,8,8,0,2,-7,'#a59e88',frame);
  body.box(27,.52,15.2,0,6,-4,'#84a99a',frame);
  for(const x of [-7,0,7]) {
    const at=(i:number,h:number)=>new Vector3(x+2.35*Math.cos(i*Math.PI/4),h,-15+2.35*Math.sin(i*Math.PI/4)).applyMatrix4(frame).toArray();
    const centre=new Vector3(x,6.6,-15).applyMatrix4(frame).toArray();
    for(let i=0;i<8;i++) {
      body.quad(at(i,-3),at(i,6.6),at(i+1,6.6),at(i+1,-3),'#adb3b2');
      body.tri(centre,at(i+1,6.6),at(i,6.6),'#e7e5da');
    }
  }
}

export function drawFan(...args: Parameters<typeof drawFanSteps>) {
  return runSync(drawFanSteps(...args));
}

export function* drawFanSteps(body:Builder, high:boolean, north=true) {
  const paths=fanLines();
  const west=paths[0], lead=paths.at(-2)!, curve=paths.at(-1)!, washLine=paths.at(-3)!;
  const extras=paths.slice(-10,-3);
  wash(body,washLine);
  for(const line of [...extras,washLine]) {
    const end=line.length-.48;
    drawArmourBuffer(body,line,end,false,line===washLine ? padHead : armourRailhead(line,end),false);
  }
  drawArmourBuffer(body,west,.48,true,padHead,false);
  const rings=new Map<string,P2>();
  const roads=[...armourLayout().padRoads,...fanRoads().slice(0,-2)].map(road=>{
    const ordered=road[0][0]<road.at(-1)![0] ? road : road.slice().reverse();
    return ordered.map(([u,v])=>{
      const key=u+','+v;
      if(!rings.has(key))rings.set(key,[-v,u]);
      return rings.get(key)!;
    });
  });
  // The west stops face diagonally across the sweep. Terminate both
  // ballast and rails normal to their centre line at each bumper.
  const stops=[roads.at(-1)!,roads[armourLayout().padRoads.length]];
  const point=([x,y,u]:number[])=>{
    for(const [[a,t],[b,v]] of stops) if(u===t){
      const slope=(b-a)/(v-t);
      const w=(x-a)/(1+slope*slope);
      x=a+w;
      u-=slope*w;
    }
    const [east,z]=armourWorld([u,-x]);
    return [east,padHead+y,z];
  };
  yield* sweepYardSteps({quad(a,b,c,d,colour){
    body.quad(point(a),point(b),point(c),point(d),colour);
  }},roads,TRACK_GAUGE,high);
  if(!north)return;
  for(const line of [lead,curve]) {
    function top(s:number) {
      // Match NR at the northern switch and the yard grade at both south ends.
      const z=line.at(s).z;
      const y=bed(z)+.07;
      if(line===lead) return y+(armourRailhead(line,0)-bed(line.at(0).z)-.07)*Math.max(0,1-s/170);
      const f=s/line.length;
      return y+(armourRailhead(line,line.length)-bed(line.at(line.length).z)-.07)*f*f;
    }
    const cut=line===lead ? leadCut : curveCut;
    const end=line===lead ? split : returnCut;
    const start=line===lead ? line.pts[leadCut] : line.pts[0];
    function edge(s:number, offset:number, lift:number) {
      if(s===line.cum[cut]){
        const scale=Math.hypot(1,(end[0]-start[0])/(end[1]-start[1]));
        const side=line===lead ? -1 : 1;
        return [end[0]+side*offset*scale,bed(end[1])+.07+lift,end[1]];
      }
      const p=line.at(s);
      return [p.x+p.nx*offset,top(s)+lift,p.z+p.nz*offset];
    }
    function band(a:number,b:number,c:number,w:number,y:number,colour:string) {
      body.quad(edge(a,c+w,y),edge(a,c-w,y),edge(b,c-w,y),edge(b,c+w,y),colour);
    }
    for(let i=1;i<line.cum.length;i++) {
      if(line===lead ? i>leadCut : i<=curveCut)continue;
      const a=line.cum[i-1], b=line.cum[i];
      band(a,b,0,1.6,-.07,'#786d5e');
      {
        const bridge=line===lead ? i>=5 && i<=6 : i>=6 && i<=17;
        const depth=bridge ? -1.55 : -20;
        for(const side of [-1,1]) {
          const w=side*1.6,foot=side*(bridge ? 1.6 : 3);
          body.quad(edge(a,w,-.07),edge(b,w,-.07),edge(b,line===lead&&i===leadCut?w:foot,depth),edge(a,line===curve&&i===curveCut+1?w:foot,depth),bridge?'#ada696':'#948773');
          if(bridge) band(a,b,side*1.51,.09,.14,'#b9b4a6');
        }
        if(bridge) band(a,b,0,1.6,depth,'#787670');
      }
      // Match the plain North Line sweep on both tiers, including the shared turnout.
      for(const c of [-.7175,.7175]) band(a,b,c,.045,0,'#c0b7a9');
    }
    {
      // The pier spacing is inferred. Leave the creek and freight crossing clear.
      for(const z of [-6811,-6848,-6883,-6900]) {
        const i=line.pts.findIndex((p,i)=>i>0 && (p[1]-z)*(line.pts[i-1][1]-z)<=0);
        if(i<1) continue;
        const s=line.cum[i-1]+(z-line.pts[i-1][1])/(line.pts[i][1]-line.pts[i-1][1])*(line.cum[i]-line.cum[i-1]);
        const p=line.at(s);
        body.box(1.6,19,1.6,p.x,top(s)-10.95,p.z,'#a89f8e');
      }
    }
  }
}
