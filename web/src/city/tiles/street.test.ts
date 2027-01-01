import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Group, Plane, Vector3, type InstancedMesh } from 'three';
import { expect, it, vi } from 'vitest';
import { fadeByTrip, vehicleMaterial } from '../../vignette/vehicles';
import { Line } from '../../vignette/geom';
import type { TerrainCity } from '../../terrain/transport-data';
import { ConnectorTraffic } from '../connector-traffic';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import { RoadTraffic, type slotsFor } from '../road-traffic';
import { Bridge } from './bridge';
import type { StripRuntime } from './runtime';
import { cost, Selection } from './selection';
import { reserveStreet, streetBounds, streetCost, streetCourse, streetFade, streetPlan, useDistantBody, type StreetPlan } from './street';

const hourly = { weekday: Array(24).fill(.08), weekend: Array(24).fill(.08) };
const clock = Date.parse('2026-11-20T19:00:00Z');
const line = new Line([[0,-8000],[1000,-8000]]);
const road = { cls:'primary', name:'Test', pts:line.pts, bridge:false, tunnel:false, sub:null };
const course = streetCourse({line,roads:[road],speedMps:10,truckShare:.08},36000,.5);
const street: StreetPlan = { courses:[course], seed:61924, ratio:.25, revision:()=>0,
  target:()=>({x:500,z:-8000}), height:()=>4 };
const read = (path:string): TerrainCity => JSON.parse(readFileSync(
  new URL('../../../public/data/scene/'+path,import.meta.url),'utf8'));
const staged = existsSync(new URL('../../../public/data/scene/square-board/r16/context.json',import.meta.url));
const boards = () => ['midtown-south','midtown-central','midtown-upper','brookwood-south','brookwood-station','r16']
  .map(row=>({row,city:read('square-board/'+row+'/context.json'),roadHeight:()=>0}));


function slots(layer: RoadTraffic) {
  return (layer as unknown as {slots: ReturnType<typeof slotsFor>}).slots;
}
function digest(layer: RoadTraffic) {
  return createHash('sha256').update(JSON.stringify(slots(layer).filter(s=>s.lane!==course)
    .map(s=>[s.lane.line.pts,s.lane.roads.map(r=>r.name),s.phase,s.kind,s.look,s.color,s.variant]))).digest('hex');
}

for (const quality of ['low','high'] as const) {
  for (const fleet of ['midtown','connector'] as const) {
    it.skipIf(!staged && process.env.PIPELINE_TESTS !== 'strict')('preserves every '+quality+' '+fleet+' slot when adding a separate deal',()=>{
      const neighbors=boards(), city=read('downtown/vignette.json');
      const make = (street?: StreetPlan) => fleet==='midtown'
        ? new MidtownArterialTraffic({quality,hourly,street},neighbors)
        : new ConnectorTraffic({quality,hourly,city,street,roadHeight:()=>0,neighbors});
      const host=make(), combined=make(street);
      try {
        expect(slots(host).length).toBeGreaterThan(0);
        expect(slots(combined).length).toBe(slots(host).length+10);
        expect(digest(combined)).toEqual(digest(host));
      } finally { host.dispose(); combined.dispose(); }
    },20000);
  }
  it('charges before near detail and returns to the join reservation on '+quality,()=>{
    const ledger=new Selection(quality);
    expect(reserveStreet(ledger,false)).toBe(true);
    expect(reserveStreet(ledger,true)).toBe(true);
    expect(ledger.total()).toEqual(streetCost(quality,true));
    expect(reserveStreet(ledger,false)).toBe(true);
    expect(ledger.total()).toEqual(streetCost(quality,false));
    ledger.dispose();
    expect(ledger.charged('street')).toBe(false);
  });
}

it('keeps Low cars admitted on the return until the host needs room',async()=>{
  const selection = new Selection('low');
  const seen: number[] = [];
  const runtime = {selection,select:async()=>{seen.push(selection.total().triangles);},
    dispose:()=>selection.dispose()} as unknown as StripRuntime;
  const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  bridge.move(500,-8500,false);
  await Promise.resolve();
  expect(selection.charged('street')).toBe(false);
  expect(seen.splice(0)).toEqual([0]);
  bridge.streets.midtown = street;
  bridge.move(500,-8500,false);
  await Promise.resolve();
  expect(seen).toEqual([streetCost('low',true).triangles]);
  bridge.move(500,-6100,false);
  expect(selection.total()).toEqual(streetCost('low',true));
  bridge.dispose();
  expect(selection.charged('street')).toBe(false);
});

