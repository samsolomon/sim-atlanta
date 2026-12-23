/** Standalone visual experiment. Run after the pinned world and standard placeholder bake. */
import {cover} from './coverage.node';
import {it} from 'vitest';
import {upperMesh} from './upper';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname,basename} from 'node:path';
import {farRow} from '../../src/city/east-far';
import {decodeEastFar} from '../../src/city/east-far-data';
import {expand} from './geometry.mjs';
import {footprint,decode} from './detail.mjs';

it('builds coloured packets for the existing mask',()=>{
  const file=process.env.TILE_INDEX!, out=join(process.env.I285_TILES!,'tiles');
  mkdirSync(out,{recursive:true});
  const sha=(data:Buffer)=>createHash('sha256').update(data).digest('hex');
  const bytes=readFileSync(file);
  if(sha(bytes)!==basename(file))throw Error('Wrong release');
  const index=JSON.parse(bytes.toString());
  function put(value:unknown){
    const body=gzipSync(JSON.stringify(value),{level:6}),hash=sha(body);
    if(body.length>25*1024**2)throw Error('Oversize '+hash);
    writeFileSync(join(out,hash),body);
    return {hash,bytes:body.length,raw:gunzipSync(body).length};
  }
  const leaves=new Map<string,any>(),rows:Record<string,any>={},parents:Record<string,any>={};
  for(const [key,node] of Object.entries<any>(index.nodes)){
    if(!key.startsWith('0/'))continue;
    const data=readFileSync(join(dirname(file),node.sha256));
    if(sha(data)!==node.sha256)throw Error(key);
    const raw=gunzipSync(data),[x,z,r,b]=node.coverage;
    const cols=(r-x)/5+1, count=cols*((b-z)/5+1);
    const objects=JSON.parse(raw.subarray(count*8+(r-x+1)*(b-z+1)*3).toString()).objects;
    const relief=[];
    for(let j=z;j<=b;j+=20)for(let i=x;i<=r;i+=20){
      const h=raw.readInt16LE(2*((j-z)/5*cols+(i-x)/5));
      const offset=count*8+3*((j-z)*(r-x+1)+i-x);
      relief.push([i,h-3238,j,...raw.subarray(offset,offset+3)]);
    }
    const skyline=objects.filter(([type]:any)=>type==='building').flatMap(([,parts]:any)=>
      parts.filter((p:any)=>(p.h??3*p.floors)>=15).map((p:any)=>{
        const [px,pz]=p.rings[0][0];
        const row=Math.round((Math.max(z,Math.min(b,pz))-z)/5);
        const col=Math.round((Math.max(x,Math.min(r,px))-x)/5);
        const base=(raw.readInt16LE(2*(row*cols+col))-3238)/10;
        return [p.rings[0],p.h??3*p.floors,base];
      }));
    leaves.set(key,{relief,skyline,detail:{}});
  }
  for(let n=1;n<=11;n++){
    const row='east-s'+n;
    const buf=gunzipSync(readFileSync('public/data/scene/placeholder/far/'+row+'.bin.gz'));
    const {area:d,colors}=decodeEastFar(Uint8Array.from(buf).buffer);
    const context=readFileSync('public/data/scene/square-board/'+row+'/context.json');
    const city=JSON.parse(context.toString());
    const {ox,oz,bounds:b,ground:g}=d.area;
    const parent=farRow(d,colors,b);
    const geometry=[parent.land,parent.masses];
    parents[row]={
      transient:context.length*4+buf.length*2,
      decoded:geometry.reduce((s,g)=>s+g.index!.array.byteLength+
        Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0),0),
      triangles:geometry.reduce((s,g)=>s+g.index!.count/3,0),
    };
    function packet(x:number,z:number) {
      const key='0/'+Math.floor((x+30600)/800)+'/'+Math.floor((z+32100)/800);
      return leaves.get(key).detail[row]??={roofs:[],trees:[],buildings:[]};
    }
    let at=0,tri=0;
    for(let i=0;i<d.ringN.length;i++){
      const count=d.ringN[i], y=d.y[2*i+1]/10, h=y-d.y[2*i]/10;
      const ring=Array.from({length:count},(_,j)=>[ox+d.xz[2*(at+j)]/10,y,oz+d.xz[2*(at+j)+1]/10]);
      const ids=d.roof.subarray(tri,tri+3*(count-2));
      at+=count;tri+=ids.length;
      const corners=footprint(ring,ids);
      const center=(axis:number)=>ring.reduce((v,p)=>v+p[axis]/count,0);
      const input=packet(center(0),center(2));
      input.buildings.push([ring,d.y[2*i]/10,Array.from(colors.slice(i*6,i*6+6)),Array.from(ids)]);
      if(corners.length!==4 || count!==4 || i>=d.ringN.length-(d.area.landmarks??0) || h<3 || h>10)continue;
      const sides=ring.map(([x,,z],k)=>Math.hypot(x-ring[(k+1)%4][0],z-ring[(k+1)%4][2]));
      if(Math.min(...sides)<5||Math.max(...sides)>28)continue;
      input.roofs.push([ring,Array.from(colors.slice(i*6+3,i*6+6)),Math.min(2.6,Math.min(...sides)*.22)]);
    }
    for(const [x,z,h,r] of city.trees.slice(0,city.treeLowCount)){
      if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)continue;
      const i=Math.min(g.cols-2,Math.floor((x-b.minX)/g.step)),j=Math.min(g.rows-2,Math.floor((z-b.minZ)/g.step));
      const u=(x-b.minX-i*g.step)/Math.min(g.step,b.maxX-b.minX-i*g.step),v=(z-b.minZ-j*g.step)/Math.min(g.step,b.maxZ-b.minZ-j*g.step);
      const H=(k:number)=>d.ground[i+j*g.cols+k]/10;
      const y=H(0)*(1-Math.max(u,v))+H(g.cols+1)*Math.min(u,v)+H(u>v?1:g.cols)*Math.abs(u-v);
      packet(x,z).trees.push([x,y,z,h,r,Math.abs(Math.floor(x*17+z*3))%5]);
    }
    rows[row]=[];
    for(const [key,leaf] of leaves){
      const source=leaf.detail[row];
      if(!source)continue;
      const compact={schema:1,mode:'compact',source},hot={schema:1,mode:'hot',mesh:expand(source)};
      const assets={compact:put(compact),hot:put(hot)};
      function read(spec:{hash:string;bytes:number}){
        const bytes=readFileSync(join(out,spec.hash));
        if(sha(bytes)!==spec.hash || bytes.length!==spec.bytes)throw Error(key);
        return decode(JSON.parse(gunzipSync(bytes).toString()));
      }
      const a=read(assets.compact),b=read(assets.hot);
      for(const k of Object.keys(a))if(!Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)))throw Error(key);
      const decoded=Object.values(a).reduce((n,v)=>n+v.byteLength,0);
      rows[row].push({key,...assets,decoded,triangles:a.idx.length/3});
    }
  }
  const coverage=cover(leaves);
  const upper:Record<string,any>={};
  for(let level=1;level<=6;level++){
    for(const [key,node] of Object.entries<any>(index.nodes)){
      if(!key.startsWith(level+'/'))continue;
      const children=node.children.map((id:string)=>leaves.get(id));
      const step=level>=4?100:20;
      const relief=children.flatMap((c:any)=>c.relief).filter(([x,,z]:any)=>x%step===0&&z%step===0);
      const skyline=children.flatMap((c:any)=>c.skyline).filter(([,h]:any)=>h>=level*10);
      leaves.set(key,{relief,skyline});
      upper[key]=put(upperMesh(relief,skyline,node.coverage,step));
    }
  }
  const tree=Object.fromEntries(Object.entries<any>(index.nodes).map(([key,node])=>{
    const {relief,skyline}=leaves.get(key);
    const level=Number(key.split('/')[0]);
    const heights=relief.map((p:number[])=>p[1]/10);
    const tallest=skyline.reduce((h:number,p:number[])=>Math.max(h,p[1]),0);
    return [key,{bounds:node.bounds,coverage:node.coverage,children:node.children,
      floor:Math.min(...heights),top:Math.max(...heights)+tallest,
      error:level?2**level:0,landmark:level?Math.min(tallest,level*10):0}];
  }));
  writeFileSync(join(process.env.I285_TILES!,'look.json'),JSON.stringify({release:basename(file),rows,upper,tree,parents,coverage}));
});
