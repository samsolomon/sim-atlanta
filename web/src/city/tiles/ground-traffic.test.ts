import { geometryBytes } from '../../core/geometry-bytes';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import { expect, it } from 'vitest';
import { corridors, groundCorridors, groundPlan } from './ground-traffic';
import archive from './traffic-paths.json';
import { slotsFor } from '../road-traffic';

const source = { target:()=>({x:2000,z:-10000}), revision:()=>0, height:()=>0 };
const input = new Map(archive.roads.map(r=>[r.id,r]));
const byRoad = groundCorridors();

it('splits each reported HPMS total once, including separated carriageways',()=>{
  expect(byRoad.map(c=>c.id)).toEqual(corridors);
  for (const {runs} of byRoad) {
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) {
      const r=input.get(run.road.id!)!;
      expect(r.grade).toBe('ground');
      expect(run.allow).toBe(r.direction);
      expect(run.aadt.forward).toBe(r.direction==='reverse'?0:r.aadt/2);
      expect(run.aadt.reverse).toBe(r.direction==='forward'?0:r.aadt/2);
    }
  }
  const plan=groundPlan('low',source);
  for(const c of plan.courses) {
    let flow=0,metres=0;
    for(const road of new Set(c.roads)) {
      const r=input.get(road.id!)!;
      const length=road.pts.slice(1).reduce((sum,[x,z],i)=>
        sum+Math.hypot(x-road.pts[i][0],z-road.pts[i][1]),0);
      flow+=length*r.aadt/2;
      metres+=length;
    }
    expect(c.dailyFlow).toBeCloseTo(flow/metres,6);
  }
});

it('keeps the Peachtree slip and decks out of the six ground approaches',()=>{
  const {courses}=groundPlan('low',source);
  // 925043141/0 ends at an opposing movement. No ground or turning route through it.
  const slip=[2233.78,-10404.24];
  for(const c of courses) {
    for(const road of new Set(c.roads)) {
      const r=input.get(road.id!)!;
      if(r.direction==='both') continue;
      const [x,z]=c.line.pts[c.roads.indexOf(road)];
      const [endX,endZ]=c.line.pts[c.roads.lastIndexOf(road)+1];
      const [a,b]=road.pts[0], [u,v]=road.pts.at(-1)!;
      const along=(endX-x)*(u-a)+(endZ-z)*(v-b);
      expect(Math.sign(along),road.id).toBe(r.direction==='forward'?1:-1);
    }
    expect(c.fadeStartM).toBeGreaterThan(0);
    expect(c.fadeEndM).toBeGreaterThan(0);
    for(let s=0;s<c.line.length;s+=2) {
      const {x,z}=c.line.at(s);
      if(Math.hypot(x-slip[0],z-slip[1])<15)throw Error('Slip connected');
    }
  }
  expect(courses.some(c=>new Set(c.roads).size>1)).toBe(true);
});

it.each(['low','high'] as const)('allocates every ground corridor on %s',tier=>{
  const plan=groundPlan(tier,source);
  const slots=slotsFor(plan.courses,Infinity,.05774,plan.seed,tier,plan.ratio);
  for(const name of corridors){
    expect(slots.some(s=>s.lane.roads[0].name?.startsWith(name)),name).toBe(true);
  }
  expect(slots.length).toBe(tier==='low'?36:96);
});

it('prices Low profiles at rush hour including a cold replacement and empty host',()=>{
  const weekday = Array(24).fill(.05774);
  weekday[6]=.05538; weekday[8]=.05325; weekday[9]=.05324;
  const hourly = { weekday, weekend:weekday };
  const focus = {x:1111.2821929675401,z:-10272.370796601906};
  const street = groundPlan('low',{...source,target:()=>focus});
  const build = () => new MidtownArterialTraffic({quality:'low',hourly,street},[]);
  const resident=build(), next=build();
  type Profile = { heights:Float64Array; vertexHeights:Float64Array; runs:Int32Array; corner:Int32Array; smooth:Uint8Array };
  function profiles(layer:MidtownArterialTraffic) {
    const {lanes} = layer as unknown as {lanes:(Profile & {pages:Map<number,Profile>})[]};
    let bytes=0;
    for (const lane of lanes) for (const p of [lane,...lane.pages.values()]) {
      bytes+=p.heights.byteLength+p.vertexHeights.byteLength+p.runs.byteLength+p.corner.byteLength+p.smooth.byteLength;
    }
    return bytes;
  }
  try {
    const clock = Date.parse('2026-12-29T11:00:00Z') + 9593 * 1000;
    resident.update(clock,0);
    expect(profiles(resident)).toBe(15675);
    expect(profiles(next)).toBe(0);
    // Resident geometry on CPU and GPU, replacement on CPU until the old layer is disposed.
    const peak=profiles(resident)+2*geometryBytes(resident.group,true)+profiles(next)+geometryBytes(next.group,true);
    expect(Math.ceil(peak*1.25)).toBe(308505);
    focus.x = -1000; focus.z = -6500;
    resident.update(clock,0);
    expect(profiles(resident)).toBeLessThan(15675);
    resident.refreshHeights();
    expect(profiles(resident)).toBe(0);
  } finally {resident.dispose();next.dispose();}
});