it('draws on an empty host, changes detail without moving cars and forgets retired heights',()=>{
  let revision=0;
  const layer = new MidtownArterialTraffic({quality:'high',hourly,
    street:{...street,revision:()=>revision,height:()=>revision===1?null:4}},[]);
  const poses = (distance:number) => {
    layer.update(clock,0,undefined,new Vector3(500,distance,-8000),4000);
    return (layer.group.children as InstancedMesh[]).flatMap(mesh=>Array.from({length:mesh.count},(_,i)=>
      ({distant:mesh.name.startsWith('Distant'),xyz:Array.from(mesh.instanceMatrix.array.slice(i*16+12,i*16+15))})));
  };
  try {
    const near=poses(4), far=poses(460);
    expect(near.length).toBeGreaterThan(2);
    expect(near.some(p=>!p.distant)).toBe(true);
    expect(far.some(p=>p.distant)).toBe(true);
    expect(far.map(p=>p.xyz).sort()).toEqual(near.map(p=>p.xyz).sort());
    revision++;
    expect(poses(300)).toHaveLength(0);
    revision++;
    expect(poses(4).map(p=>p.xyz).sort()).toEqual(near.map(p=>p.xyz).sort());
  } finally { layer.dispose(); }
});

it('assigns stable independent seeds and weights each strip road by its own flow',()=>{
  const second = streetCourse({...course, line:new Line([[0,-8200],[1000,-8200]])},72000,.5);
  const plan = streetPlan('midtown','high',{...street,courses:[course,second]});
  expect(plan.seed).not.toBe(streetPlan('connector','high',street).seed);
  const layer=new MidtownArterialTraffic({quality:'high',hourly,street:plan},[]);
  try {
    expect(slots(layer).filter(s=>s.lane===course)).toHaveLength(3);
    expect(slots(layer).filter(s=>s.lane===second)).toHaveLength(7);
  } finally { layer.dispose(); }
});

it('keeps each High slot on its current body between the two camera distances',()=>{
  let distant=false;
  const steps=[400,425,450,450.01,449,451,425,400.01,400,425,450];
  expect(steps.map(d=>distant=useDistantBody(d,distant))).toEqual(
    [false,false,false,true,true,true,true,true,false,false,false]);
});

it('changes the actual sedan batch at the eye thresholds without changing paint or pose',()=>{
  const layer = new MidtownArterialTraffic({quality:'high',hourly,street:{
    ...street, seed:1, ratio:1, courses:[{...course,truckShare:0,dailyFlow:450}],
  }},[]);
  try {
    const stock = slots(layer);
    expect(stock).toHaveLength(1);
    stock[0].phase = 500;
    function frame(distance:number) {
      layer.update(Date.UTC(2026,0,1),0,undefined,new Vector3(500,4+distance,-8000),4000);
      const active = (layer.group.children as InstancedMesh[]).filter(mesh=>mesh.count);
      expect(active).toHaveLength(1);
      const mesh = active[0];
      return { far:mesh.name.startsWith('Distant'), paint:Array.from(mesh.instanceColor!.array.slice(0,3)),
        pose:Array.from(mesh.instanceMatrix.array.slice(0,16)) };
    }
    const near = frame(450);
    expect(near.far).toBe(false);
    for (const distance of [450.1,449,451,401]) expect(frame(distance)).toEqual({...near,far:true});
    for (const distance of [400,401,449,450]) expect(frame(distance)).toEqual(near);
  } finally { layer.dispose(); }
});

it('uses lane flow and fades only passenger cars in the last 80 metres',()=>{
  expect(course.dailyFlow).toBe(18000);
  for (const tier of ['low','high'] as const) {
    const limit=tier==='low'?800:1200;
    expect([limit-80,limit-40,limit,limit+1].map(d=>streetFade(tier,d,false))).toEqual([1,.5,0,0]);
    expect(streetFade(tier,10000,true)).toBe(1);
  }
});

