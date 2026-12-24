import * as THREE from 'three';
import manifest from 'virtual:tile-look';
import { Refinements, Admission, cost, cut, limits, MiB, priority } from './admission.mjs';

const params=new URLSearchParams(location.search);
export const arm=params.get('tiles');
export const enabled=arm==='equal'||arm==='candidate'||arm==='hot';
export const width=params.get('workers')==='2'?2:1;
const retries=new Refinements();
export const ledger=new Admission('low');
let resolveTier:(quality:string)=>void;
export const tierReady=new Promise<string>(resolve=>{resolveTier=resolve;});
export function selectTier(quality:'high'|'low'){
  if(!enabled)return;
  ledger.cap=limits[quality];
  resolveTier(quality);
}
const data={generation:0,firstColour:null as number|null,traffic:false,
  tileCompiles:0,programs:0,cut:[] as any[],culled:0,selected:[] as string[],cost:{},rejected:ledger.rejected};
if(enabled)(window as any).tileAudit=data;
let view:any, previous='', last=0;
const box=new THREE.Box3(), frustum=new THREE.Frustum(), matrix=new THREE.Matrix4();
function intersects(node:any){
  const [x,z,r,b]=node.bounds;
  box.min.set(x,node.floor,z);
  box.max.set(r,node.top,b);
  return frustum.intersectsBox(box);
}
export function sampleView(camera:THREE.PerspectiveCamera,target:THREE.Vector3,
    renderer:THREE.WebGLRenderer,traffic:boolean,tier:string){
  if(!enabled)return;
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  data.traffic=traffic;
  (data as any).pending=ledger.pending.size;
  data.programs=renderer.info.programs?.length??0;
  const t=performance.now();
  if(view&&t-last<150)return;
  const {x,y,z}=camera.position;
  const key=[target.x,target.z,x,y,z].map(n=>Math.round(n/100)).join('/');
  const dt=Math.max(1,t-last);
  view={x,y,z,cx:target.x,cz:target.z,
    dx:view?Math.max(-800,Math.min(800,(target.x-view.cx)*500/dt)):0,
    dz:view?Math.max(-800,Math.min(800,(target.z-view.cz)*500/dt)):0,
    focal:renderer.domElement.height*camera.projectionMatrix.elements[5]/2,
    threshold:tier==='high'?3:6};
  last=t;
  data.cut=cut(manifest.tree,'6/0/0',view,intersects);
  const all=Object.keys(manifest.tree).filter(id=>id.startsWith('0/'));
  data.culled=all.filter(id=>!intersects(manifest.tree[id])).length;
  if(key!==previous){
    previous=key;
    const visible=new Set(Object.keys(manifest.rows).filter(row=>manifest.rows[row].some((p:any)=>intersects(manifest.tree[p.key]))));
    data.generation=ledger.start(visible);
  }
  for(const entry of ledger.held.values())if(!entry.pinned)entry.benefit=benefit(entry.id);
  data.selected=[...ledger.held.keys()];
  data.cost=ledger.total();
}
export const hasDetail=(row:string)=>ledger.held.has(row);
// Explicit row teardown has already released the meshes. Do not downgrade twice.
export const forget=(row:string)=>ledger.held.delete(row);
export function order(list:any[]){
  const score=(p:any)=>view?priority({...manifest.tree[p.key],error:5},view).benefit:0;
  return [...list].sort((a,b)=>score(b)-score(a));
}
export function reserveRow(row:string,list:any[],mode:string){
  const n=(f:(v:any)=>number)=>list.reduce((s,v)=>s+f(v),0);
  const decoded=n(i=>i.decoded), triangles=n(i=>i.triangles);
  const textures=row==='east-s10'?[[2550,1230]]:row==='east-s11'?[[2550,600]]:[];
  const passes=[{bytes:0,draws:2,triangles}];
  const resident=cost({decoded:decoded*2,upload:decoded*2,textures,passes});
  // Held row, merged strip, newly assembled strip and transient Worker JSON.
  const peak=cost({decoded:decoded*4,upload:decoded*2,textures,passes,
    transfer:manifest.parents[row].transient+n(i=>i[mode].bytes+i[mode].raw*4)});
  retries.record(row,ledger.generation);
  const value=benefit(row);
  return ledger.reserve({id:row,cost:peak,resident,programs:data.tileCompiles,visible:value>0,
    speculative:value===0,benefit:value});
}
export function admitBase(tier:string){
  const high=tier==='high';
  // Shared strip and allowances for moving agents, shadows and post passes.
  // Charge all coarse east forms once, even before reaching them. They are
  // the non-evictable backing for later detail and share the two strip draws.
  const parents=Object.values<any>(manifest.parents);
  const base=parents.reduce((n,p)=>n+p.decoded,0);
  const budget=cost({decoded:base*2,upload:base,textures:[high?[850,4000]:[425,2000]],passes:[
    {bytes:manifest.coverage.bytes,triangles:manifest.coverage.triangles,draws:16},
    {bytes:0,triangles:parents.reduce((n,p)=>n+p.triangles,0),draws:2},
    {bytes:2*MiB,triangles:50000,draws:8},
    {bytes:4*MiB,triangles:100000,draws:12},
    {bytes:4*MiB,triangles:24,draws:12},
  ]});
  const token=ledger.reserve({id:'shared',cost:budget,pinned:true});
  if(!token)throw Error('Shared tile budget');
  ledger.retain(token);
}
export function publishRow(token:any,list:any[],parts:THREE.BufferGeometry[],ground:THREE.BufferGeometry){
  const keys=list.map(item=>item.key);
  const ready=new Map(keys.map((id,i)=>[id,{ground:!!ground.attributes.position?.count,masses:!!parts[i]?.index,traffic:data.traffic}]));
  return ledger.publish(token,keys,ready,data.tileCompiles);
}
export function colour(){
  if(data.firstColour===null)data.firstColour=performance.now();
}

