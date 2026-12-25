import {it,expect,vi} from 'vitest';
import {BufferAttribute,Mesh} from 'three';
import {buildArea} from '../../src/city/placeholder';
import {Admission} from './admission.mjs';
import {retirement,upperIndex,decodeUpper} from './reclaim.mjs';

function fixture(){
  const built=buildArea({
    area:{id:'west',ox:0,oz:0,bounds:{minX:0,minZ:0,maxX:40,maxZ:40},bottomY:0,
      ground:{step:40,cols:2,rows:2},buildings:2,ringVerts:8,roofTris:4,landmarks:1},
    ground:[0,1,2,3],ringN:[4,4],y:[0,30,0,80],
    xz:[0,0,0,10,10,10,10,0,20,20,20,30,30,30,30,20],
    roof:[0,1,2,0,2,3,0,1,2,0,2,3]
  });
  const g=built.geometry;
  g.setAttribute('color',new BufferAttribute(Uint8Array.from(g.attributes.position.array,(_,i)=>i),3,true));
  const entry={built,mesh:new Mesh(g),state:'hidden'};
  const mounted=new Map([['west',{}]]);
  const host={boards:[{id:'west',pinned:true}],mounted:()=>mounted};
  const ledger=new Admission('low');
  const ticket=ledger.reserve({id:'shared',cost:{bytes:50000,draws:1,triangles:100},pinned:true});
  ledger.retain(ticket);
  const covers=retirement(ledger);
  return {entry,host,mounted,g,ledger,update:low=>covers.update(host,new Map([['west',entry]]),low)};
}

it('keeps every generic triangle attribute on Low, releases the old arrays and pays once',()=>{
  const {entry,g,ledger,update}=fixture();
  const {groundEnd,genericEnd}=entry.built;
  const stream=(start,end)=>Array.from(g.index.array.slice(start,end),i=>
    Object.values(g.attributes).map(a=>[a.normalized,...a.array.slice(i*a.itemSize,(i+1)*a.itemSize)]));
  const old=stream(groundEnd,genericEnd),originalCount=g.index.count;
  const buffers=()=>[g.index,...Object.values(g.attributes)].map(a=>a.array.buffer);
  const size=()=>buffers().reduce((n,a)=>n+a.byteLength,0);
  const before=size(),previous=buffers(),disposed=vi.fn();
  g.addEventListener('dispose',disposed);
  entry.state='far';
  update(true); update(true);
  expect(disposed).toHaveBeenCalledTimes(1);
  expect(buffers().every(b=>!previous.includes(b))).toBe(true);
  expect(size()).toBeLessThan(before);
  expect(g.drawRange).toEqual({start:0,count:genericEnd-groundEnd});
  expect(stream(0,g.index.count)).toEqual(old);
  expect(ledger.total()).toEqual({bytes:50000-2*(before-size()),draws:1,triangles:100-(originalCount-g.index.count)/3});
});

it('waits for a mounted, pinned, hidden High cover and never credits a batch or a fade',()=>{
  const {entry,g,ledger,host,mounted,update}=fixture();
  mounted.clear(); update(false);
  mounted.set('west',{}); host.boards[0].pinned=false; update(false);
  host.boards[0].pinned=true; entry.state='full'; update(false);
  entry.state='far'; update(false);
  entry.state='hidden'; entry.batch={}; update(false);
  delete entry.batch; entry.mesh.userData.fading=true; update(false);
  expect(ledger.total().bytes).toBe(50000);
  entry.mesh.userData.fading=false; update(false);
  expect(g.index.count).toBe(0);
  expect(Object.values(g.attributes).every(a=>!a.array.byteLength)).toBe(true);
  expect(ledger.total().bytes).toBeLessThan(50000);
});

it('only narrows indices that fit below the restart sentinel',()=>{
  expect(upperIndex([0,65534])).toEqual(new Uint16Array([0,65534]));
  expect(upperIndex([0,65535,65536])).toEqual(new Uint32Array([0,65535,65536]));
});

it('shares only identical pinned terrain and preserves skyline normals and colours',()=>{
  const input={relief:[1,2,3],colors:[4,5,6],indices:[0,0,0],
    skyline:{p:Array(12).fill(1),n:[1,0,0, 0,1,0, 1,0,0, 1,0,0],
      c:[1,2,3, 1,2,3, 1,2,4, 1,2,3],idx:[0,1,2,3,2,1]}};
  const first=decodeUpper(structuredClone(input),[]);
  const again=decodeUpper(structuredClone(input),[first.decoded]);
  expect([...first.decoded.skyline.idx]).toEqual([0,1,2,0,2,1]);
  expect(again.decoded.relief).toBe(first.decoded.relief);
  expect(first.bytes-again.bytes).toBe(21);
  input.colors[2]++;
  expect(decodeUpper(input,[first.decoded]).bytes).toBe(first.bytes);
});
