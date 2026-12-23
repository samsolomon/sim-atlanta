/** Comparison build only. Resolve input before constructing the shared strip, even on reversal. */
import * as THREE from 'three';
import { mergeRows } from '../../src/city/east-far';
import manifest from 'virtual:tile-look';

const arm = new URLSearchParams(location.search).get('tiles');
const log = (window as any).tileLog = [] as any[];
export const enabled = arm === 'equal' || arm === 'candidate' || arm === 'hot';

async function packet(spec: {hash:string;bytes:number}) {
  const worker = new Worker(new URL('./worker.mjs',import.meta.url), {type:'module'});
  try {
    const mesh = await new Promise<any>((resolve,reject) => {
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

export async function prepare(row:string) {
  if(!enabled || !manifest.rows[row])return [];
  const mode = arm==='candidate'?'compact':'hot';
  const list = manifest.rows[row];
  const parts=[];
  for(const item of list) parts.push(await packet(item[mode]));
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
  const response=await fetch('/tiles/'+spec.hash,{redirect:'error'});
  if(!response.ok)throw Error(response.statusText);
  const data=await response.arrayBuffer();
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  if(data.byteLength!==spec.bytes || Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')!==spec.hash)
    throw Error('Invalid upper packet');
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
if(enabled) {
  (window as any).tileCoverage=Promise.all(Object.keys(manifest.upper)
    .filter(id=>/^[56]\//.test(id)).map(id=>upper(manifest.upper[id])));
}
