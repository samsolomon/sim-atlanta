/** Standalone, immutable packs for the opt-in comparison. Never part of the public bake. */
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {addHighways,bank,deckSlabs,drawnGround,drawnLamps,grid,indexed,indices,focusCost,lightRoad,poolLamps} from './compact.mjs';
import {decode} from './detail.mjs';

const [source,dest]=process.argv.slice(2);
// GA 400 and I-85, drawn by the road kit offline (pipeline/prototypes/ga400/mainline_pack.py).
const highways=Object.fromEntries(['mainline','i85','ga13'].map(name=>[name,JSON.parse(gunzipSync(readFileSync(new URL(`../../../pipeline/prototypes/ga400/${name}.json.gz`,import.meta.url))))]));
const read=name=>readFileSync(join(source,name));
const world=JSON.parse(read('world.json'));
const dir=join(dest,'strip');
mkdirSync(dir,{recursive:true});
function put(data){
  const hash=createHash('sha256').update(data).digest('hex'),path=join(dir,hash);
  if(data.length>25*1024**2)throw Error('Oversize asset');
  if(existsSync(path)){
    if(!readFileSync(path).equals(data))throw Error('Corrupt existing asset '+hash);
  }else writeFileSync(path,data);
  return {hash,bytes:data.length};
}
function file(arrays){
  let n=0;
  const layout={};
  for(const [key,a] of Object.entries(arrays)){
    n=Math.ceil(n/4)*4;
    layout[key]=[a.constructor.name,n,a.length];
    n+=a.byteLength;
  }
  const bytes=Buffer.alloc(n);
  for(const [key,a] of Object.entries(arrays))Buffer.from(a.buffer,a.byteOffset,a.byteLength).copy(bytes,layout[key][1]);
  return {...put(bytes),layout};
}
const linear=Uint8Array.from({length:256},(_,i)=>Math.round(255*(i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)));
const typed=(name,Type)=>new Type(Uint8Array.from(read(name)).buffer);
const detail=(source,x,z)=>indexed(decode({schema:1,mode:'compact',source}),x,z,source).arrays;
// A leaf crossed by open track carries its own far mesh, with extra nodes and lowered heights.
function farMesh(name,g,width){
  const own=existsSync(join(source,name+'.far')),base=own?name:width;
  const ids=typed(base+'.ids',Uint16Array),idx=typed(base+'.coarse',Uint16Array),y=ids.map(i=>g.p[3*i+1]);
  if(own)for(const [i,h] of typed(name+'.far',Int16Array).entries())y[i]=4*h;
  return {own,ids,idx,y};
}
function parent(cell,g,far){
  const [x,z]=cell.coverage;
  const {ids,idx,y}=far;
  const rgb=read(cell.name+'.rgb');
  const m=detail({buildings:cell.buildings.filter(([ring,y])=>ring[0][1]-y>=45),roofs:[],trees:[]},x,z);
  const count=ids.length+m.style.length;
  const p=new Uint16Array(3*count),n=new Int8Array(3*count),c=new Uint8Array(3*count);
  const style=new Int8Array(count).fill(-1),base=new Int16Array(count).fill(1);
  for(const [j,k] of ids.entries()){
    p.set([g.p[k*3]+12000,y[j]-8952,g.p[k*3+2]+12000],3*j);
    n.set(g.n.subarray(3*k,3*k+3),3*j);
    for(let i=0;i<3;i++)c[3*j+i]=linear[rgb[3*k+i]];
  }
  p.set(m.p,3*ids.length);n.set(m.n,3*ids.length);c.set(m.c,3*ids.length);
  style.set(m.style,ids.length);base.set(m.base,ids.length);
  const combined=new Uint16Array(idx.length+m.idx.length);
  if(count>=65535)throw Error('Parent overflow');
  combined.set(idx);combined.set(m.idx.map(i=>i+ids.length),idx.length);
  return file({p,n,c,style,base,idx:combined});
}
if(world.schema!==2)throw Error('Rebake strip without baked crowns');
// Every lamp that pools light: each square's baked ones and the runtime street lamps (strip_pools.py).
const prototype=name=>JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/ga400/'+name,import.meta.url)));
const decks=deckSlabs(prototype('decks-drawn.json').decks);
// The drawn ground under a lamp, City metres, from its square's own 5 m heights (decimetres NAVD88).
const grounds=world.keys.map(k=>{
  const name=k.replaceAll('/','-'),[x,z,right,bottom]=JSON.parse(readFileSync(join(source,name+'.json'))).coverage;
  const bytes=readFileSync(join(source,name+'.raw')),cols=1+(right-x)/5;
  return {x,z,right,bottom,cols,h:new Int16Array(bytes.buffer,bytes.byteOffset,cols*161)};
});
const ground=(u,v)=>{
  const g=grounds.find(g=>u>=g.x&&u<=g.right&&v>=g.z&&v<=g.bottom);
  return g&&drawnGround(g.h,g.cols,g.x,g.z,u,v);
};
const lampSeats=poolLamps(JSON.parse(readFileSync(new URL('../../src/city/tiles/street-spots.json',import.meta.url))).lamps,
  world.keys.flatMap(k=>JSON.parse(readFileSync(join(source,k.replaceAll('/','-')+'.json'))).lamps??[]),ground);
