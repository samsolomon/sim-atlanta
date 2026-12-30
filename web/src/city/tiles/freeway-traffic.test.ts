import { expect, it, vi } from 'vitest';
import { Line } from '../../vignette/geom';
import { RoadTraffic, slotsFor } from '../road-traffic';
import { freewayPlan, shareMainlines } from './freeway-traffic';
import paths from './freeway-paths.json';
import { streetBounds, streetCost } from './street';
import { groundPlan } from './ground-traffic';
import { ShaderLib, Vector3 } from 'three';
import type { TerrainCity } from '../../terrain/transport-data';
import type { InstancedMesh } from 'three';

const source = { target:()=>({x:2100,z:-6500}), revision:()=>0, height:()=>-100 };
const plan = freewayPlan(source,()=>true);

it('carries the two directions through each mainline with the branch share split once',()=>{
  expect(paths.map(p=>[p.lanes[0],p.lanes.at(-1)])).toEqual([
    ['369529892/4','90113474/1'],['678209707/1','38982156/4'],
    ['369529892/1','1416316128/1'],['119686441/1','38982156/1'],
  ]);
  for(const i of [0,1]) {
    expect(plan.courses[i].dailyFlow).toBe(84100/2);
    expect(plan.courses[i].dailyFlow+plan.courses[i+2].dailyFlow).toBe(204000/2);
  }
  const slots=slotsFor(plan.courses,Infinity,.05774,plan.seed,'high',plan.ratio);
  expect(slots).toHaveLength(27);
  for (const c of plan.courses) expect(slots.some(s=>s.lane===c)).toBe(true);
});

it('follows the drawn grade on both sides of the seam and continues past the outer clip',()=>{
  for (const [i,c] of plan.courses.entries()) {
    const { points }=paths[i];
    const outward=i%2===0;
    const outside=outward ? points.at(-1)! : points[0];
    expect(i<2 ? outside[1]<streetBounds.minZ-8 : outside[0]>streetBounds.maxX+8).toBe(true);
    expect(outward ? c.fadeEndM : c.fadeStartM).toBe(0);
    expect(points.some(([x,z])=>x<1850 && z>-6500)).toBe(true);
    for (const [j,[x,z,y]] of points.entries()) {
      expect(plan.through!.tread(c,c.line.cum[j],x,z)).toBeCloseTo(y,5);
      if (!j) continue;
      const [a,b,h]=points[j-1];
      expect(Math.abs(y-h)).toBeLessThan(.08*Math.hypot(x-a,z-b));
    }
  }
  expect(plan.through!.hostOpacity(2100,-6490)).toBe(0);
  expect(plan.through!.hostOpacity(1790,-6390)).toBe(1);
});

it('keeps the same car and headlight pool crossing z −6500, then follows a changed surface',()=>{
  let sharp=true;
  const street=freewayPlan({...source,revision:()=>Number(sharp)},(_,z)=>z>=streetBounds.maxZ || sharp);
  const hourly={weekday:Array(24).fill(.05774),weekend:Array(24).fill(.05774)};
  const layer=new RoadTraffic({quality:'high',fleet:'connector',hourly,street,roadHeight:()=>0,
    city:{bounds:streetBounds} as TerrainCity},[],0,1,'fixture');
  const stock=(layer as unknown as {slots:ReturnType<typeof slotsFor>}).slots;
  let pools=0;
  layer.lights={active:true,inRange:()=>true,add:()=>{pools++;return true;}};
  try {
    for(const s of stock) s.threshold=1;
    for(const course of street.courses) {
      const car=stock.find(s=>s.lane===course)!;
      car.threshold=0;
      const {line}=course;
      const k=line.pts.findIndex(([x,z],i)=>i>0 && (z< -6500)!==(line.pts[i-1][1]< -6500));
      expect(k).toBeGreaterThan(0);
      const t=(-6500-line.pts[k-1][1])/(line.pts[k][1]-line.pts[k-1][1]);
      const seam=line.cum[k-1]+t*(line.cum[k]-line.cum[k-1]);
      const frame=(offset:number,expectedPools=1)=>{
        car.phase=seam+offset;
        pools=0;
        layer.update(Date.UTC(2026,0,1),1);
        expect(layer.visibleCars).toBe(1);
        expect(pools).toBe(expectedPools);
        const mesh=(layer.group.children as InstancedMesh[]).find(m=>m.count)!;
        expect(mesh.geometry.attributes.tripOpacity.getX(0)).toBe(1);
        return mesh;
      };
      sharp=true;
      const before=frame(-8);
      expect(frame(8)).toBe(before);
      const inStrip=line.pts[0][1]>-6500 ? 25 : -25;
      expect(frame(inStrip).instanceMatrix.array[13]).toBeGreaterThan(-75);
      sharp=false;
      expect(frame(inStrip).instanceMatrix.array[13]).toBeCloseTo(-99.97,3);
      const crossing=frame(-1,0);
      expect(crossing.instanceMatrix.array[9]).toBeCloseTo(0);
      car.threshold=1;
    }
  } finally {layer.dispose();}
});

