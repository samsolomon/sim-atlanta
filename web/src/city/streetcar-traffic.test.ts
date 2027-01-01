import type { InstancedMesh } from 'three';
import { expect,it } from 'vitest';
import { Line } from '../vignette/geom';
import { sceneToLonLat } from '../core/places';
import type { RoutesFile,TrainState } from '../model/types';
import type { TrafficCourse } from './road-traffic';
import { ArterialTraffic } from './arterial-traffic';
import { cityRoadHeight } from './road-height';
import { streetcarTraffic } from './streetcar-traffic';

const origin={lon:-84.3916,lat:33.7539};
const route=(length:number)=>({paths:[{id:'tram',routeId:'marta:route:STREETCAR',coords:[...sceneToLonLat(origin,0,0),...sceneToLonLat(origin,length,0)],cum:[0,length]}]} as unknown as RoutesFile);
const rf=route(300);
const state=(s=60)=>({id:'t',routeId:'marta:route:STREETCAR',pathId:'tram',s:{value:s,tier:'scheduled'}} as TrainState);
const course=(pts:[number,number][]):TrafficCourse=>({line:new Line(pts),roads:pts.slice(1).map(()=>({pts,cls:'secondary',name:'Test street',bridge:false,tunnel:false})),dailyFlow:10000,speedMps:10,truckShare:0});

it('projects scheduled rear and front positions onto the same lane',()=>{
  const bind=streetcarTraffic(rf,origin,()=>[state()],()=>0,()=>0);
  const blocks=bind(course([[0,0],[300,0]]))!(0);
  expect(blocks).toHaveLength(1);
  expect(blocks[0].rear).toBeCloseTo(47.945,2);
  expect(blocks[0].front).toBeCloseTo(72.055,2);
});
it('queues on the travelled lane and reports distances in signal chainage',()=>{
  const bind=streetcarTraffic(rf,origin,()=>[state()],()=>0,(_,z)=>Math.abs(z)<.01 ? 0 : null);
  const c=course([[0,3],[150,3]]);
  c.travelPts=[[0,0],[300,0]];
  const blocks=bind(c)!(0);
  expect(blocks[0].rear).toBeCloseTo(47.945/2,2);
  expect(blocks[0].front).toBeCloseTo(72.055/2,2);
  expect(bind({...course([[0,0],[300,0]]),travelPts:[[0,3],[300,3]]})).toBeUndefined();
});

it('excludes adjacent lanes, opposing traffic, crossings and an overhead road',()=>{
  const bind=streetcarTraffic(rf,origin,()=>[state()],()=>0,()=>0);
  for(const pts of [[[0,3.3],[300,3.3]],[[300,0],[0,0]],[[60,-100],[60,100]]] as [number,number][][])
    expect(bind(course(pts))).toBeUndefined();
  expect(streetcarTraffic(rf,origin,()=>[state()],()=>0,()=>8)(course([[0,0],[300,0]]))).toBeUndefined();
});
it('does not invent a historical blocker for absent or live-only states',()=>{
  const c=course([[0,0],[300,0]]);
  expect(streetcarTraffic(rf,origin,()=>[],()=>0,()=>0)(c)!(0)).toEqual([]);
  expect(streetcarTraffic(rf,origin,()=>[{...state(),s:{value:60,tier:'live'}} as TrainState],()=>0,()=>0)(c)!(0)).toEqual([]);
});
it('shares historical samples across courses and evicts beyond its bounded cache',()=>{
  let calls=0;
  const bind=streetcarTraffic(rf,origin,()=>{calls++;return [state()];},()=>0,()=>0);
  const a=bind(course([[0,0],[300,0]]))!,b=bind(course([[0,1],[300,1]]))!;
  a(0);b(0);expect(calls).toBe(1);
  for(let t=1;t<=2400;t++)a(t);
  expect(calls).toBe(2401);b(0);expect(calls).toBe(2402);
});
it('retains a complete long-course replay rather than thrashing a shorter FIFO',()=>{
  let calls=0;
  const bind=streetcarTraffic(rf,origin,()=>{calls++;return [state()];},()=>0,()=>0);
  const sample=bind(course([[0,0],[20000,0]]))!;
  for(let i=0;i<3000;i++)sample(i/2);
  const first=calls;
  for(let i=0;i<3000;i++)sample(i/2);
  expect(calls).toBe(first);
  expect(bind(course([[0,0],[40000,0]]))).toBeUndefined();
});

it('uses the final carrying segment when a tram projects exactly onto the course endpoint',()=>{
  const c=course([[0,0],[60,0]]);
  const height=cityRoadHeight({roads:c.roads} as Parameters<typeof cityRoadHeight>[0],()=>0);
  const bind=streetcarTraffic(rf,origin,()=>[state(49)],()=>0,height);
  expect(bind(c)!(0)[0].front).toBe(60);
  expect(bind({...c,roads:[]})).toBeUndefined();
});