import { cull } from './cells.mjs';
export function updateCells(draw:THREE.BufferGeometry){
  if(enabled&&view)(data as any).skippedTriangles=cull(draw,frustum);
}

// The row already has a complete coloured City form before attaching detail.
// Its plate, handoff and lamps remain owned by the parent on a downgrade.
export function backing(row:string,dispose:()=>void){
  const entry=ledger.held.get(row);
  if(!entry)return;
  entry.backed=()=>true;
  entry.dispose=dispose;
}

function benefit(row:string) {
  if(!view||!manifest.rows[row])return 0;
  return Math.max(...manifest.rows[row].map((p:any)=>{
    const node=manifest.tree[p.key];
    const [left,top,right,bottom]=node.coverage;
    const selected=data.cut.find(({id})=>{
      const [a,b,c,d]=manifest.tree[id].coverage;
      return left>=a&&right<=c&&top>=b&&bottom<=d;
    });
    if(!selected)return 0;
    const level=Number(selected.id.split('/')[0]);
    return priority({...node,error:5},view).benefit/2**level;
  }));
}
export function rankRows(rows:string[],visible:string[],built:string[]){
  if(!enabled)return rows;
  const opening=(id:string)=>visible.includes(id)&&!built.includes(id);
  return [...rows].sort((a,b)=>Number(opening(b))-Number(opening(a))||benefit(b)-benefit(a));
}

export function refine(id:string,view:{visible:string[];built:string[];orbitM:number},maxOrbitM:number){
  return enabled&&ledger.canRefine(view.orbitM,maxOrbitM,id)&&!!manifest.rows[id]&&retries.wanted(id,ledger.generation,
    view.visible.includes(id)&&!view.built.includes(id),hasDetail(id));
}

// Only changes between these two callbacks belong to this mesh. Booting City
// compiles unrelated layers while the Worker awaits data.
export function observePrograms(mesh:THREE.Mesh){
  (window as any).tilePrograms??=0;
  let before=0;
  mesh.onBeforeRender=renderer=>{before=renderer.info.programs?.length??0;};
  mesh.onAfterRender=renderer=>{
    const added=(renderer.info.programs?.length??0)-before;
    if(added>0){
      data.tileCompiles+=added;
      (window as any).tilePrograms=data.tileCompiles;
    }
  };
}