it('runs more traffic in the morning rush than overnight',()=>{
  const weekday=Array(24).fill(.00915);
  weekday[7]=.05774;
  const street=freewayPlan({...source,target:()=>({x:2770,z:-7310})},()=>true);
  const layer=new RoadTraffic({quality:'high',fleet:'connector',hourly:{weekday,weekend:weekday},
    street,roadHeight:()=>0,city:{bounds:streetBounds} as TerrainCity},[],0,1,'fixture');
  function count(hour:number) {
    let n=0;
    for(let i=0;i<60;i++){
      layer.update(Date.UTC(2026,11,29,hour+5,0,i),0);
      n+=layer.visibleCars;
    }
    return n;
  }
  try {expect(count(7)).toBeGreaterThan(count(2));} finally {layer.dispose();}
});

it('enables the freeway shader on shared and dedicated mainlines only',()=>{
  vi.stubGlobal('__CITY_STRIP__',true);
  try {
    const weekday=Array(24).fill(.05774);
    const ground=groundPlan('high',source);
    const shared=shareMainlines(ground,plan);
    for (const [street,fleet,expected] of [
      [shared.midtown,'midtown',true], [plan,'connector',true], [ground,'midtown',false],
    ] as const) {
      const layer=new RoadTraffic({quality:'high',fleet,street,hourly:{weekday,weekend:weekday},
        roadHeight:()=>0,city:{bounds:streetBounds} as TerrainCity},[],0,1,'fixture');
      try {
        const mesh=(layer.group.children as InstancedMesh[]).find(m=>m.geometry.hasAttribute('tripOpacity'))!;
        const material=mesh.material as import('three').Material;
        const shader={...ShaderLib.lambert,uniforms:{} as Record<string,{value:unknown}>};
        material.onBeforeCompile(shader as never,null as never);
        expect(shader.uniforms.uFreeway.value).toBe(expected);
      } finally {layer.dispose();}
    }
  } finally {vi.unstubAllGlobals();}
});

it('keeps ink on the only visible arterial during its 12 m trip-end fade in a shared batch',()=>{
  const line=new Line([[1850,-6700],[2350,-6700]]);
  const road={name:'Test',cls:'primary',pts:line.pts,bridge:false,tunnel:false};
  const arterial={line,roads:[road],speedMps:10,truckShare:0,dailyFlow:18000,fadeEndM:12};
  const street=shareMainlines({...source,courses:[arterial],seed:61924,ratio:.08},plan).midtown;
  const weekday=Array(24).fill(.05774);
  const layer=new RoadTraffic({quality:'high',fleet:'midtown',street,hourly:{weekday,weekend:weekday},
    roadHeight:()=>0,city:{bounds:streetBounds} as TerrainCity},[],0,1,'fixture');
  try {
    const stock=(layer as unknown as {slots:ReturnType<typeof slotsFor>}).slots;
    for (const s of stock) s.threshold=1;
    const car=stock.find(s=>s.lane===arterial)!;
    car.threshold=0;
    car.phase=line.length-8;
    layer.update(Date.UTC(2026,0,1),0);
    expect(layer.visibleCars).toBe(1);
    const mesh=(layer.group.children as InstancedMesh[]).find(m=>m.count)!;
    expect(mesh.instanceMatrix.array[12]).toBeCloseTo(2342);
    const opacity=mesh.geometry.getAttribute('tripOpacity').getX(0);
    expect(opacity).toBeGreaterThan(-1);
    expect(opacity).toBeLessThan(0);
  } finally {layer.dispose();}
});

it('fits the joint High handover with all body batches and both distances',()=>{
  const weekday=Array(24).fill(.05774);
  const opts={quality:'high' as const,hourly:{weekday,weekend:weekday},roadHeight:()=>0,
    city:{bounds:streetBounds} as TerrainCity};
  const focus={x:2000,z:-6500};
  const inputs={...source,target:()=>focus};
  const freeway=freewayPlan(inputs,()=>true);
  const ground=groundPlan('high',inputs);
  const shared=shareMainlines(ground,freeway);
  const layers=[
    new RoadTraffic({...opts,street:shared.connector,fleet:'connector'},[],0,1,'mainlines'),
    new RoadTraffic({...opts,street:shared.midtown,fleet:'midtown'},[],0,1,'arterials'),
  ];
  const budget=streetCost('high',false);
  try {
    expect(budget.draws).toBe(10);
    expect(layers.reduce((n,l)=>n+l.group.children.length,0)).toBe(10);
    expect(layers[0].group.children).toHaveLength(0);
    const stock=(layer:RoadTraffic)=>(layer as unknown as {slots:ReturnType<typeof slotsFor>}).slots
      .map(s=>[s.lane.line.pts[0],s.phase,s.kind,s.batch,s.color.getHex(),s.distant]);
    const arterial=new RoadTraffic({...opts,street:ground,fleet:'midtown'},[],0,1,'ground');
    const freewayOnly=new RoadTraffic({...opts,street:freeway,fleet:'connector'},[],0,1,'freeway');
    try {
      expect(stock(layers[1])).toEqual([...stock(arterial),...stock(freewayOnly)]);
    } finally {arterial.dispose();freewayOnly.dispose();}
    for(const [x,z] of [[2000,-6500],[2000,-6900],[2800,-7350],[2611,-10468]]) {
      focus.x=x;focus.z=z;
      const eye=new Vector3(x,10,z);
      for(let j=0;j<60;j++) {
        let triangles=0;
        for(const layer of layers){
          layer.update(Date.UTC(2026,11,29,12,j),0,undefined,eye,100000);
          for(const m of layer.group.children as InstancedMesh[]) {
            triangles+=m.count*(m.geometry.index??m.geometry.attributes.position).count/3;
          }
        }
        expect(triangles).toBeLessThanOrEqual(budget.triangles);
      }
    }
  } finally {for(const layer of layers) layer.dispose();}
});