it('updates arterial queues throughout a full day including 21:00 and backward clock seeks',()=>{
  const c=course([[0,-2.75],[60,-2.75]]),road=c.roads[0];
  const city={bounds:{minX:-10,maxX:70,minZ:-10,maxZ:10},roads:[road],rail:[],buildings:[]};
  const height=cityRoadHeight(city,()=>0);
  const make=()=>new ArterialTraffic({city,quality:'low',roadHeight:height,
    hourly:{weekday:Array(24).fill(1/24),weekend:Array(24).fill(1/24)},
    arterials:[{id:'endpoint',runs:[{road,from:'a',to:'b',allow:'forward',
      lanes:{forward:1},aadt:{forward:80000,reverse:0},truckShare:0,speedMph:24}]}],
    movingBlocks:streetcarTraffic(rf,origin,()=>[state(49)],()=>0,height)});
  const fleet=make(),fresh=make(),start=Date.parse('2026-11-20T00:00:00-05:00');
  try {
    for(let minute=0;minute<24*60;minute+=5){
      fleet.update(start+minute*60000,0);
      expect(fleet.visibleCars).toBeGreaterThan(0);
    }
    const target=start+21*3600000+125;
    const snapshot=()=>fleet.group.children.map(o=>Array.from((o as InstancedMesh).instanceMatrix.array.slice(0,(o as InstancedMesh).count*16)));
    fleet.update(target,0);const first=snapshot();
    fleet.update(start+23*3600000,0);fleet.update(start,0);fleet.update(target,0);
    expect(snapshot()).toEqual(first);
    fresh.update(target,0);
    expect(snapshot()).toEqual(fresh.group.children.map(o=>Array.from((o as InstancedMesh).instanceMatrix.array.slice(0,(o as InstancedMesh).count*16))));
  } finally {fleet.dispose();fresh.dispose();}
});

it('lights the stopped lead car behind a scheduled streetcar and clears its lamps as it moves',()=>{
  // The eastbound secondary lane carries the rail at z=0.
  const road=course([[0,-2.75],[300,-2.75]]).roads[0];
  const city={bounds:{minX:-10,maxX:310,minZ:-10,maxZ:10},roads:[road],rail:[],buildings:[]};
  const height=cityRoadHeight(city,()=>0);
  const departure=Date.parse('2026-11-20T21:00:00-05:00');
  const fleet=new ArterialTraffic({city,quality:'low',roadHeight:height,
    hourly:{weekday:Array(24).fill(1/24),weekend:Array(24).fill(1/24)},
    arterials:[{id:'tram',runs:[{road,from:'a',to:'b',allow:'forward',
      lanes:{forward:1},aadt:{forward:80000,reverse:0},truckShare:0,speedMph:24}]}],
    movingBlocks:streetcarTraffic(rf,origin,ms=>[state(60+Math.max(0,ms-departure)*.004)],()=>0,height)});
  function leadCar(ms:number) {
    fleet.update(ms,0);
    const cars=fleet.group.children.flatMap(object=>{
      const mesh=object as InstancedMesh;
      return Array.from({length:mesh.count},(_,i)=>({
        x:mesh.instanceMatrix.array[16*i+12], brake:mesh.geometry.getAttribute('braking').getX(i)
      }));
    });
    return cars.sort((a,b)=>b.x-a.x)[0];
  }
  try {
    const held=leadCar(departure-1000);
    expect(held.x).toBeCloseTo(43.598,2); // half a compact SUV (4.694 m) behind the stop
    expect(leadCar(departure-250)).toEqual(held);
    expect(held.brake).toBe(1);
    const moving=leadCar(departure+250);
    expect(moving.x).toBeCloseTo(held.x+1,2);
    expect(moving.brake).toBe(0);
    expect(leadCar(departure-250)).toEqual(held);
  } finally {fleet.dispose();}
});

it('shares rail heights through a yield but reads them again for the next arterial build', async () => {
  let reads=0, ground=0;
  const bind=streetcarTraffic(rf,origin,()=>[state()],()=>{reads++;return ground;},()=>0);
  const a=course([[0,0],[300,0]]), b=course([[0,1],[300,1]]);
  const work=bind.steps([a,b]);
  expect(work.next().value).toBe('streetcar conflicts');
  const once=reads;
  expect(once).toBeGreaterThan(0);
  await new Promise(resolve=>setTimeout(resolve,0));
  ground=8;
  expect(work.next().value).toBe('streetcar conflicts');
  const result=work.next();
  if(!result.done)throw Error('Expected both courses');
  expect([...result.value.keys()]).toEqual([a,b]);
  expect(reads).toBe(once);
  const next=bind.steps([a]);
  next.next();
  const changed=next.next();
  if(!changed.done)throw Error('Expected one course');
  expect(changed.value.size).toBe(0);
  expect(reads).toBe(once*2);
});

it('returns control after each 80 rail samples before checking streetcar conflicts',()=>{
  let reads=0;
  const bind=streetcarTraffic(route(950),origin,()=>[],()=>{reads++;return 0;},()=>0);
  const work=bind.steps([course([[0,0],[300,0]])]);
  expect(work.next().value).toBe('streetcar heights');
  expect(reads).toBe(80);
  expect(work.next().value).toBe('streetcar heights');
  expect(reads).toBe(160);
  expect(work.next().value).toBe('streetcar conflicts');
  expect(reads).toBeGreaterThan(160);
  expect(work.next().done).toBe(true);
});
