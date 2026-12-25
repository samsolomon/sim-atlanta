/** A selection owns both resident and in-flight costs. Units are bytes, triangles and draws. */
export const MiB=1024**2;
export const limits={
  low:{bytes:100*MiB,triangles:1500000,draws:220},
  high:{bytes:210*MiB,triangles:5500000,draws:380},
};
const fields=['bytes','triangles','draws'];
export function cost({decoded=0,upload=0,transfer=0,textures=[],passes=[]}) {
  const bytes=decoded+upload+transfer+textures.reduce((s,[w,h])=>s+Math.ceil(w*h*16/3),0);
  return sum([{bytes,triangles:0,draws:0},...passes]);
}
export function sum(items) {
  return Object.fromEntries(fields.map(k=>[k,items.reduce((n,item)=>{
    if(!Number.isSafeInteger(item[k])||item[k]<0)throw Error('Invalid '+k);
    return n+item[k];
  },0)]));
}

export class Admission {
  generation=0;
  held=new Map();
  pending=new Set();
  rejected=[];
  blocked=new Map();
  // Do not spend the one stationary retry on the same capacity shortfall.
  // Costs are retained only for finite catalogue IDs, never mesh references.
  retryable(id){
    const needed=this.blocked.get(id);
    if(!needed)return true;
    const total=this.total([needed]);
    return fields.every(k=>total[k]<=this.limit(k))||this.victims(needed)!==null;
  }
  speculative=true;
  tick=0;
  constructor(tier,cap=limits[tier]){this.cap=cap;}
  // The strip study keeps headroom for the whole handover, including
  // a near request that races an already admitted child.
  limit(key){return Math.min(this.cap[key],this.selectionLimit?.[key]??Infinity);}
  total(extra=[]){
    return sum([...this.held.values(),...this.pending,...extra].map(v=>v.cost));
  }
  canRefine(orbitM,maxOrbitM,id){
    // Keep loading missing coloured parents. Spend their one detail retry
    // only after provisional near estimates shrink or are withdrawn.
    if(!this.held.has('6/0/0')||!(orbitM<=maxOrbitM)||!this.retryable(id))return false;
    for(const ticket of this.pending)if(ticket.id.startsWith('near/'))return false;
    return true;
  }
  start(visible) {
    this.generation++;
    // A strip build can span camera samples. Its own version controls cancellation.
    for(const id of this.blocked.keys())if(!id.startsWith('strip'))this.blocked.delete(id);
    // Recover speculation only after pressure has actually subsided.
    if(!this.speculative){
      const fixed=sum([...this.held.values(),...this.pending].filter(e=>!e.standby).map(e=>e.cost));
      if(fields.every(k=>fixed[k]<this.cap[k]*.8))this.speculative=true;
    }
    for(const e of this.held.values()){
      e.visible=visible.has(e.id);
      if(e.visible)e.used=++this.tick;
    }
    return this.generation;
  }
  release(id){
    const e=this.held.get(id);
    if(!e)return;
    e.dispose?.();
    this.held.delete(id);
  }
  victims(spec){
    this.rankStandbys?.();
    // Only a backed allocation with an actual detach callback can be reclaimed.
    const evictable=[...this.held.values()].filter(e=>!e.pinned&&e.dispose&&e.backed?.());
    const value=e=>(e.benefit??0)/Math.max(1,e.cost.bytes);
    evictable.sort((a,b)=>Number(!!b.standby)-Number(!!a.standby)||
      (a.standby&&b.standby?a.groundShare-b.groundShare:0)||Number(a.visible)-Number(b.visible)||
      (a.visible?value(a)-value(b):a.used-b.used));
    const victims=[];
    for(const e of evictable){
      if(!e.standby&&e.visible&&value(e)>=value(spec))break;
      victims.push(e);
      const total=this.total([spec]), freed=sum(victims.map(v=>v.cost));
      if(fields.every(k=>total[k]-freed[k]<=this.limit(k)))return victims;
    }
    return null;
  }
  reserve(spec){
    const reject=reason=>{
      if(fields.includes(reason))this.blocked.set(spec.id,{cost:spec.cost,benefit:spec.benefit});
      this.rejected.push({id:spec.id,reason,bytes:spec.cost.bytes,generation:this.generation});
      return null;
    };
    if(spec.resident&&fields.some(k=>spec.resident[k]>spec.cost[k]))throw Error('Reservation below resident cost');
    if(this.held.has(spec.id)||[...this.pending].some(p=>p.id===spec.id))return reject('duplicate');
    if(spec.speculative&&!this.speculative)return reject('speculation');
    const overflow=()=>{
      const total=this.total([spec]);
      return fields.find(k=>total[k]>this.limit(k));
    };
    const reason=overflow();
    if(reason){
      // Preflight the whole set. An impossible request (e.g. east-s1
      // beside R16) must not strip the view and then fail admission.
      // A prefetch never takes ground off screen, even if all victims
      // would be preemptible. Preserve the pressure backoff.
      if(spec.speculative){this.speculative=false;return reject(reason);}
      const victims=this.victims(spec);
      if(!victims||victims.some(e=>!e.standby)){
        this.speculative=false;
        if(!victims)return reject(reason);
      }
      for(const victim of victims)this.release(victim.id);
      const remaining=overflow();
      if(remaining)return reject(remaining);
    }
    this.blocked.delete(spec.id);
    const token={...spec,generation:this.generation,used:++this.tick};
    this.pending.add(token);
    return token;
  }
  cancel(token,reason='failed'){
    if(this.pending.delete(token))this.rejected.push({id:token.id,reason,bytes:token.cost.bytes,generation:token.generation});
  }
  retain(token){
    if(!this.pending.delete(token))return false;
    if(token.resident)token.cost=token.resident;
    this.held.set(token.id,token);
    return true;
  }
  publish(token,quadrants,ready,programs){
    if(!this.pending.has(token))return false;
    const reason=token.generation!==this.generation?'stale':
      programs>token.programs?'compile':
      !quadrants.length||quadrants.some(id=>{
        const q=ready.get(id);
        return !(q?.ground&&q.masses&&q.traffic);
      })?'incomplete':null;
    if(reason){this.cancel(token,reason);return false;}
    return this.retain(token);
  }
}