// High's highways carry their lamps' light (compact.mjs lightRoad). Low has none: no room in its download yet.
function litHighways(key,x,z,size){
  return Object.fromEntries(Object.entries(highways).map(([name,roads])=>{
    const road=roads[key],lit=lightRoad(road,lampSeats,{x,z,size,decks,error:.1});
    if(road)console.log('road light',key,name,'+'+(lit.idx.length-road.idx.length)/3,'triangles');
    return [name,{[key]:lit}];
  }));
}
const rows=[],shared={},circles=[];
for(const key of world.keys){
  const name=key.replaceAll('/','-');
  const cell=JSON.parse(read(name+'.json')), {coverage,bounds,y,buildings,roofs,trees,low}=cell;
  const [x,z,right]=coverage,width=right-x,cols=1+width/5,count=cols*161;
  const raw=typed(name+'.raw',Int16Array);
  const g=grid(raw.subarray(0,count),raw.subarray(count),x,z,cols);
  shared[width]??=file({idx:indices(cols)});
  const {bank:raised=[],bed=[],lawn}=highways.mainline[key]??{},own=raised.length+bed.length?file(bank(raised,x,z,bed,lawn)):null;
  const terrain=file(g),far=farMesh(name,g,width),fallback=parent(cell,g,far),ids=far.ids;
  const coarse=file(Object.fromEntries(Object.entries(g).map(([key,a])=>{
    const n=key==='uv'?2:3;
    const values=a.constructor.from(Array.from(ids).flatMap(i=>Array.from(a.subarray(n*i,n*i+n))));
    if(key==='p')for(const [i,h] of far.y.entries())values[3*i+1]=h;
    return [key,values];
  })));
  const farKey='far'+(far.own?'/'+key:width);
  shared[farKey]??=file({idx:far.idx});
  const tall=buildings.filter(([ring,y])=>ring[0][1]-y>=12);
  const skyline=tall.length?file(detail({buildings:tall,roofs:[],trees:[]},x,z)):null;
  // Six bytes per dominant tree. Decimetres preserve the mapped half-metre
  // centres and radii. Species follows cellRandom at the original position.
  if(!Number.isInteger(low)||low<0||low>trees.length||low>2048)throw Error('Invalid crown count');
  const records=Buffer.alloc(6*low);
  for(let i=0;i<low;i++){
    const [u,,v,,radius]=trees[i],a=(u+1000)*10,b=(v+11300)*10,r=radius*10;
    if(![a,b,r].every(Number.isInteger)||r<1||r>100||u<x||u>=right||v<z||v>=z+800)
      throw Error('Invalid mapped crown');
    records.writeUInt16LE(a,i*6);
    records.writeUInt16LE(b,i*6+2);
    records[i*6+4]=r;
    records[i*6+5]=i%4;
  }
  circles.push(records);
  const row={key,crowns:low,coarse,skyline,coverage,bounds,y,terrain,fallback,...far.own?{far:farKey}:{},...own?{bank:own}:{},paint:{},errorM:5};
  for(const size of [192,512,800,1152])row.paint[size]=put(read(name+'-'+size+'.png'));
  // Every mesh draws every baked lamp: the ground sheets they share have a pool under each.
  const lit=(source,name)=>{
    const lamps=cell.lamps??[],built=detail({...source,lamps},x,z),dark=lamps.length-drawnLamps(built);
    if(dark)throw Error(name+': '+dark+' lamp pools with no drawn lamp');
    return built;
  };
  const roads=litHighways(key,x,z,[width,800]);
  for(const tier of ['low','high']){
    const units=cell.units?.slice(0,tier==='low'?4:16)??[];
    const mesh=file(addHighways(lit({buildings:[...buildings,...units],roofs,trees:tier==='low'?trees.slice(0,low):trees},key+' '+tier),key,tier,tier==='high'?roads:highways));
    const decoded=mesh.bytes+terrain.bytes+(own?.bytes??0),triangles=mesh.layout.idx[2]/3+width*64+(own?own.layout.p[2]/9:0);
    row[tier]={mesh,decoded,triangles,draws:own?3:2,...focusCost(tier,decoded)};
    console.log(key,tier,triangles,decoded,row[tier].peak);
  }
  // High's third and fourth squares wear Low's detail. Where a highway runs they need High's road instead: it carries
  // the lamps' light, so all four near squares draw one road to their shared edges. I-85 also needs an image without
  // its old paint.
  if(highways.i85[key]||highways.mainline[key]?.idx?.length)row.outer={paint:highways.i85[key]?put(read(name+'-i85-512.png')):row.paint[512],
    mesh:file(addHighways(lit({buildings:[...buildings,...cell.units?.slice(0,4)??[]],roofs,trees:trees.slice(0,low)},key+' outer'),key,'high',roads))};
  rows.push(row);
}
// Board views need the painted surface and skyline of every cell. Ship
// their existing bytes together so a move has one verified response.
const parts=[],offsets={};
let length=0;
for(const row of rows)for(const spec of [row.coarse,row.skyline,row.paint[192]]){
  if(!spec||Object.hasOwn(offsets,spec.hash))continue;
  offsets[spec.hash]=length;
  parts.push(readFileSync(join(dir,spec.hash)));
  length+=spec.bytes;
}
const overview={...put(Buffer.concat([...parts,...circles])),offsets,crownOffset:length};
const index={schema:2,overview,reservations:put(read('reserves.json')),prior:world.prior,mask:world.mask,rows,shared};
if (world.nsFreight === 'lenox-v1') index.nsFreight = world.nsFreight;
const release=put(Buffer.from(JSON.stringify(index)));
writeFileSync(join(dest,'strip.json'),JSON.stringify(release));
console.log('fallback',rows.reduce((n,r)=>n+2*r.fallback.bytes,0),rows.reduce((n,r)=>n+r.fallback.layout.idx[2]/3,0),release);