it.each([false,true])('hands off only the passenger share on a drawn East S1 deck (shared %s)',shared=>{
  let ready=true;
  let mounted=true;
  const focus={x:600,z:-5800};
  const street=freewayPlan({...source,target:()=>focus},(_,z)=>z<streetBounds.maxZ || mounted);
  const lane=street.courses[0], {line}=lane;
  const i=line.pts.findIndex(([x])=>x>1910);
  const [x,z]=line.pts[i];
  expect(z).toBeGreaterThan(-6500);
  const hourly={weekday:Array(24).fill(.05774),weekend:Array(24).fill(.05774)};
  const host={...lane,dailyFlow:200000,truckShare:.5,semiShare:.5,fadeStartM:0};
  const plans=shareMainlines(groundPlan('high',{...source,target:()=>focus}),street,()=>ready);
  const opts={quality:'high' as const,hourly,roadHeight:()=>0,city:{bounds:{...streetBounds,maxZ:-5700}} as TerrainCity};
  const layer=new RoadTraffic({...opts,fleet:'connector',street:shared?plans.connector:street},[host],48,1,'East S1');
  const other=shared ? new RoadTraffic({...opts,fleet:'midtown',street:plans.midtown},[],0,1,'shared') : undefined;
  const layers=other?[layer,other]:[layer];
  const stock=layers.flatMap(l=>(l as unknown as {slots:ReturnType<typeof slotsFor>}).slots);
  const hostCar=stock.find(s=>s.lane===host && s.kind==='sedan')!;
  const replacement=stock.find(s=>s.lane===lane)!;
  function opacity(car:typeof hostCar, at=line.cum[i]) {
    for(const s of stock) s.threshold=1;
    car.threshold=0;
    car.phase=at;
    for (const l of layers) l.update(Date.UTC(2026,0,1),1);
    const mesh=layers.flatMap(l=>l.group.children as InstancedMesh[]).find(m=>m.count && !m.name.startsWith('Signal'));
    if (mesh && car===replacement) expect(mesh.instanceMatrix.array[13]).toBeGreaterThan(-75);
    return mesh?.geometry.attributes.tripOpacity.getX(0) ?? 0;
  }
  try {
    expect(opacity(hostCar)).toBe(1);
    expect(opacity(replacement)).toBe(0);
    focus.x=x-1160;focus.z=z;
    expect(opacity(hostCar)).toBeCloseTo(.5);
    expect(opacity(replacement)).toBeCloseTo(.5);
    focus.x=1850;focus.z=-6380;
    // The Connector keeps its own 18 m trip-end fade. Both fleets
    // must still draw through the old x=1820 passenger cutoff.
    host.fadeStartM=18;
    const truck=stock.find(s=>s.lane===host && s.kind==='box')!;
    for (const car of [truck,hostCar]) {
      const early=opacity(car,10);
      expect(early).toBeGreaterThan(0);
      expect(early).toBeLessThan(.5);
    }
    for (const at of [17,25]) {
      expect(opacity(hostCar,at)).toBeGreaterThan(.5);
      expect(opacity(replacement,at)).toBeGreaterThan(0);
      expect(opacity(replacement,at)).toBeLessThan(.3);
    }
    if (shared) {
      ready=false;
      expect(opacity(hostCar)).toBe(1);
      ready=true;
    }
    expect(opacity(hostCar)).toBe(0);
    expect(opacity(replacement)).toBe(1);
    for(const kind of ['box','semi']) expect(opacity(stock.find(s=>s.lane===host && s.kind===kind)!)).toBe(1);
    mounted=false;
    expect(opacity(replacement)).toBe(0);
    focus.x=600;focus.z=-5800;
    expect(opacity(hostCar)).toBe(0);
    for(const kind of ['box','semi']) expect(opacity(stock.find(s=>s.lane===host && s.kind===kind)!)).toBe(0);
    expect(street.through!.hostOpacity(1799,z)).toBe(1);
    focus.x=1850;focus.z=-6380;
    mounted=true;
    expect(opacity(replacement)).toBe(1);
  } finally {layer.dispose();other?.dispose();}
});
