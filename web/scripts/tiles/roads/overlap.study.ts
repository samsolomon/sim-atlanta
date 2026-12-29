// Only the two first-placement windows. Build outside web/public and the City graph.
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import * as T from 'three';
import {it,expect} from 'vitest';
import {adapt,buildRoadStudy} from './adapter';
import {approachCuts,firstPlacement,packRoad} from './placement';
import {financialCenter} from './afc';
import {baseGround} from '../../../src/models/landmarks/financial-center/facade';
import afc from '../../../../pipeline/prototypes/ga400/afc.json';

for(const tier of ['low','high'] as const)it('exports '+tier+' first-placement batches',async()=>{
  const parts:Buffer[]=[],ranges:{site:string;name:string;start:number;count:number}[]=[];
  let offset=0;
  // Bind one aligned packet directly, without a second decoded copy. The
  // existing east-far facade material reads style -3 as a warm luminous face.
  const batches=[];
  for(const site of ['stack','afc'] as const){
    const patch=firstPlacement(site),{city,grid}=adapt(patch);
    const study=buildRoadStudy(city,grid,tier,site==='afc'?approachCuts(patch):[]);
    try{
      const pos:number[]=[],normal:number[]=[],color:number[]=[],style:number[]=[],idx:number[]=[];
      function add(name:string,g:T.BufferGeometry,tint:T.Color,light=false,matrix=new T.Matrix4()){
        const start=idx.length,base=pos.length/3;
        const {position:p,normal:n,color:c}=g.attributes;
        const vector=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(matrix);
        for(let i=0;i<p.count;i++){
          const v=vector.fromBufferAttribute(p,i).applyMatrix4(matrix);
          pos.push(v.x,v.y,v.z);
          vector.fromBufferAttribute(n,i).applyNormalMatrix(nm);
          normal.push(...vector.toArray().map(x=>Math.round(x*127)));
          const rgb=c?[c.getX(i),c.getY(i),c.getZ(i)]:tint.toArray();
          color.push(...rgb.map(v=>Math.round(T.MathUtils.clamp(v,0,1)*255)));
          style.push(light?-3:-1);
        }
        for(let i=0;i<(g.index?.count??p.count);i++)idx.push(base+(g.index?.getX(i)??i));
        ranges.push({site,name,start,count:idx.length-start});
      }
      await expect.poll(()=>study.piers.mesh.count).toBe(site==='stack'?78:14);
      if(site==='afc')study.surface.carve(baseGround(afc.towers.map(t=>t.ring)));
      // Retain the full graded grids for the stress price, even though the
      // production design would replace the overlapping terrain triangles.
      add('terrain',study.surface.geometry,new T.Color('#abb98c'));
      for(const mesh of study.transport.group.children as T.Mesh[])
        add('road',packRoad(mesh.geometry),new T.Color());
      const piers=study.piers.mesh,m=new T.Matrix4();
      for(let i=0;i<piers.count;i++){
        piers.getMatrixAt(i,m);
        add('support',piers.geometry,piers.material.color,false,m);
      }
      if(site==='afc'){
        const {shell,lamps}=financialCenter(new T.Scene(),tier,'batch');
        add('shell',shell.geometry,new T.Color());
        for(const lamp of lamps.children as T.Mesh[])add('lamp',lamp.geometry,new T.Color(),true);
      }
      const layout:Record<string,[string,number,number,number,boolean]>={};
      for(const [key,array,width,norm] of [
        ['position',Float32Array.from(pos),3,false],['normal',Int8Array.from(normal),3,true],
        ['color',Uint8Array.from(color),3,true],['aStyle',Int8Array.from(style),1,false],
        ['aBase',new Int16Array(style.length).fill(1),1,false],
        ['index',style.length>=65535?Uint32Array.from(idx):Uint16Array.from(idx),1,false],
      ] as const){
        const pad=(4-offset%4)%4;
        parts.push(Buffer.alloc(pad),Buffer.from(array.buffer));
        offset+=pad;
        layout[key]=[array.constructor.name,offset,array.length,width,norm];
        offset+=array.byteLength;
      }
      const groups:{name:string;start:number;count:number}[]=[];
      for(const r of ranges.filter(r=>r.site===site)){
        if(r.name==='support'&&groups.at(-1)?.name==='support')groups.at(-1)!.count+=r.count;
        else groups.push({name:r.name,start:r.start,count:r.count});
      }
      batches.push({site,layout,groups});
    }finally{study.dispose();}
  }
  const root=join(process.env.GA400_PACKET!,tier);
  const triangles=batches.reduce((n,b)=>n+b.layout.index[2]/3,0);
  expect(triangles).toBe(tier==='low'?91142:106415);
  writeFileSync(root+'.bin',Buffer.concat(parts));
  writeFileSync(root+'.json',JSON.stringify({bytes:offset,triangles,batches}));
});