it('keeps strip lights outside the host and fades them with their active car',()=>{
  let distance=1160;
  const clippingPlanes=[new Plane(new Vector3(0,0,1),6500)];
  const layer = new MidtownArterialTraffic({quality:'high',hourly,clippingPlanes,street:{
    ...street, seed:1, ratio:1, courses:[{...course,truckShare:0,dailyFlow:450}],
    target:()=>({x:500,z:-8000-distance}),
  }},[]);
  const powers:number[]=[];
  layer.poolPlanes=clippingPlanes;
  layer.lights={active:true,inRange:()=>true,add:(_x,_y,_z,_a,_b,_c,_w,power)=>{
    powers.push(power!); return true;
  }};
  try {
    slots(layer)[0].phase=500;
    layer.update(Date.UTC(2026,0,1),1);
    const car=(layer.group.children as InstancedMesh[]).find(m=>m.count)!;
    expect(car.geometry.getAttribute('tripOpacity').getX(0)).toBe(.5);
    expect(powers).toEqual([.35]);
    expect(clippingPlanes[0].distanceToPoint(new Vector3().fromArray(car.instanceMatrix.array,12))).toBeLessThan(0);
    const parked=vehicleMaterial({value:0},true);
    fadeByTrip(parked);
    expect((car.material as import('three').Material).customProgramCacheKey()).toBe(parked.customProgramCacheKey());
    parked.dispose();
    distance=1200;
    layer.update(Date.UTC(2026,0,1),1);
    expect(layer.visibleCars).toBe(0);
    expect(powers).toEqual([.35]);
  } finally { layer.dispose(); }
});

it('restores strip stops and moves their heads and masts when terrain changes',()=>{
  const signals=[{s:450,key:'street-test',axis:0 as const}];
  let height:number|null=null,revision=0;
  const layer=new MidtownArterialTraffic({quality:'low',hourly,
    clippingPlanes:[new Plane(new Vector3(0,0,1),6500)],
    street:{...street,courses:[{...course,signals}],
      // The stop remains loaded at y=3 while the mast cell comes and goes.
      height:(_x,z)=>z===-8000 ? 3 : height,revision:()=>revision},
  },[]);
  try {
    const first=slots(layer)[0],phase=first.phase;
    const lane=(layer as unknown as {lanes:{timed:boolean}[]}).lanes[0];
    expect(lane.timed).toBe(false);
    expect(first.lane.signals).toEqual([]);
    expect(layer.group.getObjectByName('Signal heads')).toBeUndefined();
    for (height of [4,4.75,null,5]) {
      revision++;
      layer.update(clock,1);
      expect(first.phase).toBe(phase);
      expect(lane.timed).toBe(height!==null);
      expect(first.lane.signals).toEqual(height===null?[]:signals);
      for (const name of ['Signal heads','Signal masts']) {
        const batch=layer.group.children.filter(m=>m.name===name) as InstancedMesh[];
        expect(batch.length).toBe(height===null?0:1);
        if(height===null) continue;
        const [mesh]=batch;
        expect(mesh.count).toBe(1);
        expect(mesh.instanceMatrix.array[13]).toBe(height);
        const planes=(mesh.material as import('three').Material).clippingPlanes!;
        expect(planes).toHaveLength(4);
        const point=new Vector3(450,height,-8000);
        expect(planes.every(p=>p.distanceToPoint(point)>0)).toBe(true);
        if(name==='Signal heads') expect(mesh.instanceColor!.version).toBeGreaterThan(0);
      }
    }
  } finally { layer.dispose(); }
});

it('samples both sides of a Low profile page boundary and refreshes on terrain changes',()=>{
  let revision = 0;
  const plan = {...street, revision:()=>revision, height:(x:number)=>revision+x/10};
  const layer = new MidtownArterialTraffic({quality:'low',hourly,street:plan},[]);
  const probe = layer as unknown as {
    lanes:unknown[];
    heightAt(lane:unknown,s:number,x:number,z:number):number|null;
  };
  try {
    for (revision=0;revision<2;revision++) {
      layer.update(clock,0);
      for (const x of [63.75,64,64.25,127.75,128.25,999.75]) {
        expect(probe.heightAt(probe.lanes[0],x,x,-8000)).toBeCloseTo(revision+x/10,8);
      }
    }
  } finally {layer.dispose();}
});

