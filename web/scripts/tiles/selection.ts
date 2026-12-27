import {eastRowSeen} from '../../src/city/stream/east-view';
import {eastRowUnder,eastSeamPair} from '../../src/city/stream/residency';
import {geometryBytes} from '../../src/core/geometry-bytes';
import {cost,MiB,limits} from './admission.mjs';
import {enabled,ledger} from './session';
import manifest from 'virtual:tile-look';

const near=(id:string)=>'near/'+id;
let selection:LayerSelection|undefined;
const audit = enabled && new URLSearchParams(location.search).get('tileAudit') === '1';
const fingerprints=new Map<string,string>();
const history:any[]=[];
if(enabled)(window as any).tileHistory=history;

// Identity includes the input terrain, replacements, deck vertices, trees and
// route IDs. The area itself can be disposed immediately after a fingerprint.
function fingerprint(area:any){
  let h=2166136261;
  function mix(s:string){for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);}
  const c=area.connectorBoard.city;
  mix(area.grid.manifest.sha256??'');
  mix(JSON.stringify([...(area.railTracks?.keys()??[])].sort()));
  const ground=area.board.geometry?.attributes?.position?.array;
  if(ground)for(let i=0;i<ground.length;i++)h=Math.imul(h^Math.round(ground[i]*1000),16777619);
  mix(JSON.stringify(c.buildings.map((b:any)=>[b.id,b.floorY,b.rings])));
  mix(JSON.stringify([c.terrainTransport,c.trees,c.rail,c.rowRail,c.roads]));
  return (h>>>0).toString(16);
}

function measure(area:any){
  const bytes=geometryBytes(area.group,true);
  let triangles=0,draws=0;
  const textures=new Set<any>();
  area.group.traverseVisible((o:any)=>{
    if(!o.isMesh)return;
    const g=o.geometry, n=Math.min(g.drawRange.count,g.index?.count??g.attributes.position?.count??0);
    const passes=o.castShadow?2:1;
    triangles+=passes*Math.floor(n/3)*(o.count??1);
    draws+=passes*(Array.isArray(o.material)?g.groups.length:1);
    const texture=o.material?.map;
    if(texture?.isCanvasTexture)textures.add(texture);
  });
  return cost({decoded:bytes,upload:bytes,textures:[...textures].map(t=>[t.image.width,t.image.height]),
    passes:[{bytes:0,triangles,draws}]});
}

