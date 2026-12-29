import {COLUMN_M,MIN_PIER_HEIGHT_M,PIER_SPAN_M} from '../../../src/terrain/piers';
import {DECK_LIFT,roadWidth,type TransportRun} from '../../../src/terrain/transport-data';
import {Line,type P2} from '../../../src/vignette/geom';

export type Deck={run:string;pts:P2[];deckNavd88M:number[]};
export type Lane=TransportRun&{halfM?:number};
export type Column={x:number;z:number;dx:number;dz:number};
/** Survey level to the deck's underside: the kit draws the road DECK_LIFT higher and makes the deck 0.95 m deep
 * (depthM in transport.ts). The study checks this against the kit's own column tops. */
export const DEEP=.95-DECK_LIFT;
/** How far a free spot has to be from any lane before we say the kit missed it. */
const FREE=3,STEP=2;

/** Does a column's footprint, grown by `room`, reach a lane? */
export function onLane(c:Column,lanes:Lane[],room=0){
  for(const lane of lanes){
    const line=new Line(lane.pts),half=lane.halfM??roadWidth(lane)/2;
    for(const a of [-.5,0,.5])for(const b of [-.5,0,.5]){
      const x=c.x+c.dx*COLUMN_M.along*a-c.dz*COLUMN_M.across*b,z=c.z+c.dz*COLUMN_M.along*a+c.dx*COLUMN_M.across*b;
      if(apart(line,x,z)<half+room)return lane;
    }
  }
}
function apart(line:Line,x:number,z:number){
  let best=Infinity;
  for(let i=1;i<line.pts.length;i++){
    const [ax,az]=line.pts[i-1],[bx,bz]=line.pts[i],l=(bx-ax)**2+(bz-az)**2;
    const t=l?Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(z-az)*(bz-az))/l)):0;
    best=Math.min(best,Math.hypot(x-ax-t*(bx-ax),z-az-t*(bz-az)));
  }
  return best;
}

/** `caps` are the middles of two-column supports, which hold the deck without a column on its centreline.
 * Everything wrong with these columns: one on a lane, or a raised stretch longer than the kit's span with
 * no column where there was room for one. Independent of the kit's own placement. */
export function columnFaults(decks:Deck[],columns:Column[],lanes:Lane[],ground:(x:number,z:number)=>number|null,caps:Column[]=[]){
  const out:string[]=[];
  for(const c of columns){
    const lane=onLane(c,lanes);
    if(lane)out.push(`Column on a lane at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
  }
  for(const run of new Set(decks.map(d=>d.run))){
    const some=decks.filter(d=>d.run===run),pts:P2[]=[],level:number[]=[];
    for(const d of some)for(const [i,p] of d.pts.entries()){
      const last=pts.at(-1);
      if(last&&Math.hypot(last[0]-p[0],last[1]-p[1])<.01)continue;
      pts.push(p);level.push(d.deckNavd88M[i]);
    }
    const line=new Line(pts),at=[0];
    for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const mine=[...columns,...caps].filter(c=>apart(line,c.x,c.z)<1);
    let bare=0,room=false;
    for(let s=0,k=1;s<=line.length;s+=STEP){
      while(k<at.length-1&&at[k]<s)k++;
      const p=line.at(s),deck=level[k-1]+(level[k]-level[k-1])*(s-at[k-1])/(at[k]-at[k-1]),g=ground(p.x,p.z);
      const raised=g!==null&&deck-DEEP-g>MIN_PIER_HEIGHT_M;
      if(!raised||mine.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<=STEP)){bare=0;room=false;continue;}
      bare+=STEP;
      room||=bare>=.6*PIER_SPAN_M.mainline&&!onLane({x:p.x,z:p.z,dx:p.dx,dz:p.dz},lanes,FREE);
      if(bare>PIER_SPAN_M.mainline+2*STEP&&room){
        out.push(`No column under ${run} for ${bare} m to ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        bare=0;room=false;
      }
    }
  }
  return out;
}