it('compiles the host clip around host and parked cars only',()=>{
  vi.stubGlobal('__CITY_STRIP__',true);
  const opts = { quality:'low' as const, fleet:'midtown' as const, hourly, roadHeight:()=>4,
    city:{bounds:{minX:-1000,maxX:3500,minZ:-6500,maxZ:800}} as TerrainCity };
  const host = {...course,fadeEndM:12,line:new Line([[0,-6000],[1000,-6000]])};
  const road = new RoadTraffic(opts,[host],10,1,'host');
  const joined = new RoadTraffic({...opts,street},[host],10,1,'joined');
  const parked = vehicleMaterial({value:0},true);
  fadeByTrip(parked);
  function check(material:import('three').Material,edge:number) {
    const shader = {uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <clipping_planes_fragment>'} as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,{} as import('three').WebGLRenderer);
    expect(shader.uniforms.uStreetEdge?.value).toBe(edge);
    expect(shader.vertexShader).toContain('vHostCar = step(uStreetEdge, instanceMatrix[3].z)');
    expect(shader.vertexShader).toContain('vTripOpacity = abs(tripOpacity);');
    expect(shader.vertexShader).not.toContain('vTripOpacity = tripOpacity;');
    expect(shader.fragmentShader).toMatch(/if \(vHostCar > 0\.5\) \{\s*#include <clipping_planes_fragment>\s*\}/);
  }
  try {
    check((joined.group.children[0] as InstancedMesh).material as import('three').Material,streetBounds.maxZ);
    check((road.group.children[0] as InstancedMesh).material as import('three').Material,-1e8);
    check(parked,-1e8);
  } finally {
    vi.unstubAllGlobals();
    parked.dispose(); road.dispose(); joined.dispose();
  }
});

it('lends Low car triangles to staged children and restores only after drain', async () => {
  const ledger = new Selection('low');
  const ticket = streetCost('low',true);
  expect(reserveStreet(ledger,true)).toBe(true);
  const peak = {...ticket, bytes:0, draws:0, triangles:1_499_000};
  const resident = {...peak,triangles:1_489_200};
  const owner = new AbortController();
  let finish!: () => void;
  const wait = new Promise<void>(resolve => { finish = resolve; });
  const stage = {value:true, attach(){}, dispose(){}};
  const pending = ledger.replace('children',peak,resident,async()=>{await wait;return stage;},owner.signal);
  const rejected = expect(pending).rejects.toMatchObject({name:'AbortError'});
  owner.abort();
  await rejected;
  expect(ledger.reservedTriangles('street')).toBe(0);
  expect(ledger.total()).toEqual({...ticket,triangles:peak.triangles});
  finish();
  await wait;
  await Promise.resolve();
  expect(ledger.total()).toEqual(ticket);
  await ledger.replace('children',peak,resident,async()=>stage);
  expect(ledger.reservedTriangles('street')).toBe(5600);
  ledger.release('children');
  expect(ledger.total()).toEqual(ticket);
});

it('gives a Low near form priority without lending bytes or draws',()=>{
  const ledger = new Selection('low');
  const ticket = streetCost('low',true);
  reserveStreet(ledger,true);
  const form = {bytes:100,draws:1,triangles:1_499_000};
  expect(ledger.charge('station:lenox',{...form, draws:220})).toBe(false);
  expect(ledger.charge('station:lenox',{...form, bytes:98*2**20})).toBe(false);
  expect(ledger.total()).toEqual(ticket);
  expect(ledger.charge('station:lenox',form)).toBe(true);
  expect(ledger.reservedTriangles('street')).toBe(0);
  expect(ledger.charge('station:lenox',{...form,triangles:1_489_200})).toBe(true);
  expect(ledger.reservedTriangles('street')).toBe(5600);
  ledger.release('station:lenox');
  expect(ledger.total()).toEqual(ticket);
});


it('preserves the Low car ticket unless cars and buses together exceed street room', () => {
  const ledger = new Selection('low');
  reserveStreet(ledger, true);
  const busTriangles = 3 * 5850;
  expect(ledger.lowStreetCarTriangles(busTriangles)).toBe(6400);

  ledger.charge('fixture', cost(0, 1_475_000));
  expect(ledger.lowStreetTriangles()).toBe(20_000);
  expect(ledger.lowStreetCarTriangles(busTriangles)).toBe(2450);
  expect(ledger.lowStreetCarTriangles(busTriangles) + busTriangles).toBe(20_000);
  expect(ledger.lowStreetCarTriangles(4 * 5850)).toBe(0);
});
