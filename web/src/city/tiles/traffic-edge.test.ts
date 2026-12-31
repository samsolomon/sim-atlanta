import { existsSync, readFileSync } from 'node:fs';
import type { InstancedMesh } from 'three';
import { expect, it } from 'vitest';
import type { TerrainCity } from '../../terrain/transport-data';
import { MidtownArterialTraffic } from '../midtown-arterial-traffic';
import type { slotsFor } from '../road-traffic';
import { edgeHeights, groundCorridors, groundPlan } from './ground-traffic';

const weekday = Array(24).fill(.05774);
const hourly = {weekday, weekend:weekday};
const context = (row:string) => new URL('../../../public/data/scene/square-board/'+row+'/context.json', import.meta.url);
const read = (row:string):TerrainCity => JSON.parse(readFileSync(context(row),'utf8'));
const staged = existsSync(context('r16')) || process.env.PIPELINE_TESTS === 'strict';
const edges = groundCorridors(true).flatMap(c=>c.runs).filter(r=>r.road.id?.startsWith('edge/'));

it.skipIf(!staged)('matches every directed edge segment against the two drawn row contexts',()=>{
  expect(edges).toHaveLength(3);
  for (const {road,allow} of edges) {
    const peach = road.name === 'Peachtree Road Northeast';
    expect(allow).toBe(peach?'both':'forward');
    const runs = read(peach?'r16':'east-s1').roads.filter(r=>r.name===road.name && !r.bridge && !r.tunnel);
    for (let i=1;i<road.pts.length;i++) {
      expect(runs.some(r=>r.pts.some((p,j)=>j && p.join()===road.pts[i].join() &&
        r.pts[j-1].join()===road.pts[i-1].join()))).toBe(true);
    }
  }
});

function stock(layer:MidtownArterialTraffic) {
  return (layer as unknown as {slots:ReturnType<typeof slotsFor>}).slots;
}
function frame(layer:MidtownArterialTraffic, clock:number) {
  layer.update(clock,1);
  return (layer.group.children as InstancedMesh[]).filter(m=>!m.name.startsWith('Signal')).flatMap(m=>Array.from({length:m.count},(_,i)=>{
    const matrix=m.instanceMatrix.array, k=i*16;
    return {x:matrix[k+12],y:matrix[k+13],z:matrix[k+14],dz:matrix[k+10],
      body:m.userData.body ?? m.name, paint:Array.from(m.instanceColor!.array.slice(i*3,i*3+3)),
      opacity:m.geometry.getAttribute('tripOpacity')?.getX(i)};
  }));
}

it('moves four ways over the line with full opacity, including reversed clock and surface replacement',()=>{
  const focus={x:0,z:-6500};
  let revision=0;
  const street=groundPlan('high',{target:()=>focus,revision:()=>revision,
    height:(_,z)=>z<=-6500 ? 0 : revision},true);
  const layer=new MidtownArterialTraffic({quality:'high',hourly,street},[]);
  try {
    expect(stock(layer)).toHaveLength(259);
    // Times are independent observations of the unmodified weekday deal.
    for (const [x,sign,ms] of [[-61,-1,1800],[-68,1,9200],[2306,-1,10400],[2290,1,8000]]) {
      focus.x=x;
      const clock=Date.parse('2026-12-29T17:00:00Z')+ms;
      const pose=(offset:number)=>{
        const cars=frame(layer,clock+offset).filter(c=>Math.abs(c.x-x)<3 && Math.abs(c.z+6500)<9);
        expect(cars).toHaveLength(1);
        return cars[0];
      };
      const before=pose(-750), middle=pose(0), after=pose(750);
      expect(Math.sign(middle.dz)).toBe(sign);
      expect(Math.abs(middle.z+6500)).toBeLessThan(1);
      expect((after.z-before.z)*sign).toBeGreaterThan(12);
      expect((after.z-before.z)*sign).toBeLessThan(14);
      for (const p of [before,middle,after]) {
        expect(p.opacity).toBe(p.z>=-6500?-1:1);
        expect(p.body).toBe(middle.body);
        expect(p.paint).toEqual(middle.paint);
      }
      expect(pose(-750)).toEqual(before);
      revision++;
      expect(pose(sign*750).y).toBeCloseTo(revision+.03,4);
      expect(pose(-sign*750).y).toBeCloseTo(.03,4);
      revision=0;
    }
  } finally {layer.dispose();}
});

