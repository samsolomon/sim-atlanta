import * as T from 'three';
import {scale,focusCost} from './compact.mjs';
import {limits} from './admission.mjs';

const cost=(bytes,triangles=0,draws=0)=>({bytes,triangles,draws});
const rgbBytes=size=>Math.ceil(size*size*16/3)+4*size*size;
const types={Uint16Array,Int16Array,Int8Array,Uint8Array,Uint32Array};
const fields={p:['position',3],n:['normal',3],uv:['uv',2],c:['color',3],style:['aStyle',1],base:['aBase',1],idx:['index',1]};

async function packet({hash,bytes}){
  if(!/^[0-9a-f]{64}$/.test(hash)||!Number.isSafeInteger(bytes)||bytes<1||bytes>25*1024**2)throw Error('Bad strip reference');
  for(let n=0;n<2;n++)try{
    const res=await fetch('/strip/'+hash,{redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error('Strip HTTP '+res.status);
    const raw=await res.arrayBuffer();
    if(raw.byteLength!==bytes)throw Error('Strip packet length');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw));
    if(Array.from(digest,v=>v.toString(16).padStart(2,'0')).join('')!==hash)throw Error('Strip packet hash');
    return raw;
  }catch(e){if(n)throw e;}
}
async function geometry(spec,index){
  const raw=await packet(spec),g=new T.BufferGeometry();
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

// The only caller is the test camera in strip.config.ts. Parent draws remain
// valid until every geometry, map and admission ticket for a child is ready.
export function study(ledger,release){
  const arm=new URLSearchParams(location.search).get('tiles');
  if(!['equal','candidate','current'].includes(arm))return;
  let scene,tier,land,masses,index,active=false,loading=false,version=0,target,atlas;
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
  let firstS1=true;
  const api=window.strip={
    peak,failures,live,parents,ledger,
    takeOpening(row){
      if(row!=='east-s1'||!firstS1)return false;
      firstS1=false;
      return !masses;
    },
    materials(a,b){land=a;masses=b;start();},
    connect(s,q,price){scene=s;tier=q;api.priceBytes=price;if(arm==='current')ledger.cap=limits[q];start();},
    testPoint(x,z){if(active&&z<index.mask[3])return {x,z};},
    height(x,z){
      if(api.testPoint(x,z))return nearest(index.rows,x,z)[0]?.y;
    },
    move(x,z,dist){
      if(!api.ready)return;
      active=true;
      target={x,z,dist};
      api.stopped=performance.now();
      api.finished=null;
      version++;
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
      ledger.retain(ticket);
      scene.add(...parents.values());
      api.ready=performance.now();
    }catch(e){
      if(ticket)ledger.cancel(ticket);
      failures.push(String(e));
    }finally{loading=false;}
  }
  function clear(){
    for(const key of [...live.keys()])ledger.release('strip/'+key);
    for(const [w,g] of shared){
      g.dispose();
      ledger.release('strip-index/'+w);
    }
    shared.clear();
    if(atlas){
      atlas.dispose();atlas.image.width=0;atlas=null;
      ledger.release('strip-atlas');
    }
  }
  async function load(row,slot,stamp,far){
    const [x,z,end]=row.coverage,width=end-x;
    const q=slot<2?tier:'low',sharp=!far&&slot<2;
    const terrain=far?row.coarse:row.terrain,key=far?'far'+width:width;
    const spec=far?{mesh:row.skyline,decoded:terrain.bytes+(row.skyline?.bytes??0),
      triangles:(index.shared[key].layout.idx[2]+(row.skyline?.layout.idx[2]??0))/3}:row[q];
    const size=sharp?spec.width:far?192:512;
    if(sharp&&!atlas){
      const pool=ledger.reserve({id:'strip-atlas',pinned:true,cost:cost(focusCost(tier,0).pool)});
      if(!pool)return 'strip-atlas';
      try{atlas=canvas(2*size,size);ledger.retain(pool);}
      catch(e){ledger.cancel(pool);throw e;}
    }
    if(!shared.has(key)){
      const ix=index.shared[key];
      const reservation=ledger.reserve({id:'strip-index/'+key,pinned:true,cost:cost(ix.bytes*2)});
      if(!reservation)return 'strip-index/'+key;
      try{
        shared.set(key,await geometry(ix));
        ledger.retain(reservation);
      }catch(e){ledger.cancel(reservation);throw e;}
    }
    const bytes=2*spec.decoded+(sharp?0:rgbBytes(size));
    const resident=cost(bytes,spec.triangles,2);
    const token=ledger.reserve({id:'strip/'+row.key,pinned:true,resident,
      cost:cost(bytes+4*size*size+row.paint[size].bytes,spec.triangles,2)});
    if(!token)return 'strip/'+row.key;
    let g,m,map,material,bitmap,group,published=false;
    function dispose(){
      group?.removeFromParent();
      // Clear retires the entire selection synchronously, so the last
      // rendered geometry also frees its shared GPU index.
      if(g)g.dispose();
      m?.dispose();map?.dispose();material?.dispose();
      parents.get(row.key).visible=true;live.delete(row.key);
    }
    try{
      g=await geometry(terrain,shared.get(key).index);
      if(spec.mesh)m=await geometry(spec.mesh);
      bitmap=await createImageBitmap(new Blob([await packet(row.paint[size])],{type:'image/png'}));
      if(stamp!==version)return false;
      map=sharp?atlas.clone():canvas(size,size);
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
      material=land.clone();
      material.onBeforeCompile=land.onBeforeCompile;
      material.customProgramCacheKey=land.customProgramCacheKey;
      material.map=map;
      const ground=new T.Mesh(g,material);
      ground.position.set(x,-323.8,z);ground.scale.setScalar(scale);
      ground.receiveShadow=true;ground.raycast=()=>{};
      group=new T.Group();
      group.add(ground);
      if(m)group.add(place(m,masses,x,z));
      token.dispose=dispose;
      if(!ledger.retain(token))return false;
      scene.add(group);parents.get(row.key).visible=false;
      live.set(row.key,slot);published=true;
      return true;
    }finally{
      bitmap?.close();
      if(!published){ledger.cancel(token);dispose();}
    }
  }
  async function update(){
    if(loading)return;
    const stamp=version;
    loading=true;
    try{
      const {x,z,dist}=target;
      const far=dist>2200;
      const wanted=arm==='current'?[]:far?index.rows:
        z>index.mask[3]+200||(x<2100&&z>index.mask[3]-300)?[]:nearest(index.rows,x,z);
      api.wanted=wanted.map(r=>r.key);
      clear();
      for(const [slot,r] of wanted.entries()){
        // Do not clear and reload the first child while waiting for R16.
        // After the normal retry window, leave the other parents coloured.
        while(stamp===version&&waitsForOverlap(ledger,'strip/'+r.key)){
          if(performance.now()-api.stopped>=3000){
            api.finished=performance.now();
            return;
          }
          await new Promise(resolve=>setTimeout(resolve,32));
        }
        if(stamp!==version)return;
        let result=await load(r,slot,stamp,far);
        if(stamp!==version)return;
        if(typeof result==='string'){
          api.refusals=(api.refusals??0)+1;
          // Do not tear down published siblings to retry this request.
          while(stamp===version&&!ledger.retryable(result)&&performance.now()-api.stopped<3000)
            await new Promise(resolve=>setTimeout(resolve,32));
          if(stamp!==version)return;
          if(ledger.retryable(result)&&performance.now()-api.stopped<3000)
            result=await load(r,slot,stamp,far);
        }
        if(result!==true){
          if(stamp!==version)return;
          if(!slot)clear();
          break;
        }
      }
      api.finished=performance.now();
    }catch(e){failures.push(String(e));api.finished=performance.now();}
    finally{loading=false;if(stamp!==version)update();}
  }
}
