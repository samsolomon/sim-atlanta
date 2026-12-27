import { it, expect } from 'vitest';
import { Group, Mesh, PerspectiveCamera, BufferGeometry, BufferAttribute } from 'three';
import { Driver } from './driver';
import { Selection } from './selection';
import { StreamCity, heavyRowMB, type StreamHost } from '../stream/stream-city';

const ids = ['east-s1','east-s2','east-s3'];
function walk(ordinary: boolean, reverse: boolean, low = false, mb = heavyRowMB + 1) {
  const boards = ids.map((id,i) => ({id,floor:'white' as const,
    bounds:{minX:1800,maxX:3500,minZ:-6500+i*800,maxZ:-5700+i*800}}));
  const next = reverse ? ids[0] : ids[2], previous = reverse ? ids[2] : ids[0];
  const mounted = new Map([previous,ids[1]].map(id => [id,{group:new Group()}]));
  const geo = new BufferGeometry();
  geo.setAttribute('position',new BufferAttribute(new Uint8Array(mb*1048576),1));
  mounted.get(ids[1])!.group.add(new Mesh(geo));
  const p = {x:2300,z:reverse ? -5860 : -4740}, gone:string[] = [];
  const h:StreamHost = {boards,mounted:()=>mounted,camera:new PerspectiveCamera(),fogFar:()=>100,inShadow:()=>false,
    needed:()=>false,wanted:()=>false,sceneGeometryMB:()=>0,target:()=>p,low,eastRows:ids,eastCap:2,
    canUnmount:()=>true,unmount:id=>{gone.push(id);mounted.delete(id)},
    standsOn:(id,t=p)=>Math.abs(t.z-(-6100+ids.indexOf(id)*800))<=400,
    eastSeen:()=>({orbitM:700,shares:new Map([[next,.6]])})};
  const crossing = {pending:()=>undefined,ready:()=>true,unavailable:()=>false,
    yieldNorth:()=>false,reclaim(){},resumeDetail(){},retry(){}};
  const d = ordinary ? new StreamCity(h) : new Driver(h,crossing,new Selection(low?'low':'high'));
  return {d,h,p,gone,next,previous,mounted};
}

for (const ordinary of [true,false]) for (const reverse of [false,true]) {
  it(`${ordinary?'ordinary':'strip'} High waits for heavy S2 on the way to ${reverse?'S1':'S3'}`,()=>{
    const {d,p,gone,next,previous,mounted} = walk(ordinary,reverse);
    const allowed = d.mayBuildEast(next,p,2010);
    d.tick(2300);
    expect({allowed,gone}).toEqual({allowed:false,gone:['east-s2']});
    expect(mounted.has(previous)).toBe(true);
    expect(d.mayBuildEast(next,p,2310)).toBe(true);
    mounted.set(next,{group:new Group()});
    d.tick(2600);
    expect(d.mayBuildEast('east-s2',p,2700)).toBe(false);
    expect(gone).toEqual(['east-s2']);
  });
}

it('strip Low admits the seam pair and keeps its heavy partner',()=>{
  const {d,p,next,gone,previous} = walk(false,false,true);
  expect(d.mayBuildEast(next,p,2010)).toBe(true);
  d.tick(2300);
  expect(gone).toEqual([previous]);
});

it('never takes ground without its backing',()=>{
  const {d,p,h,next,gone} = walk(false,true);
  h.canUnmount = () => false;
  d.mayBuildEast(next,p,2010);
  d.tick(2300);
  expect(gone).toEqual([]);
});

it('High keeps a 20 MiB S2 when the other slot is free',()=>{
  const {d,p,mounted,previous,next,gone} = walk(false,false,false,heavyRowMB);
  mounted.delete(previous);
  expect(d.mayBuildEast(next,p,2010)).toBe(true);
  d.tick(2300);
  expect(gone).toEqual([]);
});

it('cancels a pending S2 dissolve when the visitor reverses onto S2',()=>{
  const {d,p,next,mounted} = walk(false,false);
  expect(d.mayBuildEast(next,p,2010)).toBe(false);
  p.z = -5300;
  d.mayBuildEast(null,p,2050);
  d.tick(2300);
  expect(d.permits('east-s2')).toBe(false);
  expect(mounted.has('east-s2')).toBe(true);
});
