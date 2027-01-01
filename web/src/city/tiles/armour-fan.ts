import { Matrix4, Vector3 } from 'three';
import { extraStorage, washRoad, northLead, returnLeg } from './armour-west';
import { bed } from './north-track';
import { landOriginY } from './upload';
import { inShopFrame, ladderLinks, storageRoads, westSpineEnd } from '../../models/landmarks/armour-yard-plan';
import { shopRoads } from '../../models/landmarks/armour-shop-plan';
import { drawArmourBuffer } from '../../models/landmarks/armour-yard';
import { Line, type Builder, type P2 } from '../../vignette/geom';
import { armourRailhead, armourWorld } from './armour-track';

export function fanLines() {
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
  return roads.map(path=>new Line(path.map(armourWorld)));
}

// The wash straddles 429222750. The roof follows the chord between
// the two surveyed ends. The opening, eaves and tank heights are estimates.
function wash(body:Builder,line:Line) {
  const s=line.cum[7]+54;
  const p=line.at(s), y=armourRailhead(line,s);
  const along=new Vector3(-p.dx,(armourRailhead(line,s-14)-armourRailhead(line,s+14))/28,-p.dz).normalize();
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

export function drawFan(body:Builder, high:boolean, north=true) {
  const paths=fanLines();
  const west=paths[0], lead=paths.at(-2)!, curve=paths.at(-1)!, washLine=paths.at(-3)!;
  const extras=paths.slice(-10,-3);
  wash(body,washLine);
  for(const line of [...extras,washLine]) {
    const end=line.length-.48;
    drawArmourBuffer(body,line,end,false,armourRailhead(line,end),false);
  }
  drawArmourBuffer(body,west,west.cum[1],true,armourRailhead(west,west.cum[1]),false);
  for(const line of paths) {
    const connection=line===lead || line===curve;
    if(connection && !north) continue;
    function top(s:number) {
      if(!connection) return armourRailhead(line,s);
      // Match NR at the northern switch and the yard grade at both south ends.
      const z=line.at(s).z;
      const y=bed(z)+.07;
      if(line===lead) return y+(armourRailhead(line,0)-bed(line.at(0).z)-.07)*Math.max(0,1-s/170);
      const f=s/line.length;
      return y+(armourRailhead(line,line.length)-bed(line.at(line.length).z)-.07)*f*f;
    }
    function edge(s:number, offset:number, lift:number) {
      const p=line.at(s);
      return [p.x+p.nx*offset,top(s)+lift,p.z+p.nz*offset];
    }
    function band(a:number,b:number,c:number,w:number,y:number,colour:string) {
      body.quad(edge(a,c+w,y),edge(a,c-w,y),edge(b,c-w,y),edge(b,c+w,y),colour);
    }
    for(let i=1;i<line.cum.length;i++) {
      const a=line.cum[i-1], b=line.cum[i];
      band(a,b,0,1.6,-.07,'#786d5e');
      // Continue the raised western approach down to the pad.
      const start=line.at(a),end=line.at(b);
      if(connection) {
        const bridge=line===lead ? i>=5 && i<=6 : i>=6 && i<=17;
        const depth=bridge ? -1.55 : -4.2;
        for(const side of [-1,1]) {
          const w=side*1.6,foot=side*(bridge ? 1.6 : 3);
          body.quad(edge(a,w,-.07),edge(b,w,-.07),edge(b,foot,depth),edge(a,foot,depth),bridge?'#ada696':'#948773');
          if(bridge) band(a,b,side*1.51,.09,.14,'#b9b4a6');
        }
        if(bridge) band(a,b,0,1.6,depth,'#787670');
      } else if(Math.min(inShopFrame([start.x,start.z])[0],inShopFrame([end.x,end.z])[0]) < -116) {
        const toe=(s:number,w:number)=>edge(s,w,landOriginY+249.45-armourRailhead(line,s));
        body.quad(edge(a,1.6,-.07),edge(b,1.6,-.07),toe(b,2.4),toe(a,2.4),'#948773');
        body.quad(edge(b,-1.6,-.07),edge(a,-1.6,-.07),toe(a,-2.4),toe(b,-2.4),'#948773');
        if((line===west && i===1)||(line===washLine && i===line.cum.length-1))
          body.quad(edge(line===west?a:b,-1.6,-.07),edge(line===west?a:b,1.6,-.07),toe(line===west?a:b,2.4),toe(line===west?a:b,-2.4),'#948773');
      }
      for(const c of [-.7175,.7175]) band(a,b,c,.10,0,'#d3c9b5');
    }
    if(connection) {
      // The pier spacing is inferred. Leave the creek and freight crossing clear.
      for(const z of [-6828,-6848,-6883,-6900]) {
        const i=line.pts.findIndex((p,i)=>i>0 && (p[1]-z)*(line.pts[i-1][1]-z)<=0);
        if(i<1) continue;
        const s=line.cum[i-1]+(z-line.pts[i-1][1])/(line.pts[i][1]-line.pts[i-1][1])*(line.cum[i]-line.cum[i-1]);
        const p=line.at(s);
        body.box(1.6,19,1.6,p.x,top(s)-10.95,p.z,'#a89f8e');
      }
    }
    const interval=extras.includes(line) || connection ? 4 : 2.8;
    if(high) for(let s=interval/2;s+.12<line.length;s+=interval) band(s-.12,s+.12,0,1.22,-.035,'#4f4438');
  }
}
