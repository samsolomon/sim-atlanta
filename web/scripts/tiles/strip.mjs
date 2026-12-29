import {prepareGround,onSpaceReturned,standbyTicket,stripPoint,visibleGround} from './standby.mjs';
import {handoff,omitted} from './handoff.mjs';
import * as T from 'three';
import {retirement} from './reclaim.mjs';
import {scale,focusCost} from './compact.mjs';
import {limits} from './admission.mjs';

const cost=(bytes,triangles=0,draws=0)=>({bytes,triangles,draws});
const rgbBytes=size=>Math.ceil(size*size*16/3)+4*size*size;
const types={Uint16Array,Int16Array,Int8Array,Uint8Array,Uint32Array};
const fields={p:['position',3],n:['normal',3],uv:['uv',2],c:['color',3],style:['aStyle',1],base:['aBase',1],idx:['index',1]};

async function packet({hash,bytes},signal){
  if(!/^[0-9a-f]{64}$/.test(hash)||!Number.isSafeInteger(bytes)||bytes<1||bytes>25*1024**2)throw Error('Bad strip reference');
  for(let n=0;n<2;n++)try{
    const res=await fetch('/strip/'+hash,{redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)});
    if(!res.ok)throw Error('Strip HTTP '+res.status);
    const raw=await res.arrayBuffer();
    if(raw.byteLength!==bytes)throw Error('Strip packet length');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
    if(Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')!==hash)throw Error('Strip packet hash');
    return raw;
  }catch(e){if(n||signal?.aborted)throw e;}
}
// The mesh and paint of a near square, as City picks them (child() in runtime.ts). High's third and fourth squares
// wear Low's mesh, but where I-85 runs they have one of their own, with an image that leaves its old paint out.
export function near(row,slot,tier){
  const spec=row[slot<2?tier:'low'],outer=tier==='high'&&slot>1&&row.outer;
  return outer?{...spec,mesh:outer.mesh,paint:outer.paint,decoded:spec.decoded+outer.mesh.bytes-spec.mesh.bytes,
    triangles:spec.triangles+(outer.mesh.layout.idx[2]-spec.mesh.layout.idx[2])/3}:spec;
}
// Do not release reservations or start another generation until even the
// slower siblings of a failed download have finished using their buffers.
export async function joined(tasks){
  const results=await Promise.allSettled(tasks);
  const failed=results.find(r=>r.status==='rejected');
  if(failed)throw failed.reason;
  return results.map(r=>r.value);
}

export function unpack(data,overview,spec){
  const off=overview.offsets[spec.hash];
  if(!Number.isSafeInteger(off)||off<0||off+spec.bytes>data.byteLength)
    throw Error('Invalid overview range');
  return data.slice(off,off+spec.bytes);
}

async function geometry(spec,index,read=packet){
  const raw=await read(spec),g=new T.BufferGeometry();
  for(const [key,[type,offset,n]] of Object.entries(spec.layout)){
    const [name,width]=fields[key];
    const attr=new T.BufferAttribute(new types[type](raw,offset,n),width,['p','n','uv','c'].includes(key));
    if(key==='idx')g.setIndex(attr);
    else g.setAttribute(name,attr);
  }
  if(index)g.setIndex(index);
  return g;
}
function canvas(w,h){
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h});
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
function place(g,material,x,z){
  const mesh=new T.Mesh(g,material);
  mesh.position.set(x-300,-100,z-300);
  mesh.scale.setScalar(scale);
  mesh.raycast=()=>{};
  return mesh;
}

export function fits(ledger,requests){
  const total=ledger.total(requests);
  // Preflight priority work against the same reclaimable capacity as reserve.
  for(const t of ledger.held.values())if(t.standby)
    for(const key of ['bytes','draws','triangles'])total[key]-=t.cost[key];
  return total.bytes<=ledger.cap.bytes-2*1024**2&&total.triangles<=ledger.cap.triangles&&
    total.draws<=Math.min(220,ledger.cap.draws);
}

export function nearest(rows,x,z){
  const dist=r=>{
    const [u,v,a,b]=r.coverage;
    return Math.hypot(Math.max(u-x,0,x-a),Math.max(v-z,0,z-b));
  };
  return rows.filter(r=>dist(r)<400).sort((a,b)=>dist(a)-dist(b)||a.key.localeCompare(b.key)).slice(0,4);
}

