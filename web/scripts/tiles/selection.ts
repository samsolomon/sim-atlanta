import {eastRowSeen} from '../../src/city/stream/east-view';
import {eastRowUnder,eastSeamPair} from '../../src/city/stream/residency';
import {geometryBytes} from '../../src/core/geometry-bytes';
import {cost,MiB} from './admission.mjs';
import {enabled,ledger} from './session';
import manifest from 'virtual:tile-look';

const near=(id:string)=>'near/'+id;
let selection:LayerSelection|undefined;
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
  last=0;
  permitted=new Set<string>();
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
    if(pair.length)return pair;
    const seen=this.seenEastRow(target);
    const home=this.rows.find(b=>this.host.standsOn(b.id,target));
    return home?[home.id]:seen?[seen]:[];
  }
  mayBuildEast(id:string|null,target:any){
    if(!id)return true;
    const wanted=this.wanted(target);
    if(!wanted.includes(id))return false;
    this.current=wanted[0];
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
    for(const id of this.permitted)if(!mounted.has(id)||wanted.includes(id)||this.host.needed(id))
      this.permitted.delete(id);
    for(const id of mounted.keys()){
      if(!this.managed(id)||this.permitted.has(id))continue;
      const east=this.host.eastRows.includes(id);
      if(east?wanted.includes(id):this.host.needed(id)||this.host.wanted(id))continue;
      if(!this.host.whiteIn(id))continue;
      this.permitted.add(id);
      this.host.unmount(id,false);
    }
  }
}

export function leave(id:string){
  if(enabled&&ledger.held.has(near(id))){
    ledger.release(near(id));
    refused.clear();
    history.push({id,event:'unload'});
  }
}
export function adapt(id:string){return enabled&&!!selection?.managed(id);}
const attempts=new Map<string,any>();
const refused=new Map<string,number>();
export async function section(id:string,run:()=>Promise<any>,dropped:any){
  if(!adapt(id))return run();
  if(refused.get(id)===ledger.generation)throw dropped;
  const ticket=ledger.reserve({id:near(id),benefit:1e7,visible:true,cost:{
    bytes:16*MiB,triangles:170000,draws:35}});
  if(!ticket){refused.set(id,ledger.generation);throw dropped;}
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
export function validateBuilt(built:Map<string,any>,dropped:any){
  for(const [id,area] of built){
    if(!attempts.has(id))continue;
    const previous=attempts.get(id);
    if(previous.generation!==ledger.generation)throw dropped;
    const actual=measure(area);
    history.push({id,event:'measured',...actual});
    ledger.pending.delete(previous);
    const token=ledger.reserve({id:near(id),benefit:1e7,visible:true,cost:actual});
    if(!token){refused.set(id,ledger.generation);throw dropped;}
    attempts.set(id,token);
  }
}
export function record(id:string,area:any,day:number){
  if(!adapt(id))return;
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