/** Project the nearest point of the volume, including relief and roof height. */
export function priority(node,view){
  const [x,z,r,b]=node.bounds;
  const delta=(p,a,b)=>Math.max(0,a-p,p-b);
  const distance=Math.max(1,Math.hypot(delta(view.x,x,r),delta(view.z,z,b),delta(view.y,node.floor,node.top)));
  const error=view.focal*Math.max(node.error,node.landmark??0)/distance;
  const center=Math.hypot(delta(view.cx,x,r),delta(view.cz,z,b));
  const ahead=Math.hypot(delta(view.cx+view.dx,x,r),delta(view.cz+view.dz,z,b));
  return {error,benefit:error*(1+1/(1+center/800)+1/(1+ahead/800))};
}

export function cut(tree,id,view,visible,out=[]){
  const node=tree[id];
  if(!visible(node))return out;
  const score=priority(node,view);
  if(node.children.length&&score.error>view.threshold){
    for(const child of node.children)cut(tree,child,view,visible,out);
  }else out.push({id,...score,opening:node.opening??false});
  return out.sort((a,b)=>Number(b.opening)-Number(a.opening)||b.benefit-a.benefit);
}

export async function dispatch(list,width,load){
  const result=[];
  let next=0,failed;
  async function consume(){
    while(!failed&&next<list.length){
      const i=next++;
      try{result[i]=await load(list[i]);}catch(error){failed=error;}
    }
  }
  // Wait for both workers before releasing a failed reservation.
  await Promise.all(Array.from({length:Math.min(width,list.length)},consume));
  if(failed)throw failed;
  return result;
}

// One retry after a failed attempt, then wait for a new camera generation.
// A successful row that is softened later gets a fresh opportunity on return.
export class Refinements {
  attempts=new Map();
  record(id,generation){
    const prev=this.attempts.get(id);
    this.attempts.set(id,{generation,count:prev?.generation===generation?prev.count+1:1});
  }
  wanted(id,generation,visible,detailed){
    const prev=this.attempts.get(id);
    return visible&&!detailed&&(!prev||prev.generation!==generation||prev.count<2);
  }
}
