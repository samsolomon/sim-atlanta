import * as T from 'three';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';
import type {Patch, StudyRun} from './adapter';
import fixture from './fixture';

// Directed OSM runs. Interior stations are inferred by chainage between B3
// class-2 observations (NAVD88 metres). Keep the staggered mouths independent.
const [west,,,east]=afc.channels;
const profiles = [
  [[1030568104,293.21,293.13],[38987117,293.13,292.51],[1030568105,292.51,west.ends[0].ground],
    [Number(west.id),west.ends[0].ground,west.ends[1].ground]],
  [[Number(east.id),east.ends[1].ground,east.ends[0].ground],
    [197122537,east.ends[0].ground,292.25],[1030568106,292.25,292.81]],
];

// Only the first ~100 m of the four neighbours belong to the tie-ins.
// Distances are from the joint, not the OSM start for inbound runs.
const ties = [
  [678209707,true,96.18,293.21,292.83],[90113474,false,100,292.81,292.82],
  [40010290,true,97.75,east.ends[1].ground,283.67],[197122543,false,100,west.ends[1].ground,282.91],
] as const;

export function firstPlacement(site:'stack'|'afc'):Patch {
  // Peachtree is already in the larger AFC halo. Never append the smaller
  // Peachtree window, which would double the bridge and both sidewalks.
  const patch=fixture.patches[site];
  if(site==='stack')return patch;
  const replacements=new Map<number,StudyRun>();
  for(const chain of profiles){
    let last:string|undefined;
    for(const [way,a,b] of chain){
      const run=patch.roads.find(r=>r.way===way);
      if(!run || (last && run.pts[0].join()!==last))throw Error('Disconnected GA 400 '+way);
      last=run.pts.at(-1)!.join();
      const stations=[0];
      for(const [i,[x,z]] of run.pts.slice(1).entries()){
        const [u,v]=run.pts[i];
        stations.push(stations[i]+Math.hypot(x-u,z-v));
      }
      const deckNavd88M=stations.map(s=>T.MathUtils.lerp(a,b,s/stations.at(-1)!));
      replacements.set(way,{...run,kind:'bridge',rampApproach:true,deckNavd88M});
    }
  }
  for(const [way,inbound,reach,near,far] of ties){
    const run=patch.roads.find(r=>r.way===way)!;
    const axis=run.pts.slice();
    if(inbound)axis.reverse();
    const pts=[axis[0]],deckNavd88M=[near];
    let s=0;
    for(const [x,z] of axis.slice(1)){
      const [u,v]=pts.at(-1)!,length=Math.hypot(x-u,z-v);
      const t=Math.min(1,(reach-s)/length);
      pts.push([u+(x-u)*t,v+(z-v)*t]);
      s+=length*t;
      deckNavd88M.push(T.MathUtils.lerp(near,far,s/reach));
      if(t<1)break;
    }
    if(s<reach-.01)throw Error('Short tie '+way);
    if(inbound){pts.reverse();deckNavd88M.reverse();}
    replacements.set(way,{...run,pts,kind:'bridge',deckNavd88M,rampApproach:true,rampToe:inbound?'start':'end'});
  }
  return {...patch,roads:patch.roads.map(r=>replacements.get(r.way)??r)};
}

// Lossless offline packet. Keep triangle order (including the far prefix),
// normals, paint and wall seams. Welding on position alone loses hard edges.
export function packRoad(source:T.BufferGeometry){
  if(source.index || source.groups.length)throw Error('Expected one unindexed kit batch');
  const attrs=Object.entries(source.attributes);
  const rows:number[]=[],index:number[]=[],unique=new Map<string,number>();
  const keys=attrs.map(([,a])=>{
    if(!(a instanceof T.BufferAttribute))throw Error('Interleaved road attribute');
    const stride=a.itemSize*a.array.BYTES_PER_ELEMENT;
    const bytes=new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength);
    return (i:number)=>String.fromCharCode(...bytes.subarray(i*stride,(i+1)*stride));
  });
  for(let i=0;i<source.attributes.position.count;i++){
    const key=keys.map(k=>k(i)).join('');
    let id=unique.get(key);
    if(id===undefined){id=rows.length;unique.set(key,id);rows.push(i);}
    index.push(id);
  }
  const packed=new T.BufferGeometry();
  for(const [name,a] of attrs){
    const values=a.array.slice(0,rows.length*a.itemSize);
    rows.forEach((i,j)=>values.set(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize),j*a.itemSize));
    packed.setAttribute(name,new T.BufferAttribute(values,a.itemSize,a.normalized));
  }
  packed.setIndex(index);
  packed.setDrawRange(source.drawRange.start,source.drawRange.count);
  return packed;
}

// Cover the shoulder too. The kit's sparse fill probes can miss the raised
// bank between two OSM vertices. Cut the ground, never raise the road.
export function approachCuts(patch:Patch){
  return [...profiles.flat(),...ties].flatMap(([id])=>{
    const run=patch.roads.find(r=>r.way===id)!;
    const h=run.deckNavd88M!;
    return run.pts.slice(1).map(([x,z],i)=>{
      const [u,v]=run.pts[i],dx=x-u,dz=z-v,len=Math.hypot(dx,dz);
      const cross=(s:number,w:number):[number,number]=>[u+(dx*s-dz*w)/len,v+(dz*s+dx*w)/len];
      const edge=7.25;
      return {grade:true,conformEdges:true,ring:[cross(-.5,-edge),cross(-.5,edge),cross(len+.5,edge),cross(len+.5,-edge)],
        floor:(a:number,b:number)=>T.MathUtils.lerp(h[i],h[i+1],((a-u)*dx+(b-v)*dz)/(len*len))-323.8};
    });
  });
}