// Only adaptable section batches enter this ledger. The existing west core
// remains part of the unchanged scene baseline and the full-scene perf gate.
export class LayerSelection {
  host:any;
  rows:any[];
  current:string|null=null;
  backingDeadline?:number;
  last=0;
  permitted=new Set<string>();
  retried=new Map<string,number>();
  constructor(host:any){
    this.host=host;
    this.rows=host.boards.filter((b:any)=>host.eastRows.includes(b.id));
    selection=this;
  }
  get eastRules(){return {cap:2,tiles:true};}
  seenEastRow(target:any){
    const seen=this.host.eastSeen(target);
    const ids=this.rows.map(b=>b.id);
    return seen?eastRowSeen(seen,ids,[],this.current,eastRowUnder(this.rows,target.x,target.z,this.current),null):null;
  }
  wanted(target:any){
    const held=this.rows.filter(b=>this.host.mounted().has(b.id)).map(b=>b.id);
    const pair=eastSeamPair(this.rows,target.x,target.z,this.current,held);
    // At the west join, give the other close-up its space. Keep the
    // facing row warm on the return across the boundary.
    const adjacent=this.host.boards.find((b:any)=>!b.pinned&&!this.host.eastRows.includes(b.id)&&
      target.z>=b.bounds.minZ&&target.z<=b.bounds.maxZ&&target.x<=b.bounds.maxX+250&&
      (this.host.standsOn(b.id,target)||this.host.wanted(b.id)));
    if(adjacent){
      const row=eastRowUnder(this.rows,target.x,target.z,this.current);
      if(row&&this.host.standsOn(row,target))return [row];
      if(this.host.standsOn(adjacent.id,target))return held.filter(id=>pair.includes(id)).slice(0,1);
    }
    if(pair.length)return pair;
    const seen=this.seenEastRow(target);
    const home=this.rows.find(b=>this.host.standsOn(b.id,target));
    return home?[home.id]:seen?[seen]:[];
  }
  // The displayed target may be stuck on the S1 edge until R16 mounts.
  // Read the current request each time so a reversal cancels the handoff.
  crossingToR16(){
    const point=this.host.pendingTarget?.();
    return point&&this.host.standsOn('r16',point)&&!this.host.standsOn('east-s1',point);
  }
  keep(id:string,wanted=this.wanted(this.host.target())){
    if(this.crossingToR16()){
      if(id==='r16')return true;
      // City calls eastFar.cover synchronously before removing the near row.
      // When the colour cannot arrive, tick still requires whiteIn and
      // City shows that placeholder synchronously before removing S1.
      if(id==='east-s1')return !this.host.farReady(id)&&!this.host.farUnavailable?.(id)
        &&this.last<(this.backingDeadline??Infinity);
    }
    // A train already in the strip keeps refreshing the 600 m seek margin.
    // Only yield after the target has crossed and the far backing is ready.
    if(id==='r16'&&this.host.yieldR16?.()&&!this.host.standsOn(id,this.host.target()))
      return !this.host.r16Ready();
    return this.host.needed(id)||(this.host.eastRows.includes(id)?wanted.includes(id):this.host.wanted(id));
  }
  mayBuildEast(id:string|null,target:any){
    if(!id)return true;
    if(id==='east-s1'&&this.crossingToR16())return false;
    const wanted=this.wanted(target);
    if(!wanted.includes(id)&&!this.host.needed(id))return false;
    this.current=wanted[0]??id;
    return true;
  }
  rowToLeave(){return null;}
  permits(id:string){return this.permitted.has(id);}
  cancel(id:string){this.permitted.delete(id);}
  managed(id:string){return this.host.boards.some((b:any)=>!b.pinned&&b.id===id);}
  tick(t:number){
    if(t-this.last<200)return;
    this.last=t;
    const target=this.host.target(), wanted=this.wanted(target);
    const mounted=this.host.mounted();
    // A busy loader or an out-of-range camera might never ask for colour.
    // Use the existing selection clock and cancel the deadline on reversal.
    if(mounted.has('east-s1')&&this.crossingToR16())this.backingDeadline??=t+15000;
    else this.backingDeadline=undefined;
    // A near reservation can race an old strip or another in-flight build.
    // Re-check one time after the queue drains, even on a stationary camera.
    const outgoing=[...mounted.keys()].some(id=>this.managed(id)&&!this.keep(id,wanted)&&this.host.whiteIn(id));
    if(!outgoing&&!ledger.pending.size)for(const id of refused.keys()){
      if(mounted.has(id)||!this.keep(id,wanted)||this.retried.get(id)===ledger.generation)continue;
      if(!ledger.retryable(near(id)))continue;
      this.retried.set(id,ledger.generation);
      refused.delete(id);
      this.host.retry();
      break;
    }
    for(const id of this.permitted)if(!mounted.has(id)||this.keep(id,wanted))
      this.permitted.delete(id);
    for(const id of mounted.keys()){
      if(!this.managed(id)||this.permitted.has(id))continue;
      if(this.keep(id,wanted))continue;
      if(!this.host.whiteIn(id))continue;
      this.permitted.add(id);
      this.host.unmount(id,false);
    }
  }
}

