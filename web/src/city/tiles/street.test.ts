import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Group, Vector3, type InstancedMesh } from 'three';
import { expect, it } from 'vitest';
import { Line } from '../../vignette/geom';
import type { TerrainCity } from '../../terrain/transport-data';
import { ConnectorTraffic } from '../connector-traffic';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import type { RoadTraffic, slotsFor } from '../road-traffic';
import { Bridge } from './bridge';
import type { StripRuntime } from './runtime';
import { Selection } from './selection';
import { reserveStreet, streetCost, streetCourse, streetFade, streetPlan, type StreetPlan } from './street';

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

it('upgrades the street ticket before selecting detail and gives it back before R16',async()=>{
  const selection = new Selection('low');
  reserveStreet(selection,false);
  const seen: number[] = [];
  const runtime = {selection,select:async()=>{seen.push(selection.total().triangles);},
    dispose:()=>selection.dispose()} as unknown as StripRuntime;
  const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  bridge.move(500,-8500,false);
  await Promise.resolve();
  expect(seen).toEqual([streetCost('low',true).triangles]);
  bridge.move(500,-6100,false);
  expect(selection.total()).toEqual(streetCost('low',false));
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
    const near=poses(300), far=poses(1600);
    expect(near.length).toBeGreaterThan(2);
    expect(near.some(p=>p.distant)).toBe(false);
    expect(far.some(p=>p.distant)).toBe(true);
    expect(far.map(p=>p.xyz).sort()).toEqual(near.map(p=>p.xyz).sort());
    revision++;
    expect(poses(300)).toHaveLength(0);
    revision++;
    expect(poses(300)).toEqual(near);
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

it('uses lane flow and fades only passenger cars in the last 80 metres',()=>{
  expect(course.dailyFlow).toBe(18000);
  for (const tier of ['low','high'] as const) {
    const limit=tier==='low'?800:1200;
    expect([limit-80,limit-40,limit,limit+1].map(d=>streetFade(tier,d,false))).toEqual([1,.5,0,0]);
    expect(streetFade(tier,10000,true)).toBe(1);
  }
});
