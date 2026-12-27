import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {decodePlaceholder} from '../../src/city/placeholder-data';
import {decodeEastFar} from '../../src/city/east-far-data';
import {buildArea} from '../../src/city/placeholder';
import {foundation} from '../../src/terrain/model';
import {joinedEdges} from './joins.mjs';

// Keep the entire board available on the first request, including offline or
// expired sessions. Geometry and paint come from the same pinned inputs.
export function cover(leaves:Map<string,any>){
  const files:Record<string,string>={},styles:Record<string,any>={};
  const terrain=new Map<string,number[]>();
  for(const leaf of leaves.values())for(const [x,h,z,...rgb] of leaf.relief)terrain.set(x+','+z,rgb);
  let bytes=0,triangles=0,separateBytes=0,separateDraws=0;
  for(const name of ['board','south','east']){
    const path='scene/placeholder/'+name+'.bin.gz';
    const source=readFileSync('public/data/'+path);
    files[path]=source.toString('base64');
    for(const d of decodePlaceholder(Uint8Array.from(gunzipSync(source)).buffer)){
      const {id,ox,oz,ground}=d.area;
      const g=buildArea(d).geometry;
      const colors=[];
      for(let i=0;i<ground.cols*ground.rows;i++){
        const x=ox+g.attributes.position.getX(i)/10,z=oz+g.attributes.position.getZ(i)/10;
        const key=[x,z].map(v=>20*Math.round(v/20)).join(',');
        const rgb=terrain.get(key);
        if(!rgb)throw Error('Uncovered '+id+' '+key);
        colors.push(...rgb);
      }
      const paint=id.startsWith('east-')||id==='r16'
        ? decodeEastFar(Uint8Array.from(gunzipSync(readFileSync('public/data/scene/placeholder/far/'+id+'.bin.gz'))).buffer).colors
        : undefined;
      const attrBytes=Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0);
      const resident=2*(attrBytes+g.attributes.position.count*3)+3*g.index!.array.byteLength;
      const count=g.index!.count/3;
      bytes+=resident;
      // Individual placeholders have one CPU and one GPU index, no live master.
      separateBytes+=resident-g.index!.array.byteLength;
      separateDraws++;
      triangles+=count;
      styles[id]={ground:Buffer.from(colors).toString('base64'),paint:paint&&Buffer.from(paint).toString('base64')};
    }
  }
  const read=(id:string,file:string)=>readFileSync('public/data/scene/square-board/'+id+'/'+file);
  const pairs=joinedEdges((id:string)=>{
    const ground=read(id,'ground.i16');
    const meta=JSON.parse(read(id,'ground.json').toString());
    if(createHash('sha256').update(ground).digest('hex')!==meta.sha256)throw Error('Stale '+id);
    return {meta,ground:new Int16Array(Uint8Array.from(ground).buffer),context:JSON.parse(read(id,'context.json').toString())};
  });
  for(const pair of pairs){
    const owner=pair.owner;
    const context=JSON.parse(read(owner,'context.json').toString());
    const meta=JSON.parse(read(owner,'ground.json').toString());
    const samples=read(owner,'ground.i16');
    const y=(x:number,z:number)=>{
      const col=Math.max(0,Math.min(meta.cols-1,Math.round((x-meta.bounds.minX)/meta.stepM)));
      const row=Math.max(0,Math.min(meta.rows-1,Math.round((z-meta.bounds.minZ)/meta.stepM)));
      return samples.readInt16LE(2*(row*meta.cols+col))/10-meta.vertical.sceneZeroNavd88M;
    };
    pair.halves=context.buildings.filter((b:any)=>pair.buildings.includes(b.id.split('/')[0]))
      .map((b:any)=>({id:b.id,cls:b.cls,rings:b.rings,floorY:b.floorY??foundation(b.rings,y,meta.stepM/2)}));
  }
  return {files,styles,pairs,bytes,triangles,separateBytes,separateDraws};
}
