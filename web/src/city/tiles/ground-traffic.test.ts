import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Vector3, type InstancedMesh } from 'three';
import { streetCost } from './street';
import { geometryBytes } from '../../core/geometry-bytes';
import { Line, segDist, type P2 } from '../../vignette/geom';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import { expect, it } from 'vitest';
import { controlledSpots, corridors, groundCorridors, groundPlan } from './ground-traffic';
import archive from './traffic-paths.json';
import limits from './traffic-limits.json';
import { distToLine } from '../line-distance';
import { clusterSignals } from '../traffic-signals';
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

it.each(['low','high'] as const)('centres %s vehicles between yellow paint and the right kerb',tier=>{
  // Independently reconstruct every directed segment from the painted road.
  const width: Record<string,number> = {trunk:14,primary:13,secondary:11,tertiary:9};
  const worst = new Map<string,number>();
  for (const c of groundPlan(tier,source).courses) {
    const lane = c.travelPts ?? c.line.pts;
    expect(lane).toHaveLength(c.roads.length+1);
    for (const road of new Set(c.roads)) {
      const first = c.roads.indexOf(road);
      const [x,z] = c.line.pts[first];
      const pts = road.pts.filter(([a,b],i)=>!i || a!==road.pts[i-1][0] || b!==road.pts[i-1][1]);
      const distance = ([a,b]:P2)=>Math.hypot(x-a,z-b);
      if (distance(pts[0]) > distance(pts.at(-1)!)) pts.reverse();
      const name = corridors.find(id=>road.name?.startsWith(id))!;
      for (let i=1;i<pts.length;i++) {
        const [a,b]=pts[i-1], dx=pts[i][0]-a, dz=pts[i][1]-b;
        // Lateral distance is affine along each straight leg. Test both extrema.
        for (const [u,v] of [lane[first+i-1],lane[first+i]]) {
          const right = (dx*(v-b)-dz*(u-a))/Math.hypot(dx,dz);
          worst.set(name,Math.max(worst.get(name) ?? 0,Math.abs(right-width[road.cls]/4)));
        }
      }
    }
  }
  for (const id of corridors) expect(worst.get(id),id).toBeLessThanOrEqual(.5);
});