// Check both admission orders. A reservation counts from allocation through
// publication, including a stale upload until its cancellation has finished.
export function waitsForOverlap(ledger,id){
  const child=key=>key.startsWith('strip/');
  if(!child(id)&&id!=='near/r16')return false;
  let r16=id==='near/r16', children=Number(child(id));
  for(const key of [...ledger.held.keys(),...[...ledger.pending].map(t=>t.id)]){
    if(key==='near/r16')r16=true;
    if(child(key))children++;
  }
  return r16&&children>1;
}

// City sends only changed selections. Parent draws remain
// valid until every geometry, map and admission ticket for a child is ready.
export function study(ledger,release){
  const arm=new URLSearchParams(location.search).get('tiles');
  if(!['equal','candidate','current'].includes(arm))return;
  let camera,scene,tier,land,masses,index,active=false,loading=false,version=0,target,atlas,departing;
  const edge=handoff(ledger);
  const standby=new Map(),misses=new Map(),indexUsers=new Map();
  const peak=[],live=new Map(),shared=new Map(),parents=new Map(),failures=[];
  const reserve=ledger.reserve.bind(ledger);
  const retryable=ledger.retryable.bind(ledger);
  ledger.retryable=id=>!waitsForOverlap(ledger,id)&&retryable(id);
  ledger.reserve=spec=>{
    // The near scheduler retries after the outgoing selection drains.
    if(waitsForOverlap(ledger,spec.id))return null;
    const token=reserve(spec);
    if(token)peak.push([performance.now(),ledger.total(),spec.id,[...ledger.held.keys()]]);
    return token;
  };
  function select(x,z,far){
    return arm==='current'?[]:far?index.rows:
      z>index.mask[3]+200||(x<2100&&z>index.mask[3]-300)?[]:nearest(index.rows,x,z);
  }
  let firstS1=true;
  const api=window.strip={
    get scene(){return scene;},
    get standbyError(){return misses.values().next().value;},
    peak,failures,live,parents,standby,ledger,covers:retirement(ledger),
    get yieldR16(){return edge.yielding&&!!api.wanted?.length;},
    takeOpening(row){
      if(row!=='east-s1'||!firstS1)return false;
      firstS1=false;
      return !masses;
    },
    materials(a,b){land=a;masses=b;start();},
    connect(s,q,price,view){
      // The study ledger and its meshes live for one City. A Graphics
      // rebuild must use ordinary bounds until a fresh tab owns the packets.
      if(scene&&scene!==s){
        if(active)version++;
        active=false;
        api.ready=undefined;
        api.wanted=[];
        failures.push('Strip scene replaced. Reload the study for new coverage.');
        return;
      }
      camera=view;
      scene=s;tier=q;api.priceBytes=price;
      if(arm==='current')ledger.cap=limits[q];
      else ledger.selectionLimit={bytes:limits[q].bytes-2*1024**2,draws:220};
      start();
    },
    point(x,z){if(api.ready)return stripPoint(index.mask,x,z);},
    selection(x,z,far){return select(x,z,far).map(r=>r.key).join(',');},
    refresh(){
      if(!active||target.far)return;
      if(prune())refill();
    },
    height(x,z){
      const at=api.point(x,z);
      if(at)return nearest(index.rows,at.x,at.z)[0]?.y;
    },
    move(x,z,dist){
      if(!api.ready)return;
      active=true;
      ({x,z}=api.point(x,z)??{x,z});
      // An obsolete handover must not serialize a later camera behind a fetch.
      departing?.release();
      misses.clear();
      edge.move(z,index.mask[3]);
      target={x,z,far:typeof dist==='boolean'?dist:dist>2200};
      api.stopped=performance.now();
      api.finished=null;
      const stamp=++version;
      if(standby.size)requestAnimationFrame(()=>{
        if(stamp===version)prune();
      });
      update();
    }
  };
  async function start(){
    if(!scene||!masses||loading||api.ready||failures.length)return;
    loading=true;
    let ticket;
    try{
      index=JSON.parse(new TextDecoder().decode(await packet(release)));
      if(index.schema!==1||index.rows.length!==36||new Set(index.rows.map(r=>r.key)).size!==36)throw Error('Invalid strip');
      const total=index.rows.reduce((n,r)=>n+2*r.fallback.bytes,0);
      const tris=index.rows.reduce((n,r)=>n+r.fallback.layout.idx[2]/3,0);
      const spec={id:'strip-base',pinned:true,cost:cost(total,tris,index.rows.length)};
      ticket=ledger.reserve(spec);
      if(!ticket){
        // Keep the verified index. Wait for space without downloading it again.
        const deadline=performance.now()+8000;
        while(!ledger.retryable(spec.id)&&performance.now()<deadline)
          await new Promise(resolve=>setTimeout(resolve,32));
        if(ledger.retryable(spec.id))ticket=ledger.reserve(spec);
        if(!ticket)throw Error('Strip parent admission timed out');
      }
      for(let offset=0;offset<index.rows.length;offset+=6)await Promise.all(index.rows.slice(offset,offset+6).map(async r=>{
        const [x,z]=r.coverage;
        const parent=place(await geometry(r.fallback),masses,x,z);
        parents.set(r.key,parent);
      }));
      if(failures.length){ledger.cancel(ticket);return;}
      ledger.retain(ticket);
      if(camera)prepareGround(parents.values());
      scene.add(...parents.values());
      api.ready=performance.now();
    }catch(e){
      if(ticket)ledger.cancel(ticket);
      failures.push(String(e));
    }finally{loading=false;}
  }
  function clear(keep=new Set()){
    for(const key of [...live.keys()])if(!keep.has(key))ledger.release('strip/'+key);
    const widths=new Set(index.rows.filter(r=>keep.has(r.key)).map(r=>r.coverage[2]-r.coverage[0]));
    for(const [w,g] of shared){
      if(widths.has(w))continue;
      shared.delete(w);
      g.dispose();
      ledger.release('strip-index/'+w);
    }
    if(atlas&&![...live.values()].some(slot=>slot<2)){
      atlas.dispose();atlas.image.width=0;atlas=null;
      ledger.release('strip-atlas');
    }
  }
  function plan(row,slot,far){
    const [x,z,end]=row.coverage,width=end-x;
    const sharp=!far&&slot<2;
    const terrain=far?row.coarse:row.terrain,key=far?row.far??'far'+width:width;
    const spec=far?{mesh:row.skyline,decoded:terrain.bytes+(row.skyline?.bytes??0),
      triangles:(index.shared[key].layout.idx[2]+(row.skyline?.layout.idx[2]??0))/3}:near(row,slot,tier);
    const size=sharp?spec.width:far?192:512,paint=spec.paint??row.paint[size];
    const bytes=2*spec.decoded+(sharp?0:rgbBytes(size));
    const resident=cost(bytes,spec.triangles,2);
    const request={id:'strip/'+row.key,pinned:true,resident,
      cost:cost(bytes+4*size*size+paint.bytes,spec.triangles,2)};
    return {row,slot,far,x,z,width,key,sharp,terrain,spec,size,paint,request};
  }
  function draw({sharp,size,slot,far,row,width,x,z},g,m,bitmap){
    const map=sharp?atlas.clone():canvas(size,size);
    const start=sharp?slot*size:0;
    const context=map.image.getContext('2d');
    context.drawImage(bitmap,start,0);
    // The packet keeps the archived palette on its inclusive last sample.
    // Live City uses a darker asphalt. Extend the last interior texel to
    // that boundary for display, without moving the geometry or its UVs.
    if(!far&&row.coverage[3]===index.mask[3])
      context.drawImage(bitmap,0,size-2,size,1,start,size-1,size,1);
    map.needsUpdate=true;
    map.repeat.set(65535*(size-1)/(width*map.image.width),65535*(size-1)/(800*size));
    map.offset.set((start+.5)/map.image.width-(x+30600)*map.repeat.x/65535,1-.5/size-(32100-z)*map.repeat.y/65535);
    const material=land.clone();
    material.onBeforeCompile=land.onBeforeCompile;
    material.customProgramCacheKey=land.customProgramCacheKey;
    material.map=map;
    const ground=new T.Mesh(g,material);
    ground.position.set(x,-323.8,z);ground.scale.setScalar(scale);
    ground.receiveShadow=true;ground.raycast=()=>{};
    const group=new T.Group();
    group.add(ground);
    if(m)group.add(place(m,masses,x,z));
    return {group,map,material};
  }
  // Use independent indices so eviction of a single leaf also returns its
  // entire charge. Never wait for this work on the sharp publication path.
  // Parents are fixed in world space for this study. Replace the list,
  // never mutate it under a suspended fill. Diagnostics use their own scan.
  const view=new T.Matrix4(),lastView=new T.Matrix4();
  let visible,mask,pruned;
  function projection(fast=false){
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!view.equals(lastView)){
      lastView.copy(view);
      visible=mask=undefined;
    }
    if(!visible&&fast&&pruned!==undefined){
      mask??=visibleGround(camera,index,parents,true,true);
      if(mask===pruned)return;
    }
    return visible??=visibleGround(camera,index,parents,true);
  }
  function prune(){
    const next=projection(true);
    if(!next)return false;
    mask??=next.reduce((bits,v)=>bits+2**index.rows.indexOf(v.row),0);
    if(mask===pruned)return false;
    for(const [key,ticket] of standby)if(!next.some(v=>v.row.key===key))ticket.release();
    pruned=mask;
    return true;
  }
  // A turn can change eviction order even with identical membership.
  ledger.rankStandbys=()=>{
    for(const entry of ledger.held.values())if(entry.standby)entry.groundShare=0;
    if(standby.size)for(const {row,share} of projection()){
      const entry=ledger.held.get('standby/'+row.key);
      if(entry)entry.groundShare=share;
    }
  };
  // A stopped southern view can wait indefinitely for R16. Cover those
  // missing slots too. Priority work can synchronously evict as needed.
  function schedule(stamp){
    if(arm!=='candidate'||!camera)return;
    const run=++fillVersion;
    api.filling=new Promise(resolve=>requestAnimationFrame(resolve)).then(()=>{
      if(stamp===version&&run===fillVersion)return fill(stamp,run);
    }).catch(error=>{if(stamp===version)misses.set(null,String(error));});
  }
  let fillVersion=0,waitingVersion;
  function refill(){
    if(active&&!target.far&&(api.finished!=null||waitingVersion===version))schedule(version);
  }
  onSpaceReturned(ledger,refill);
  async function wait(id,stamp){
    waitingVersion=stamp;
    schedule(stamp);
    const retry=await edge.wait(id,api.stopped);
    waitingVersion=undefined;
    if(stamp===version)fillVersion++;
    return retry;
  }
  async function fill(stamp,run,outgoing){
    if(stamp!==version||!camera)return;
    const candidates=projection();
    for(const {row,share} of candidates){
      if(stamp!==version||run!==fillVersion)return;
      if(standby.has(row.key)||(outgoing?!outgoing.has(row.key):live.has(row.key)))continue;
      // The view can change during a previous outgoing download.
      if(outgoing&&!projection().some(v=>v.row===row))continue;
      const item=plan(row,0,true),ix=index.shared[item.key];
      const parent=parents.get(row.key);
      let group,map,material,g,m,bitmap;
      const ticket=standbyTicket(ledger,row.key,item.request,ix.bytes,share,()=>{
        standby.delete(row.key);
        pruned=undefined;
        parent.visible=!live.has(row.key);
        group?.removeFromParent();
        g?.dispose();m?.dispose();map?.dispose();material?.dispose();
      });
      if(!ticket){
        if(outgoing){
          const total=ledger.total([item.request]);
          api.handoverMisses??=[];
          if(api.handoverMisses.length>=64)api.handoverMisses.shift();
          api.handoverMisses.push({key:row.key,bytes:Math.max(0,total.bytes+2*ix.bytes-ledger.limit('bytes')),
            triangles:Math.max(0,total.triangles-ledger.limit('triangles')),draws:Math.max(0,total.draws-220)});
        }
        continue;
      }
      if(outgoing)departing=ticket;
      standby.set(row.key,ticket);
      const read=spec=>packet(spec,ticket.signal);
      try{
        await joined([
          geometry(item.terrain,null,read).then(value=>{g=value;}),
          geometry(ix,null,read).then(value=>{item.index=value.index;}),
          item.spec.mesh&&geometry(item.spec.mesh,null,read).then(value=>{m=value;}),
          read(item.paint).then(data=>createImageBitmap(new Blob([data],{type:'image/png'})))
            .then(value=>{bitmap=value;})
        ]);
        if(ticket.signal.aborted)continue;
        if(outgoing&&stamp!==version){ticket.release();continue;}
        g.setIndex(item.index);
        ({group,map,material}=draw(item,g,m,bitmap));
        scene.add(group);
        parent.visible=false;
        ticket.publish();
        // A newer fill may have run while this decode still held its peak.
        if(!outgoing&&run!==fillVersion)refill();
        if(outgoing)ledger.release('strip/'+row.key);
        misses.delete(row.key);
      }catch(error){
        if(ticket.signal.aborted)continue;
        misses.set(row.key,String(error));
        ticket.release();
        // A newer fill may have skipped this still-pending ticket. Give
        // that view one chance. A same-generation failure never self-wakes.
        if(stamp!==version)refill();
      }finally{if(outgoing)departing=undefined;bitmap?.close();}
    }
  }
  async function load(item,stamp,read=packet,pendingIndex){
    const {row,slot,far,x,z,width,key,sharp,terrain,spec,size,request}=item;
    if(sharp&&!atlas){
      const pool=ledger.reserve({id:'strip-atlas',pinned:true,cost:cost(focusCost(tier,0).pool)});
      if(!pool)return 'strip-atlas';
      try{atlas=canvas(2*size,size);ledger.retain(pool);}
      catch(e){ledger.cancel(pool);throw e;}
    }
    if(!pendingIndex&&!shared.has(key)){
      const ix=index.shared[key];
      const reservation=ledger.reserve({id:'strip-index/'+key,pinned:true,cost:cost(ix.bytes*2)});
      if(!reservation)return 'strip-index/'+key;
      try{
        shared.set(key,await geometry(ix));
        ledger.retain(reservation);
      }catch(e){ledger.cancel(reservation);throw e;}
    }
    const token=ledger.reserve(request);
    if(!token)return 'strip/'+row.key;
    let g,m,map,material,bitmap,group,published=false;
    function dispose(){
      parents.get(row.key).visible=!standby.get(row.key)?.published;
      group?.removeFromParent();
      // Three removes the GL index on geometry disposal. Detach it while
      // any sibling still owns the same buffer, including during a batch.
      const users=indexUsers.get(g?.index);
      if(users>1){
        indexUsers.set(g.index,users-1);
        g.setIndex(null);
      }else if(users===1)indexUsers.delete(g.index);
      if(g)g.dispose();
      m?.dispose();map?.dispose();material?.dispose();
      live.delete(row.key);
    }
    try{
      await joined([
        geometry(terrain,null,read).then(value=>{g=value;}),
        pendingIndex,
        spec.mesh&&geometry(spec.mesh,null,read).then(value=>{m=value;}),
        read(item.paint).then(data=>createImageBitmap(new Blob([data],{type:'image/png'})))
          .then(value=>{bitmap=value;}),
      ]);
      if(stamp!==version)return false;
      g.setIndex(shared.get(key).index);
      indexUsers.set(g.index,(indexUsers.get(g.index)??0)+1);
      ({group,map,material}=draw(item,g,m,bitmap));
      token.dispose=dispose;
      if(!ledger.retain(token))return false;
      scene.add(group);
      live.set(row.key,slot);
      standby.get(row.key)?.release();
      misses.delete(row.key);
      parents.get(row.key).visible=false;
      published=true;
      return true;
    }finally{
      bitmap?.close();
      if(!published){ledger.cancel(token);dispose();}
    }
  }
  // Fast path only for a fully affordable selection. Keep the original
  // serial retry path under pressure, including both orders of R16 overlap.
  async function batch(items,stamp){
    if(items.length<2||ledger.held.has('near/r16')||
       [...ledger.pending].some(t=>t.id==='near/r16'))return false;
    const overview=items[0].far&&index.overview;
    const keys=[...new Set(items.map(i=>i.key))].filter(key=>!shared.has(key));
    const extra=keys.map(key=>({id:'strip-index/'+key,pinned:true,cost:cost(index.shared[key].bytes*2)}));
    if(overview)extra.push({id:'strip-overview',pinned:true,cost:cost(overview.bytes)});
    const required=items.map(i=>i.request);
    if(items[0].sharp&&!atlas)required.push({cost:cost(focusCost(tier,0).pool)});
    if(!fits(ledger,[...extra,...required]))return false;
    const tickets=[];
    try{
      for(const spec of extra){
        const ticket=ledger.reserve(spec);
        if(!ticket)return false;
        tickets.push(ticket);
      }
      // Reserve children in this turn too. A near request cannot race
      // the preflight while the shared indices are in flight.
      const pending=new Map(keys.map((key,i)=>[key,geometry(index.shared[key]).then(g=>{
        shared.set(key,g);
        ledger.retain(tickets[i]);
      })]));
      const bundle=overview&&packet(overview);
      const read=overview?async spec=>unpack(await bundle,overview,spec):packet;
      const results=await joined([...pending.values(),bundle,
        ...items.map(item=>load(item,stamp,read,pending.get(item.key)))]);
      for(const r of results)if(typeof r==='string')api.refusals=(api.refusals??0)+1;
      return true;
    }finally{
      for(const ticket of tickets)if(ledger.pending.has(ticket)){
        if(ticket.id==='strip-overview'){
          ledger.retain(ticket);
          ledger.release(ticket.id);
        }else ledger.cancel(ticket);
      }
    }
  }
  let liveFar;
  async function update(){
    if(loading)return;
    const stamp=version;
    loading=true;
    try{
      const {x,z,far}=target;
      const wanted=select(x,z,far);
      api.wanted=wanted.map(r=>r.key);
      // Keep compatible atlas slots even when distance order changes.
      // The less detailed children have their own 512 px maps.
      const keep=new Set(),free=new Set([0,1]);
      if(arm==='candidate'&&far&&liveFar&&wanted.length===live.size){
        api.finished=performance.now();
        return;
      }
      if(arm==='candidate'&&live.size){
        // A reversal can leave a partial overview. It needs backing too.
        // Across overview boundaries the atlas and grid are incompatible.
        // Use the same visible-first standby handoff in both directions.
        if(!liveFar&&!far)wanted.forEach((row,i)=>{
          // R16 allows just one live child. A retained runner-up would
          // block the new nearest leaf until R16 leaves the ledger.
          if(i>0&&edge.present())return;
          const slot=live.get(row.key);
          if(slot===undefined||(slot<2)!==(i<2))return;
          keep.add(row.key);
          free.delete(slot);
        });
        const outgoing=new Set([...live.keys()].filter(k=>!keep.has(k)));
        if(outgoing.size){
          // setView moves the camera just after move(). Pay for both forms
          // until the outgoing leaf is backed or cannot fit the overlap.
          await new Promise(resolve=>requestAnimationFrame(resolve));
          if(stamp!==version)return;
          if(liveFar&&camera){
            // Return off-screen draws before reserving the first bridge.
            const visible=new Set(projection().map(v=>v.row.key));
            for(const key of outgoing)if(!visible.has(key))ledger.release('strip/'+key);
          }
          await fill(stamp,++fillVersion,outgoing);
          if(stamp!==version)return;
        }
      }
      clear(keep);
      liveFar=far;
      const items=[];
      wanted.forEach((row,i)=>{
        if(keep.has(row.key))return;
        const slot=i<2?free.values().next().value:i;
        free.delete(slot);
        items.push(plan(row,slot,far));
      });
      // Test the entire first upload, including its index and bitmap. The
      // atlas alone fitting does not imply that 2 MiB would remain free.
      if(items.length&&edge.present()){
        const first=items[0];
        const required=[first.request];
        if(!shared.has(first.key))required.push({cost:cost(index.shared[first.key].bytes*2)});
        if(first.sharp&&!atlas)required.push({cost:cost(focusCost(tier,0).pool)});
        if(!fits(ledger,required)){
          edge.request(true);
          if(edge.yielding){
            api.refusals=(api.refusals??0)+omitted(ledger,items);
            await wait(first.request.id,stamp);
            if(stamp!==version)return;
          }
        }
      }
      for(let slot=0;slot<items.length;slot++){
        if(stamp!==version)return;
        if(slot===0&&await batch(items,stamp))break;
        if(!far&&items.length>2&&await batch(items.slice(slot,slot+2),stamp)){
          slot++;
          continue;
        }
        const r=items[slot].row;
        if(waitsForOverlap(ledger,'strip/'+r.key)){
          api.refusals=(api.refusals??0)+omitted(ledger,items.slice(slot));
          edge.request(true);
          await wait('strip/'+r.key,stamp);
          if(stamp!==version)return;
        }
        let result=await load(items[slot],stamp);
        if(stamp!==version)return;
        if(typeof result==='string'){
          api.refusals=(api.refusals??0)+1;
          edge.request(edge.present());
          const resume=await wait(result,stamp);
          if(stamp!==version)return;
          if(resume&&ledger.retryable(result))result=await load(items[slot],stamp);
        }
        if(result!==true){
          if(stamp!==version)return;
          if(!slot)clear(keep);
          break;
        }
      }
      if(stamp===version){
        api.finished=performance.now();
        // setView updates the camera synchronously after move. Defer the
        // projection even when the requested sharp set is empty.
        if(!far)schedule(stamp);
      }
    }catch(e){
      failures.push(String(e));
      if(stamp===version)api.finished=performance.now();
    }
    finally{loading=false;if(active&&stamp!==version)update();}
  }
}