export function leave(id:string){
  if(enabled&&ledger.held.has(near(id))){
    ledger.release(near(id));
    // The immediate rerun may find a rejected request still in loading.
    // Keep its ID for the post-drain retry even across multiple releases.
    for(const key of refused.keys())refused.set(key,-1);
    selection?.retried.clear();
    history.push({id,event:'unload'});
  }
}
export function adapt(id:string){return enabled&&!!selection?.managed(id);}
const attempts=new Map<string,any>();
const refused=new Map<string,number>();
const stale=new Set<string>();
export function retryAfterRelease(id:string){
  return enabled&&stale.delete(id);
}
export async function section(id:string,run:()=>Promise<any>,dropped:any){
  if(!adapt(id))return run();
  if(refused.get(id)===ledger.generation)throw dropped;
  // Round up from the pinned all-section walk. R16 includes the second
  // rail/landmark pass. Keep its full ticket until both checks have run.
  const high=ledger.cap===limits.high;
  const estimate=id==='r16'
    ? {bytes:(high?118:53)*MiB,triangles:high?1600000:800000,draws:110}
    : {bytes:(high?66:20)*MiB,triangles:high?1150000:470000,draws:52};
  const ticket=ledger.reserve({id:near(id),benefit:1e7,visible:true,cost:estimate});
  if(!ticket){refused.set(id,ledger.generation);throw dropped;}
  refused.delete(id);
  attempts.set(id,ticket);
  try{
    const added=await run();
    ledger.retain(attempts.get(id));
    return added;
  }finally{
    ledger.cancel(attempts.get(id),'withdrawn');
    attempts.delete(id);
  }
}
export function validateBuilt(built:Map<string,any>,dropped:any,checkOnly=false){
  for(const [id,area] of built){
    if(!attempts.has(id))continue;
    const previous=attempts.get(id);
    if(previous.generation!==ledger.generation&&!selection?.keep(id)){
      stale.add(id);
      throw dropped;
    }
    if(checkOnly)continue;
    const actual=measure(area);
    history.push({id,event:'measured',...actual});
    if(actual.bytes<=previous.cost.bytes&&actual.draws<=previous.cost.draws&&actual.triangles<=previous.cost.triangles){
      previous.resident=actual;
      continue;
    }
    ledger.pending.delete(previous);
    const token=ledger.reserve({id:near(id),benefit:1e7,visible:true,cost:actual});
    if(!token){refused.set(id,ledger.generation);throw dropped;}
    attempts.set(id,token);
  }
}
export function record(id:string,area:any,day:number){
  if(!audit||!adapt(id))return;
  const key=fingerprint(area);
  const previous=fingerprints.get(id);
  history.push({id,event:'mount',day,key,match:!previous||key===previous});
  fingerprints.set(id,key);
}

export function peer(id:string,other:string){
  const pair=manifest.coverage.pairs.find((p:any)=>p.ids[0]===id&&p.ids[1]===other);
  if(!enabled||!pair)return;
  return {connectorBoard:{city:{buildings:pair.halves}},grid:{manifest:{stepM:5}},groundAt:()=>null};
}

// Neither side should acquire a different roof when first mounted alone.
// The child still runs seamBuildings for the owner's house-sliver rule.
export function neighbor(id:string,other:string,mounted:any){
  if(!enabled)return mounted;
  if(manifest.coverage.pairs.some((p:any)=>p.owner===id&&p.ids[0]===other))return;
  const pair=manifest.coverage.pairs.find((p:any)=>p.ids[0]===id&&p.owner===other);
  return pair?peer(id,other):mounted;
}
export function independent(id:string){
  return enabled&&manifest.coverage.pairs.some((p:any)=>p.ids[0]===id);
}
export function ownerFloors(id:string,city:any){
  if(!enabled)return city;
  const pairs=manifest.coverage.pairs.filter((p:any)=>p.owner===id);
  if(!pairs.length)return city;
  const floors=new Map(pairs.flatMap((pair:any)=>pair.halves.map((b:any)=>[b.id.split('/')[0],b.floorY])));
  return {...city,buildings:city.buildings.map((b:any)=>{
    const floorY=floors.get(b.id.split('/')[0]);
    return floorY==null?b:{...b,floorY};
  })};
}