it.skipIf(!staged)('keeps strip slots through a rebuild and gives the last Peachtree runs one owner',()=>{
  const focus={x:-64,z:-6500};
  const street=groundPlan('high',{target:()=>focus,revision:()=>0,height:()=>0},true);
  const boards=[{row:'r16',city:read('r16'),roadHeight:()=>0}];
  const opts={quality:'high' as const,hourly};
  const joined=new MidtownArterialTraffic({...opts,street},boards);
  const bare=new MidtownArterialTraffic(opts,boards);
  const released=new MidtownArterialTraffic({...opts,street},[]);
  const deal=(l:MidtownArterialTraffic)=>stock(l).map(s=>[s.lane.line.pts,s.phase,s.threshold,s.kind,s.look,s.color]);
  try {
    const host=deal(bare);
    expect(host.length).toBeGreaterThan(0);
    expect(deal(joined)).toEqual([...host,...deal(released)]);
    let overlaps=0;
    for(let i=0;i<90;i++) {
      const clock=Date.UTC(2026,11,29,17,0,i);
      const south=(c:{x:number;z:number})=>Math.abs(c.x+62)<10 && c.z>-6500 && c.z< -6430;
      overlaps+=frame(bare,clock).filter(south).length;
      expect(frame(joined,clock).filter(south)).toEqual(frame(released,clock).filter(south));
    }
    expect(overlaps).toBeGreaterThan(0);
    // With R16 still mounted, a distant target culls replacement cars.
    // Compare the submitted host batch at the same clock, including opacity.
    focus.z=-5150;
    let recovered=0;
    for(let i=0;i<90;i++) {
      const clock=Date.UTC(2026,11,29,17,0,i);
      const bridge=(c:{x:number;z:number})=>Math.abs(c.x+62)<10 && c.z>-6500 && c.z< -6430;
      // A bare host without the trip-opacity attribute is fully opaque.
      const expected=frame(bare,clock).filter(bridge).map(p=>({...p,opacity:p.opacity ?? 1}));
      recovered+=expected.length;
      expect(frame(joined,clock).filter(bridge)).toEqual(expected);
    }
    expect(recovered).toBeGreaterThan(0);
  } finally {joined.dispose(); bare.dispose(); released.dispose();}
});

it('returns the fading share of Peachtree to the host as the target recedes',()=>{
  const focus={x:-64,z:-6460};
  const plan=groundPlan('high',{target:()=>focus,revision:()=>0,height:()=>0},true);
  const road=edges.find(r=>r.road.name==='Peachtree Road Northeast')!.road;
  for(const [distance,opacity] of [[1120,0],[1160,.5],[1200,1]]) {
    focus.x=-64+distance;
    expect(plan.hostFade!(road,-64,-6460,2)).toBeCloseTo(opacity);
  }
});

it('invalidates both rows on late attachment, host replacement and release without borrowing the other floor',()=>{
  const strip={revision:5,at:()=>10};
  const rows=new Map<string,{groundAt():number}>();
  const source=edgeHeights(strip,row=>rows.get(row));
  const sample=()=>[-64,2303].flatMap(x=>[-6500.1,-6500,-6499.9].map(z=>source.height(x,z)));
  expect(source.revision()).toBe(5);
  expect(sample()).toEqual([10,10,null,10,10,null]);
  rows.set('r16',{groundAt:()=>8});
  expect(source.revision()).toBe(6);
  expect(sample()).toEqual([10,10,8,10,10,null]);
  rows.set('east-s1',{groundAt:()=>4});
  expect(source.revision()).toBe(7);
  rows.set('r16',{groundAt:()=>7});
  expect(source.revision()).toBe(8);
  expect(sample()).toEqual([10,10,7,10,10,4]);
  rows.delete('east-s1');
  expect(source.revision()).toBe(9);
  expect(sample()).toEqual([10,10,7,10,10,null]);
  strip.revision++;
  expect(source.revision()).toBe(10);
});
