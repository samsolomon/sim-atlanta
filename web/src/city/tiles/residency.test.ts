import { it, expect } from 'vitest';
import { Group, Mesh, PerspectiveCamera, BufferGeometry, BufferAttribute } from 'three';
import { Driver } from './driver';
import { Selection } from './selection';
import { StreamCity, heavyRowMB, type StreamHost } from '../stream/stream-city';

const ids = ['east-s1','east-s2','east-s3'];
function walk(ordinary: boolean, reverse: boolean, low = false, mb = heavyRowMB + 1, seen = true, options: Partial<StreamHost> = {}) {
  const boards = ids.map((id,i) => ({id,floor:'white' as const,
    bounds:{minX:1800,maxX:3500,minZ:-6500+i*800,maxZ:-5700+i*800}}));
  const next = reverse ? ids[0] : ids[2], previous = reverse ? ids[2] : ids[0];
  const mounted = new Map([previous,ids[1]].map(id => [id,{group:new Group()}]));
  const geo = new BufferGeometry();
  geo.setAttribute('position',new BufferAttribute(new Uint8Array(mb*1048576),1));
  mounted.get(ids[1])!.group.add(new Mesh(geo));
  const p = {x:2300,z:reverse ? -5860 : -4740}, gone:string[] = [];
  const fades: string[] = [];
  function finish() {
    for (const id of fades.splice(0)) {
      if (!d.permits(id)) { d.cancel(id); continue; }
      gone.push(id);
      mounted.delete(id);
      if (d instanceof Driver) d.leave(id);
    }
  }
  const h:StreamHost = {boards,mounted:()=>mounted,camera:new PerspectiveCamera(),fogFar:()=>100,inShadow:()=>false,
    needed:()=>false,wanted:()=>false,sceneGeometryMB:()=>0,target:()=>p,low,eastRows:ids,eastCap:2,
    canUnmount:()=>true,unmount:id=>{fades.push(id)},
    standsOn:(id,t=p)=>Math.abs(t.z-(-6100+ids.indexOf(id)*800))<=400,
    eastSeen:()=>seen ? {orbitM:700,shares:new Map([[next,.6]])} : null,...options};
  const crossing = {pending:()=>undefined,ready:()=>true,unavailable:()=>false,
    yieldNorth:()=>false,reclaim(){},resumeDetail(){},retry(){}};
  const d = ordinary ? new StreamCity(h) : new Driver(h,crossing,new Selection(low?'low':'high'));
  return {d,h,p,gone,next,previous,mounted,fades,finish};
}

for (const ordinary of [true,false]) for (const reverse of [false,true]) {
  it(`${ordinary?'ordinary':'strip'} High waits for heavy S2 on the way to ${reverse?'S1':'S3'}`,()=>{
    const {d,p,gone,next,previous,mounted,fades,finish} = walk(ordinary,reverse);
    const allowed = d.mayBuildEast(next,p,2010);
    d.tick(2300);
    expect(fades).toEqual(['east-s2']);
    expect(mounted.has('east-s2')).toBe(true);
    finish();
    expect(mounted.has('east-s2')).toBe(false);
    expect({allowed,gone}).toEqual({allowed:false,gone:['east-s2']});
    expect(mounted.has(previous)).toBe(true);
    expect(d.mayBuildEast(next,p,2310)).toBe(true);
    mounted.set(next,{group:new Group()});
    d.tick(2600);
    expect(d.mayBuildEast('east-s2',p,2700)).toBe(false);
    expect(gone).toEqual(['east-s2']);
  });
}

it('strip Low keeps the heavy seam partner and resumes ordinary eviction after publication',()=>{
  const {d,p,next,gone,previous,finish,mounted} = walk(false,false,true);
  expect(d.mayBuildEast(next,p,2010)).toBe(true);
  d.tick(2300);
  finish();
  expect(gone).toEqual([]);
  mounted.set(next,{group:new Group()});
  d.tick(2550);
  finish();
  expect(gone).toEqual([previous]);
});

it('never takes ground without its backing',()=>{
  const {d,p,h,next,gone,fades} = walk(false,true);
  h.canUnmount = () => false;
  d.mayBuildEast(next,p,2010);
  d.tick(2300);
  expect(fades).toEqual([]);
  expect(gone).toEqual([]);
});

it('High keeps a 20 MiB S2 when the other slot is free',()=>{
  const {d,p,mounted,previous,next,gone,finish} = walk(false,false,false,heavyRowMB);
  mounted.delete(previous);
  expect(d.mayBuildEast(next,p,2010)).toBe(true);
  d.tick(2300);
  finish();
  expect(gone).toEqual([]);
});

it('cancels a pending S2 dissolve when the visitor reverses onto S2',()=>{
  const {d,p,next,mounted,fades,finish,gone} = walk(false,false);
  expect(d.mayBuildEast(next,p,2010)).toBe(false);
  d.tick(2300);
  expect(fades).toEqual(['east-s2']);
  expect(d.permits('east-s2')).toBe(true);
  p.z = -5300;
  d.mayBuildEast(null,p,2350);
  finish();
  expect(gone).toEqual([]);
  expect(d.permits('east-s2')).toBe(false);
  expect(mounted.has('east-s2')).toBe(true);
});

for (const ordinary of [true,false]) it(`${ordinary?'ordinary':'strip'} High does not pre-admit S2 at the S1 seam`,()=>{
  const {d,p,mounted} = walk(ordinary,false,false,0,false);
  mounted.delete('east-s2');
  p.z = -5900; // 200 m from S2, within Low's reach, with a free slot.
  expect(d.mayBuildEast('east-s2',p,1000)).toBe(false);
  p.z = -5500;
  expect(d.mayBuildEast('east-s2',p,1500)).toBe(true);
});

it('reports the High admission overrides and releases the speculative north hold',()=>{
  let releases = 0;
  const {d,p,next} = walk(false,false,false,0,true,{
    eastCap:1,eastFree:true,releaseFullNorth:()=>{releases++;},
  });
  expect(d.eastRules).toEqual({cap:1,free:true});
  d.mayBuildEast(next,p,2010);
  expect(releases).toBe(1);
  d.mayBuildEast(next,p,2020,false);
  expect(releases).toBe(1);
});