it.each(['low','high'] as const)('places the %s southbound Piedmont body in the painted lane',quality=>{
  const weekday=Array(24).fill(.05774);
  const street=groundPlan(quality,{...source,target:()=>({x:2308,z:-6800})});
  const layer=new MidtownArterialTraffic({quality,hourly:{weekday,weekend:weekday},street},[]);
  try {
    let seen=0;
    const start=Date.parse('2026-12-29T12:17:30-05:00');
    for(let i=0;i<240 && !seen;i++) {
      layer.update(start+i*1000,0);
      for(const m of layer.group.children as InstancedMesh[]) {
        if(!m.isInstancedMesh || m.name.startsWith('Signal')) continue;
        for(let j=0;j<m.count;j++) {
          const {x,z}=new Vector3().fromArray(m.instanceMatrix.array,j*16+12);
          if(z < -6839 || z > -6818 || Math.abs(x-2308)>4) continue;
          const axis=2307.99+(z+6842.27)*1.77/28.02;
          expect(axis-x).toBeCloseTo(2.75,1);
          seen++;
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  } finally { layer.dispose(); }
});

it('keeps the GA 400 and I-85 tread intervals out of the joined ground courses',()=>{
  // Independent chainages in metres on the original forward centrelines.
  // Peachtree loses opposite ends. Both Piedmont directions split in two.
  const cuts = [
    ['161e3331-7062-49e9-a553-75ba27f9b3cf:0',27,114],
    ['a6ec41f0-522e-4591-be8c-4a0923ecf1b1:1',0,106],
    ['9acecab2-2e8e-405d-8334-af18188332cf:0',59,122],
    ['cc463838-dc74-487f-81e9-1a3c2043d731:0',42,105],
  ] as const;
  const {courses}=groundPlan('low',source);
  for (const [id,start,end] of cuts) {
    const line = new Line(input.get(id)!.points as P2[]);
    const kept = courses.flatMap(c => [...new Set(c.roads)].filter(r => r.id === id).map(r =>
      c.line.pts.slice(c.roads.indexOf(r),c.roads.lastIndexOf(r)+2)));
    // Check each continuous span, so a segment bridging the cut also fails.
    const spans = [[0,start],[end,line.length]].filter(([a,b])=>b>a);
    expect(kept,id).toHaveLength(spans.length);
    for (const [a,b] of spans) {
      const from = line.at(a), to = line.at(b);
      const piece = kept.find(([[x,z]]) => Math.hypot(x-from.x,z-from.z)<1e-6);
      expect(piece,id).toBeDefined();
      const [x,z] = piece!.at(-1)!;
      expect(Math.hypot(x-to.x,z-to.z),id).toBeLessThan(1e-6);
      expect(new Line(piece!).length,id).toBeCloseTo(b-a,6);
    }
  }
  expect(Object.keys(limits)).toHaveLength(15);
  for (const id of Object.keys(limits)) expect(input.has(id),id).toBe(true);
});

it('keeps the Peachtree slip out of the six ground approaches',()=>{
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

it('keeps the measured through demand without constructing turning courses',()=>{
  const low=groundPlan('low',source).courses;
  const high=groundPlan('high',source).courses;
  expect(low.every(c=>!c.turnSignal && !c.signals?.length)).toBe(true);
  expect(high).toHaveLength(low.length);
  expect(high.some(c=>c.turnSignal)).toBe(false);
  const mapped=new Set(clusterSignals(archive.signals.map(([,x,z])=>[x,z])).map(c=>c.key));
  let reduced=0;
  for(const [i,c] of high.entries()) {
    for(const signal of c.signals ?? []) expect(mapped.has(signal.key)).toBe(true);
    if(c.dailyFlow===low[i].dailyFlow) continue;
    expect(c.dailyFlow).toBeCloseTo(low[i].dailyFlow*.85,6);
    reduced++;
  }
  expect(reduced).toBe(12);
});

it.each(['low','high'] as const)('allocates every ground corridor on %s',tier=>{
  const plan=groundPlan(tier,source);
  const slots=slotsFor(plan.courses,Infinity,.05774,plan.seed,tier,plan.ratio,plan.reserveMovement);
  for(const name of corridors){
    expect(slots.some(s=>s.lane.roads[0].name?.startsWith(name)),name).toBe(true);
  }
  expect(slots.length).toBe(tier==='low'?24:257);
  if (tier==='low') {
    const weekday=Array(24).fill(.05774);
    const layer=new MidtownArterialTraffic({ quality:tier, hourly:{weekday,weekend:weekday}, street:plan },[]);
    try {
      const dealt=(layer as unknown as {slots: ReturnType<typeof slotsFor>}).slots;
      expect(dealt.map(s=>s.lane)).toEqual(slots.map(s=>s.lane));
    } finally { layer.dispose(); }
  }
  if(tier==='high') {
    // The unmodified PR 5 deal with the turning slots left out. A change
    // in the retained approach shares can rephase every subsequent car.
    const deal=slots.map(s=>[plan.courses.indexOf(s.lane),s.phase,s.kind,s.color]);
    expect(createHash('sha256').update(JSON.stringify(deal)).digest('hex'))
      .toBe('28887c2b46ce536750f23fb7b63a2076c3a970f8b63ec1ee7acae1af7dc3a7f4');
  }
});

type Profile = { heights:Float64Array; vertexHeights:Float64Array; runs:Int32Array; corner:Int32Array; smooth:Uint8Array };
function profiles(layer:MidtownArterialTraffic) {
  const {lanes} = layer as unknown as {lanes:(Profile & {pages?:Map<number,Profile>})[]};
  let bytes=0;
  for (const lane of lanes) for (const p of [lane,...(lane.pages?.values() ?? [])]) {
    bytes+=p.heights.byteLength+p.vertexHeights.byteLength+p.runs.byteLength+p.corner.byteLength+p.smooth.byteLength;
  }
  return bytes;
}

it('prices High paged profiles including both signal batches and a cold replacement',()=>{
  const weekday=Array(24).fill(.05774);
  const target={x:1865,z:-9996};
  const eye=new Vector3(target.x,10,target.z);
  const street=groundPlan('high',{...source,target:()=>target});
  const build=()=>new MidtownArterialTraffic({quality:'high',hourly:{weekday,weekend:weekday},street},[]);
  const resident=build(), next=build();
  try {
    expect(profiles(next)).toBe(0);
    let peak=0;
    for(let j=0;j<720;j++) {
      resident.update(Date.UTC(2026,11,29,12)+j*5000,0,undefined,eye,100000);
      peak=Math.max(peak,profiles(resident));
    }
    expect(peak).toBeLessThanOrEqual(61050);
    const bytes=peak+2*geometryBytes(resident.group,true)+profiles(next)+geometryBytes(next.group,true);
    expect(Math.ceil(bytes*1.25)).toBeLessThanOrEqual(1883040);
    resident.refreshHeights();
    expect(profiles(resident)).toBe(0);
  } finally {resident.dispose();next.dispose();}
});

it('prices Low profiles at rush hour including a cold replacement and empty host',()=>{
  const weekday = Array(24).fill(.05774);
  weekday[6]=.05538; weekday[8]=.05325; weekday[9]=.05324;
  const hourly = { weekday, weekend:weekday };
  const focus = {x:1111.2821929675401,z:-10272.370796601906};
  const street = groundPlan('low',{...source,target:()=>focus});
  const build = () => new MidtownArterialTraffic({quality:'low',hourly,street},[]);
  const resident=build(), next=build();
  try {
    const clock = Date.parse('2026-12-29T11:00:00Z') + 9593 * 1000;
    resident.update(clock,0);
    expect(profiles(resident)).toBeGreaterThan(0);
    expect(profiles(next)).toBe(0);
    // Resident geometry on CPU and GPU, replacement on CPU until the old layer is disposed.
    const peak=profiles(resident)+2*geometryBytes(resident.group,true)+profiles(next)+geometryBytes(next.group,true);
    const ticket=streetCost('low',true);
    expect(Math.ceil(peak*1.25)).toBeLessThanOrEqual(ticket.bytes);
    const meshes=resident.group.children as InstancedMesh[];
    expect(meshes.length).toBeLessThanOrEqual(ticket.draws);
    const triangles=()=>meshes.reduce((n,m)=>n+m.count*(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3,0);
    const full=triangles();
    expect(full).toBeGreaterThan(400);
    let room=400;
    street.triangleLimit=()=>room;
    resident.update(clock,0);
    expect(triangles()).toBeGreaterThan(0);
    expect(triangles()).toBeLessThanOrEqual(room);
    room=0;
    resident.update(clock,0);
    expect(triangles()).toBe(0);
    room=ticket.triangles;
    resident.update(clock,0);
    expect(triangles()).toBe(full);
    const beforeMove = profiles(resident);
    expect(beforeMove).toBeGreaterThan(0);
    focus.x = -1000; focus.z = -6500;
    resident.update(clock,0);
    expect(profiles(resident)).toBeLessThan(beforeMove);
    resident.refreshHeights();
    expect(profiles(resident)).toBe(0);
  } finally {resident.dispose();next.dispose();}
});

it('fits High traffic and both signal batches during the return',()=>{
  const hourly={weekday:Array(24).fill(.05774),weekend:Array(24).fill(.05774)};
  const target={x:2000,z:-6900};
  const street=groundPlan('high',{...source,target:()=>target});
  const layer=new MidtownArterialTraffic({quality:'high',hourly,street},[]);
  const budget=streetCost('high',false);
  try {
    const batches=layer.group.children as InstancedMesh[];
    // The street ticket at R16 is these batches and no more. A change that adds one says so here and in streetCost.
    expect(batches.map(m=>m.name+(m.userData.body?':'+m.userData.body:'')).sort()).toEqual([
      'Distant boxTruck','Distant compactSuv','Distant sedan','Signal heads','Signal masts',
      'box:boxTruck','sedan:sedan','semi','suv:compactSuv']);
    expect(budget.draws).toBe(batches.length);
    const posts=batches.find(m=>m.name==='Signal masts')!;
    expect(posts.count).toBeGreaterThan(100);
    expect(batches.find(m=>m.name==='Signal heads')?.count).toBe(posts.count);
    for(let i=0;i<posts.count;i++) {
      const {x,z}=new Vector3().fromArray(posts.instanceMatrix.array,i*16+12);
      expect(street.courses.some(c=>distToLine(c.line,x,z,3.99)<3.99)).toBe(false);
    }
    for (const [x,z] of [[2000,-6900],[1865,-9996]]) {
      Object.assign(target,{x,z});
      const eye=new Vector3(x,10,z);
      for(let j=0;j<60;j++) {
        layer.update(Date.UTC(2026,11,29,12,j),0,undefined,eye,100000);
        const triangles=batches.reduce((n,m)=>n+m.count*(m.geometry.index??m.geometry.attributes.position).count/3,0);
        expect(triangles).toBeLessThanOrEqual(budget.triangles);
      }
    }
  } finally {layer.dispose();}
});

it('runs opposite Lenox approaches on one clock across divided Peachtree',()=>{
  const stops=groundPlan('high',source).courses.flatMap(c=>(c.signals??[]).map(s=>({
    ...s, ...c.line.at(s.s),
  })));
  for(const [x,z,axis] of [[2754,-10726,0],[2710,-10755,0],[2728,-10720,1],[2763,-10789,1]]) {
    const matches=stops.filter(p=>Math.hypot(p.x-x,p.z-z)<1);
    expect(matches.length).toBeGreaterThan(0);
    for(const p of matches) expect([p.key,p.axis]).toEqual(['2737,-10723',axis]);
  }
});

it('shares the other divided crossings but keeps staggered junctions independent',()=>{
  const courses=groundPlan('high',source).courses;
  const stops=courses.flatMap(c=>(c.signals??[]).map(s=>({...c.line.at(s.s),key:s.key})));
  expect(new Set(stops.map(p=>p.key)).size).toBe(53);
  for(const [x,z,key] of [
    [2104,-9435,'2077,-9456'], [2080,-9466,'2077,-9456'],
    [2165,-9288,'2143,-9315'], [2139,-9323,'2143,-9315'],
    [2448,-10989,'2424,-10978'], [2415,-10972,'2424,-10978'],
    [2173,-8608,'2179,-8600'], [2186,-8627,'2180,-8635'],
    [1711,-10678,'1720,-10659'], [1738,-10679,'1728,-10698'],
    [2072,-9510,'2069,-9518'], [2168,-9246,'2174,-9240'],
  ] as const) {
    expect(stops.some(p=>Math.hypot(p.x-x,p.z-z)<1 && p.key===key),key).toBe(true);
  }
  for (const c of courses) {
    const keys=c.signals?.map(s=>s.key)??[];
    expect(new Set(keys).size).toBe(keys.length);
  }
});

it('holds Roswell back while Peachtree clears, without losing the SUV',()=>{
  const weekday=Array(24).fill(.05774);
  weekday[8]=.05325;
  const street=groundPlan('high',{...source,target:()=>({x:1082,z:-9509})});
  const layer=new MidtownArterialTraffic({quality:'high',hourly:{weekday,weekend:weekday},street},[]);
  const view=layer as unknown as {visibleCars:number;visible:{x:number;z:number;lane:{roads:{name:string}[]}}[]};
  try {
    const positions=[];
    for(let ms=15009;ms<=18009;ms+=20) {
      layer.update(Date.UTC(2026,11,29,12,6,0,ms),0);
      const pair=view.visible.slice(0,view.visibleCars).filter(p=>Math.hypot(p.x-1082,p.z+9509)<35);
      const suv=pair.find(p=>p.lane.roads[0].name==='Roswell Road');
      expect(suv, String(ms)).toBeDefined();
      if (ms===16389) expect(suv!.z).toBeLessThan(-9525);
      positions.push(suv!.z);
    }
    expect(positions.at(-1)!).toBeGreaterThan(positions[0]);
  } finally { layer.dispose(); }
});

it('keeps opposing through lanes apart at the divided-road transitions',()=>{
  const routes=groundPlan('high',source).courses.filter(c=>!c.turnSignal);
  const links=routes.map(c=>c.travelPts!.slice(1).map((q,i)=>{
    const p=c.travelPts![i], length=Math.hypot(q[0]-p[0],q[1]-p[1]);
    return {p,q,dx:(q[0]-p[0])/length,dz:(q[1]-p[1])/length};
  }));
  let closest=Infinity;
  for(const [i,c] of routes.entries()) for(let j=0;j<i;j++) {
    const name=c.roads[0].name?.split(' ')[0];
    if(!name || !['Peachtree','Piedmont','Lenox','Roswell'].includes(name) ||
      !routes[j].roads[0].name?.startsWith(name+' ')) continue;
    for(const a of links[i]) for(const b of links[j]) {
      if(a.dx*b.dx+a.dz*b.dz > -Math.cos(Math.PI/6)) continue;
      const side=(p:P2,q:P2,r:P2)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
      if(side(a.p,a.q,b.p)*side(a.p,a.q,b.q)<0 && side(b.p,b.q,a.p)*side(b.p,b.q,a.q)<0)
        throw Error('Opposing '+name+' lanes crossed near '+a.p);
      closest=Math.min(closest,segDist(...a.p,b.p,b.q),segDist(...a.q,b.p,b.q),
        segDist(...b.p,a.p,a.q),segDist(...b.q,a.p,a.q));
    }
  }
  expect(closest).toBeGreaterThan(3.7);
  expect(closest).toBeCloseTo(4.5,5); // The narrowest painted tread is 9 m.
});

it('moves both Lenox-light heads past the painted edges and excludes duplicate scenery',()=>{
  const plan=groundPlan('high',source);
  const keys=controlledSpots(plan.courses);
  for(const key of ['2615,-10616','2735,-10741','1869,-9988']) expect(keys.has(key)).toBe(true);
  expect(keys.has('1985,-10894')).toBe(false);
  const posts=plan.courses.flatMap(c=>(c.signals??[]).filter(s=>s.key==='2615,-10616').map(s=>plan.mastAt!(s)));
  expect(posts).toContainEqual([2611.99,-10599.47]);
  expect(posts).toContainEqual([2616.09,-10631.45]);
});

// Include side streets omitted by the traffic catalogue. The pinned archive
// is a local bake input, so CI still runs the two Lenox checks above.
const raw = new URL('../../../../data/raw/traffic/roads.geojson',import.meta.url);
it.skipIf(!existsSync(raw))('checks every signal post against the pinned painted treads',()=>{
  const bytes=readFileSync(raw);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe('3869041d54de612f4994713dd59f88267f8efc5de06e7a2a72274e7c42a57310');
  const plan=groundPlan('high',source);
  const seats=new Map<string,P2>();
  for(const c of plan.courses) for(const s of c.signals??[]) {
    const p=plan.mastAt!(s);
    expect(p).not.toBeNull();
    seats.set(p!.join(','),p!);
  }
  // Match tile_surface.WIDTH and tile_paving.road_width in the strip bake.
  const width:Record<string,number>={motorway:14,trunk:14,primary:13,secondary:11,tertiary:9,residential:7};
  const scale=Math.PI/180*6371008.8;
  const project=([lon,lat]:P2):P2=>[(lon+84.3916)*scale*Math.cos(33.7539*Math.PI/180),(33.7539-lat)*scale];
  let minimum=Infinity;
  for(const f of JSON.parse(bytes.toString()).features) {
    const {class:kind,subclass}=f.properties;
    if(['pedestrian','footway','steps','path','cycleway'].includes(kind)) continue;
    const half=(kind==='motorway' && subclass==='link' ? 6.5 : width[kind]??4)/2;
    const pts:P2[]=f.geometry.coordinates.map(project);
    for(let i=1;i<pts.length;i++) {
      const a=pts[i-1],b=pts[i];
      const x0=Math.min(a[0],b[0])-half-1,x1=Math.max(a[0],b[0])+half+1;
      const z0=Math.min(a[1],b[1])-half-1,z1=Math.max(a[1],b[1])+half+1;
      for(const [x,z] of seats.values()) if(x>=x0 && x<=x1 && z>=z0 && z<=z1)
        minimum=Math.min(minimum,segDist(x,z,a,b)-half);
    }
  }
  expect(minimum).toBeGreaterThan(.8);
});

it('releases only one incoming arm at West Paces and clears the junction between greens',()=>{
  const courses=groundPlan('high',source).courses;
  const arms=courses.filter(c=>!c.turnSignal).flatMap(c=>c.signals?.filter(s=>s.key==='1082,-9509')??[]);
  expect(arms).toHaveLength(4);
  for(const arm of arms) {
    const start=arm.clock!.next(-20);
    expect(arm.clock!.phase(start)).toBe('green');
    expect(arm.clock!.phase(start+12)).toBe('amber');
    for(let i=16;i<21;i++) for(const other of arms) expect(other.clock!.phase(start+i)).toBe('red');
    expect(arms.filter(s=>s.clock!.phase(start+21)==='green')).toHaveLength(1);
  }
  for(let t=0;t<84;t++) {
    expect(arms.filter(s=>s.clock!.phase(t)!=='red').length).toBeLessThanOrEqual(1);
  }
});

it('leaves scenery in place until the replacement mast has a floor',()=>{
  const weekday=Array(24).fill(.05774);
  let ready=false;
  const street=groundPlan('high',{...source,revision:()=>Number(ready),height:()=>ready ? 0 : null});
  let n=-1;
  street.headsChanged=courses=>{ n=controlledSpots(courses).get('2085,-9451')?.length ?? 0; };
  const layer=new MidtownArterialTraffic({quality:'high',hourly:{weekday,weekend:weekday},street},[]);
  try {
    expect(n).toBe(0);
    ready=true;
    layer.update(Date.UTC(2026,11,29,12),0);
    expect(n).toBe(2);
  } finally { layer.dispose(); }
});
