/** Comparison build only. Resolve input before constructing the shared strip, even on reversal. */
import * as THREE from 'three';
import {upperIndex} from './reclaim.mjs';
import { mergeRows } from '../../src/city/east-far';
import manifest from 'virtual:tile-look';

import {dispatch,cost} from './admission.mjs';
import {arm,enabled,ledger,order,reserveRow,publishRow,admitBase,width,tierReady} from './session';
export {enabled} from './session';
const log = (window as any).tileLog = [] as any[];

async function packet(spec: {hash:string;bytes:number}) {
  const worker = new Worker(new URL('./worker.mjs',import.meta.url), {type:'module'});
  try {
    const mesh = await new Promise<any>((resolve,reject) => {
      const timer=setTimeout(()=>reject(Error('Tile worker timeout')),8000);
      worker.addEventListener('message',()=>clearTimeout(timer));
      worker.addEventListener('error',()=>clearTimeout(timer));
      worker.onmessage = e => e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
      worker.onerror = e => reject(Error(e.message));
      worker.postMessage(spec);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(mesh.p,3));
    g.setAttribute('normal',new THREE.BufferAttribute(mesh.n,3,true));
    g.setAttribute('color',new THREE.BufferAttribute(mesh.c,3,true));
    g.setIndex(new THREE.BufferAttribute(mesh.idx,1));
    g.userData.ranges=mesh.ranges;
    return g;
  } finally { worker.terminate(); }
}

// Reserve before City fetches even the row context. If a row is withdrawn
// before the Worker starts, the outer finally still gives back its ticket.
export async function loadReserved(row:string,load:(token:any)=>Promise<void>){
  if(!enabled||!manifest.rows[row])return load(null);
  const levels=await coverage;
  const token=levels.length?reserveRow(row,manifest.rows[row],arm==='candidate'?'compact':'hot'):null;
  try{await load(token);}
  catch(error){
    if(token&&ledger.held.get(row)===token)ledger.release(row);
    throw error;
  }
  finally{if(token)ledger.cancel(token,'withdrawn');}
}
export async function prepare(row:string,token:any) {
  if(!enabled || !manifest.rows[row])return [];
  const mode = arm==='candidate'?'compact':'hot';
  const list=order(manifest.rows[row]);
  if(!token)return [];
  try{
    const parts=await dispatch(list,width,(item:any)=>packet(item[mode]));
    return {parts,list,mode};
  }catch(error){
    ledger.cancel(token);
    console.warn('Retaining City far form',row,error);
    return [];
  }
}

export function publish(row:string,token:any,prepared:any,ground:THREE.BufferGeometry){
    if(!prepared.parts)return [];
    const {list,parts,mode}=prepared;
    if(!publishRow(token,list,parts,ground))return [];
    log.push({row,mode,bytes:list.reduce((n:number,e:any)=>n+e[mode].bytes,0),
      triangles:list.reduce((n:number,e:any)=>n+e.triangles,0)});
    return parts;
}

export function combine(base:THREE.BufferGeometry,parts:THREE.BufferGeometry[]){
  if(!parts.length)return base;
  function slice(g:THREE.BufferGeometry, begin:number, end:number, startIndex:number, endIndex:number){
    const out=new THREE.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes)){
      out.setAttribute(name,new THREE.BufferAttribute(a.array.slice(begin*a.itemSize,end*a.itemSize),a.itemSize,a.normalized));
    }
    const index=g.index!.array.slice(startIndex,endIndex);
    for(let i=0;i<index.length;i++)index[i]-=begin;
    out.setIndex(new THREE.BufferAttribute(index,1));
    return out;
  }
  const walls=parts.map(g=>slice(g,0,g.userData.ranges[0],0,g.userData.ranges[1]));
  const extras=parts.map(g=>slice(g,g.userData.ranges[0],g.attributes.position.count,g.userData.ranges[1],g.index!.count));
  const count=walls.reduce((sum,g)=>sum+g.attributes.position.count,0);
  // A hand-built landmark (PCM) can mask a subset of the input rings.
  // Retain the already filtered batch in that case, including the landmark lights.
  const sourceEnd=base.userData.buildingEnd;
  const i=base.index!.array.findIndex(v=>v>=sourceEnd);
  const tail=slice(base,sourceEnd,base.attributes.position.count,i<0?base.index!.count:i,base.index!.count);
  const result=mergeRows(count===sourceEnd?[...walls,tail,...extras]:[base,...extras]);
  const boxes=parts.map(part=>{
    part.computeBoundingBox();
    return part.boundingBox!;
  });
  const cells=[];
  let cursor=0;
  if(count===sourceEnd)walls.forEach((g,i)=>{
    cells.push([cursor,cursor+g.index!.count,boxes[i]]);
    cursor+=g.index!.count;
  });
  cursor+=(count===sourceEnd?tail:base).index!.count;
  extras.forEach((g,i)=>{
    cells.push([cursor,cursor+g.index!.count,boxes[i]]);
    cursor+=g.index!.count;
  });
  result.userData.cells=cells;
  let offset=base.attributes.position.count;
  result.userData.crowns=parts.map((part,i)=>{
    const [walls,,trees]=part.userData.ranges;
    const first=offset+trees-walls;
    offset+=extras[i].attributes.position.count;
    return [first,offset];
  });
  result.userData.buildingEnd=sourceEnd;
  return result;
}

// Keep one decoded relief and skyline per top level for the life of the comparison tab.
// The normal City layers continue to own the draw until the replacement is approved.
async function upper(spec:{hash:string;bytes:number}) {
  if(!/^[a-f0-9]{64}$/.test(spec.hash))throw Error('Invalid upper hash');
  const response=await fetch('/tiles/'+spec.hash,{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error(response.statusText);
  const data=await response.arrayBuffer();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(data.byteLength!==spec.bytes || Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')!==spec.hash)
    throw Error('Invalid upper packet');
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
async function coarse(){
  if(!enabled)return [];
  admitBase(await tierReady);
  const levels=[];
  for(const id of Object.keys(manifest.upper).filter(id=>/^[56]\//.test(id)).sort().reverse()){
    const spec=manifest.upper[id];
    const token=ledger.reserve({id,pinned:true,cost:cost({decoded:spec.raw*6,transfer:spec.bytes})});
    if(!token)break;
    try{
      // JSON and transfer buffers are transient. Charge the arrays actually
      // retained by this tab after the decode peak has passed.
      const {relief,colors,indices,skyline}=await upper(spec);
      const decoded={relief:new Float32Array(relief),colors:new Uint8Array(colors),
        indices:upperIndex(indices),skyline:{p:new Float32Array(skyline.p),
          n:new Int8Array(skyline.n),c:new Uint8Array(skyline.c),idx:upperIndex(skyline.idx)}};
      const bytes=[decoded.relief,decoded.colors,decoded.indices,...Object.values(decoded.skyline)]
        .reduce((n,a)=>n+a.byteLength,0);
      if(bytes>token.cost.bytes)throw Error('Coarse reservation exceeded');
      token.resident=cost({decoded:bytes});
      ledger.retain(token);
      levels.push(decoded);
    }catch(error){
      ledger.cancel(token);
      console.warn('Missing coarse coverage',id,error);
      break;
    }
  }
  return levels;
}
const coverage=coarse();
if(enabled)(window as any).tileCoverage=coverage;
