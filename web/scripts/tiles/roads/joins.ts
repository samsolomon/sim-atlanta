import {alongOn,mix,ribbons,sectionAt,type Ribbon,type Section} from '../../../src/terrain/connector-corridor';

type P=[number,number];
/** `close`: the road beyond the node carries the branch's lane on and closes it over this far. Without it that road keeps
 * its own width, and a lane it does not have opens on the branch itself, over `open` metres. */
export interface Join {way:number;close?:number;open?:number}
// The kit runs a branch alongside its road for 15 m and tapers its lane out over 30 m. Many mapped ramps also cut
// across to the middle of the road in their last points, so they ended in a hard point or a kink.
const BLEND_M=75,FULL_M=25,STEP_M=5,LANE_M=3.55,LINES_M=.6,SOFT_M=1;
const ease=(t:number)=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
const same=(a:P,b:P)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.01;
const unit=(q:Section):P=>{const x=q.outer[0]-q.inner[0],z=q.outer[1]-q.inner[1],l=Math.hypot(x,z)||1;return [x/l,z/l];};
const by=(p:P,v:P,k:number):P=>[p[0]+v[0]*k,p[1]+v[1]*k];
const shoulder=(r:Ribbon)=>r.link?.7:1.8;

/** A mapped ramp turns at single points. Near the join its line is averaged over 12 m either way, so the edge bends. */
function smooth(r:Ribbon,s:number,d:number){
  const p=r.line.at(s),w=1-ease((d-120)/40),reach=Math.min(12,s,r.line.length-s);
  if(!w||reach<1)return p;
  const some=[-1,-.75,-.5,-.25,0,.25,.5,.75,1].map(k=>r.line.at(s+k*reach)),mean=(f:(q:typeof p)=>number)=>some.reduce((a,q)=>a+f(q),0)/some.length;
  const x=mean(q=>q.x),z=mean(q=>q.z),dx=mean(q=>q.dx),dz=mean(q=>q.dz),l=Math.hypot(dx,dz);
  return {x:p.x+(x-p.x)*w,z:p.z+(z-p.z)*w,dx:dx/l,dz:dz/l};
}

/** Runs each branch beside its road up to the mapped node, and opens or closes its lane gradually.
 * Call it before the road is drawn. */
export function longJoins(joins:Join[]){
  const done:number[]=[];
  for(const {way,close=0,open=90} of joins){
    const branch=ribbons.find(r=>r.id===way);
    if(!branch)continue;
    const meets=(p:P)=>ribbons.filter(r=>r!==branch&&(same(r.pts[0],p)||same(r.pts.at(-1)!,p)));
    const start=branch.pts[0],node=meets(start).length===2?start:branch.pts.at(-1)!,merge=node!==start,pair=meets(node);
    if(pair.length!==2)throw Error('No join at '+way);
    // Traffic runs along every line, so the road beyond the node starts there at a merge and ends there at an exit.
    const single=pair.find(r=>same(merge?r.pts[0]:r.pts.at(-1)!,node))!,main=pair.find(r=>r!==single)!;
    const gone=(r:Ribbon,s:number)=>(r===single)===merge?s:r.line.length-s;
    const probe=branch.line.at(merge?branch.line.length-FULL_M*2:FULL_M*2),beside=sectionAt(main,alongOn(main,[probe.x,probe.z]).s),u=unit(beside);
    const side=(probe.x-beside.outer[0])*u[0]+(probe.z-beside.outer[1])*u[1]>-LANE_M?'outer':'inner',dir=side==='outer'?1:-1;
    const width=branch.lanes*LANE_M,facing=side==='outer'?'inner':'outer';
    const last=(r:Ribbon)=>r.rows.reduce((a,q)=>gone(r,q.s)<gone(r,a.s)?q:a);
    // What the road beyond already has room for beside this one, at the node.
    const a=last(main),b=last(single),v0=unit(a),room=close?width:((b[side][0]-a[side][0])*v0[0]+(b[side][1]-a[side][1])*v0[1])*dir;
    let shared=0;
    branch.rows=[...new Set([...branch.rows.map(q=>q.s),...Array.from({length:Math.floor(Math.min(160,branch.line.length)/STEP_M)+1},(_,i)=>merge?branch.line.length-i*STEP_M:i*STEP_M)])]
      .sort((x,y)=>x-y).map((s):Section=>{
        const p=smooth(branch,s,gone(branch,s)),d=gone(branch,s),q=sectionAt(main,alongOn(main,[p.x,p.z]).s),v=unit(q);
        // Never quite nothing: a section without width has no direction to lay its shoulder in.
        const opening=close?width:Math.max(.05,room+(width-room)*ease(d/open)),edge=q[side];
        // Its own mapped line. The lane may open sooner than `open` to stay on it, since the cars drive there.
        const own=(k:number):P=>[p.x-p.dz*k,p.z+p.dx*k],mine=own(dir*width/2),out=((mine[0]-edge[0])*v[0]+(mine[1]-edge[1])*v[1])*dir;
        const wide=(opening+out+Math.hypot(opening-out,SOFT_M))/2,gap=Math.max(0,wide-width),w=ease((BLEND_M-d)/(BLEND_M-FULL_M));
        const far=mix(mine,by(edge,v,wide*dir),w),near=mix(own(-dir*width/2),by(edge,v,gap*dir),w);
        const [inner,outer]=dir>0?[near,far]:[far,near];
        // One line between them until there is room for two.
        const together=d<=FULL_M+.01||d<BLEND_M&&gap<LINES_M;
        if(together)shared=Math.max(shared,d);
        // While they share a line there is no shoulder between them, so nothing may show through there.
        const ends={inner,outer,...(together?{[facing]:edge}:{})};
        // Metres of shoulder, not a share of a lane that is still opening. It starts as wide as the road's own.
        const added=d<=160?{lanes:ends,added:{[side]:.01,shoulder:shoulder(branch)+(shoulder(single)-shoulder(branch))*(close?0:1-ease(d/open))}}:{};
        return {s,...ends,...added,...(together?{joined:{[facing]:'none',[facing+'With']:main}}:{})};
      });
    for(const q of main.rows)if(gone(main,q.s)<=shared+.01)q.joined={...q.joined,[side]:'dash',[side+'With']:branch};
    if(close){
      const plain={...single,rows:single.rows.map(q=>q.lanes?{s:q.s,...q.lanes}:q)},stops=new Set(plain.rows.map(q=>q.s));
      for(let d=0;d<=close;d+=STEP_M){const s=merge?d:single.line.length-d;if(![...stops].some(q=>Math.abs(q-s)<.5))stops.add(s);}
      single.rows=[...stops].sort((x,y)=>x-y).map((s):Section=>{
        const q=sectionAt(plain,s),w=1-ease(gone(single,s)/close);
        if(!w)return plain.rows.find(p=>p.s===s)??q;
        return {s,inner:q.inner,outer:q.outer,[side]:by(q[side],unit(q),width*w*dir),lanes:{inner:q.inner,outer:q.outer},
          added:{[side]:width*w,k:branch.lanes,shoulder:shoulder(single)+(shoulder(branch)-shoulder(single))*w}};
      });
    }
    done.push(way);
  }
  return done;
}
