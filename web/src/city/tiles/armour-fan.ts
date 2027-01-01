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
    // The aerial shows this continuation. Interpolate between the mapped nodes.
    [shopRoads[0].east.at(-1)!,shopRoads[2].east.at(-2)!],
    ladderLinks[0],ladderLinks[2],
    ...storageRoads.filter(r=>[429222737,429222738,429222739].includes(r.way)).map(r=>r.points),
  ];
  return roads.map(path=>new Line(path.map(armourWorld)));
}

export function drawFan(body:Builder, high:boolean) {
  const paths=fanLines();
  const west=paths[0];
  drawArmourBuffer(body,west,west.cum[1],true,armourRailhead(west,west.cum[1]),false);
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
      band(a,b,0,1.6,-.07,'#786d5e');
      // Continue the raised western approach down to the pad.
      const start=line.at(a),end=line.at(b);
      if(Math.min(inShopFrame([start.x,start.z])[0],inShopFrame([end.x,end.z])[0]) < -116) {
        const toe=(s:number,w:number)=>edge(s,w,landOriginY+249.45-armourRailhead(line,s));
        body.quad(edge(a,1.6,-.07),edge(b,1.6,-.07),toe(b,2.4),toe(a,2.4),'#948773');
        body.quad(edge(b,-1.6,-.07),edge(a,-1.6,-.07),toe(a,-2.4),toe(b,-2.4),'#948773');
        if(line===west && i===1)
          body.quad(edge(a,-1.6,-.07),edge(a,1.6,-.07),toe(a,2.4),toe(a,-2.4),'#948773');
      }
      for(const c of [-.7175,.7175]) band(a,b,c,.10,0,'#d3c9b5');
    }
    if(high) for(let s=1.2;s+.12<line.length;s+=2.4) band(s-.12,s+.12,0,1.22,-.035,'#4f4438');
  }
}
