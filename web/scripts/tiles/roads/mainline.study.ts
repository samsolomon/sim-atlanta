import {expect,it} from 'vitest';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {adapt,buildRoadStudy} from './adapter';
import {DEEP,columnFaults,type Column} from './columns';
import fixture from './fixture';
import {longJoins,type Join} from './joins';
import {lengthenTapers} from './tapers';
import {laneKey,ribbons,stripePoint,successors} from '../../../src/terrain/connector-corridor';
import {midtownThroughLane,trafficLaneFraction} from '../../../src/terrain/midtown-connector-lanes';
import {COLUMN_M} from '../../../src/terrain/piers';

type Run={way:number;run:string;pts:[number,number][];deckNavd88M:number[];span:boolean};
// mainline.py writes one file for the road and one for its columns. Run this once with each.
const patches=fixture.patches as unknown as Record<string,typeof fixture.patches.stack|undefined>;
const patch=(patches.mainline??patches.supports)!;
const JOINTS=['No column under nb for 46 m to 2534, -6819','No column under sb for 46 m to 3192, -7692',
  'No column under sb for 46 m to 2708, -7158','No column under sb for 46 m to 2506, -6821',
  'No column under nb for 76 m to 3184, -7660','No column under ramp 38985087 for 56 m to 3186, -7662'];
// The two inner ramps of I-85 share the gap between its two directions, so the northbound one closes sooner.
const JOINS:Join[]=[{way:38985087,close:60},{way:637254521,close:110},{way:9273145},
  ...[963910199,29346974,9236295,975651170,274792331,274792330].map(way=>({way}))];
const i85=process.env.GA400_MAINLINE==='i85',ga13=process.env.GA400_MAINLINE==='ga13';
const roads=patch.roads as unknown as (Run&typeof patch.roads[number])[];

// Southbound GA 400 loses a lane at the exit to Sidney Marcus Boulevard and one joins northbound after it. The ramps are
// drawn, so the kit shapes both joints. I-85 drops a lane twice with no ramp there.
const tapers=[...lengthenTapers('I-85'),...lengthenTapers('GA 400')],joins=longJoins(JOINS.filter(j=>fixture.ways[j.way as never]));
it.runIf(patches.mainline)('leaves lane changes at a ramp to the kit and tapers the rest',()=>{
  expect(tapers.map(t=>t.way).sort((a,b)=>a-b)).toEqual(ga13?[369529903,959171128]:[959171128]);
  for(const t of tapers)expect(t.metres).toBe(90);
});

for(const tier of ['low','high'] as const)it.runIf(patches.mainline)('draws the mainline at the agreed plan and levels '+tier,()=>{
  const {city,grid}=adapt(patch);
  const study=buildRoadStudy(city,grid,tier);
  try{
    const {transport,surface}=study;
    const triangles=(transport.group.children as T.Mesh[]).reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
    // Every road at its survey level plus the kit's own 12 cm. Where a ramp joins, the kit eases the two together.
    for(const r of roads){
      const run=city.terrainTransport!.roads[roads.indexOf(r)];
      const over=r.pts.map(([x,z],i)=>(transport.deckAt(x,z,run)??NaN)+323.8-r.deckNavd88M[i]).filter(Number.isFinite);
      expect(over.length,String(r.way)).toBeGreaterThan(0);
      for(const [i,v] of over.entries())expect(Math.abs(v-.12),r.way+' '+i+' of '+over.length).toBeLessThan(.06);
      if(r.span||r.run.startsWith('ramp')||r.pts.some(([,z])=>z>-7449))continue;
      // The corrected ground stays under the road and near enough to need no fill.
      for(const [i,[x,z]] of r.pts.entries()){
        const ground=surface.sampleScene(x,z);
        if(ground===null)continue;
        const gap=r.deckNavd88M[i]-ground-323.8;
        expect(gap,r.way+' '+i).toBeGreaterThan(0);
        expect(gap,r.way+' '+i).toBeLessThan(1.8);      // I-85's fill at one bridge end
      }
    }
    if(process.env.GA400_OUT)for(const m of transport.group.children as T.Mesh[]){
      const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry,p=g.attributes.position.array,c=g.attributes.color.array;
      writeFileSync(`${process.env.GA400_OUT}-${tier}.json`,JSON.stringify({p:Array.from(p,v=>+v.toFixed(3)),c:Array.from(c,v=>+v.toFixed(4))}));
    }
    // lane_table.py: every lane as the kit drew it, its height on the finished road, and the lanes it leads to.
    if(process.env.GA400_OUT&&tier==='low')writeFileSync(process.env.GA400_OUT+'-lanes.json',JSON.stringify(ribbons.map(r=>{
      const run=city.terrainTransport!.roads.find(o=>(o as {way?:number}).way===r.id)??city.terrainTransport!.roads[roads.findIndex(o=>o.way===r.id)];
      return {way:r.id,key:r.key,link:r.link,lanes:Array.from({length:r.lanes},(_,lane)=>({
        points:r.rows.map(row=>{
          const [x,z]=stripePoint(row.lanes?{...row,...row.lanes}:row,trafficLaneFraction(lane,midtownThroughLane(r,lane),r.lanes,row.s));
          return [x,z,run?transport.deckAt(x,z,run)??null:null,row.s];
        }),
        next:(successors.get(laneKey({ribbon:r,lane}))??[]).map(n=>[n.ribbon.id,n.lane])}))};
    })));
    expect(triangles).toBeGreaterThan(0);
  }finally{study.dispose();}
},60_000);

// The kit places its columns when the page is idle, so wait for them. Same decks, plus the lanes beneath.
it.runIf(patches.supports)('stands every raised stretch on columns clear of the roads below',async()=>{
  const {city,grid}=adapt(patch),study=buildRoadStudy(city,grid,'low');
  try{
    await expect.poll(()=>study.piers.mesh.count,{timeout:20_000}).toBeGreaterThan(0);
    const mesh=study.piers.mesh,m=new T.Matrix4(),boxes=[];
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);boxes.push(Array.from(m.elements,v=>+v.toFixed(3)));}
    const exportPiers=()=>{if(process.env.GA400_OUT)writeFileSync(process.env.GA400_OUT+'-piers.json',JSON.stringify(boxes));};

    // Roads on the ground need none: every box stands under a bridge or the raised road south of it.
    if(!i85)for(const b of boxes)expect(b[14]).toBeGreaterThan(-7990);
    const decks=roads.filter(r=>r.run).map(r=>({run:r.run,pts:r.pts,deckNavd88M:r.deckNavd88M}));
    // The kit's usual freeway width is far wider than these two- to four-lane ones, so go by the mapped lanes.
    const mapped=fixture.ways as Record<string,{lanes:number;link:boolean}|undefined>;
    const lanes=city.terrainTransport!.roads.filter(r=>r.kind==='ground').map(r=>{
      const way=r.cls==='motorway'&&!r.sub?mapped[(r as {way?:number}).way!]:undefined;
      return way?{...r,crossSection:undefined,halfM:way.lanes*3.55/2+1.2}:r;
    });
    const ground=(x:number,z:number)=>{const y=study.surface.sampleScene(x,z);return y===null?null:y+323.8;};
    // The box's third axis runs along the deck.
    // A wide deck gets a cap on two columns. Its cap is the wide box, and both columns stop CAP below the deck.
    const caps=boxes.filter(b=>Math.hypot(b[0],b[2])>COLUMN_M.across*2.5);
    const capOf=(b:number[])=>caps.find(c=>c!==b&&Math.hypot(c[12]-b[12],c[14]-b[14])<Math.hypot(c[0],c[2])/2&&Math.abs(c[13]-Math.abs(c[5])/2-b[13]-Math.abs(b[5])/2)<.01);
    const asColumn=(b:number[]):Column=>{const l=Math.hypot(b[8],b[10]);return {x:b[12],z:b[14],dx:b[8]/l,dz:b[10]/l};};
    const columns=boxes.filter(b=>!caps.includes(b)).map(asColumn);
    const faults=(some:Column[],below=lanes)=>columnFaults(decks,some,below,ground,caps.map(asColumn));
    // Each column's top is the underside of its deck, so the check and the kit agree on how much room there is.
    const level=roads.filter(r=>r.run).flatMap(r=>r.pts.slice(1).flatMap((p,i)=>Array.from({length:101},(_,k)=>{
      const t=k/100,q=r.pts[i],u=r.deckNavd88M;return [q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t,u[i]+(u[i+1]-u[i])*t];})));
    for(const b of boxes){
      if(capOf(b))continue;
      const near=level.reduce((a,p)=>Math.hypot(p[0]-b[12],p[1]-b[14])<Math.hypot(a[0]-b[12],a[1]-b[14])?p:a);
      expect(Math.abs(b[13]+Math.abs(b[5])/2+323.8-(near[2]-DEEP)),`${b[12]}, ${b[14]}`).toBeLessThan(.05);
    }
    expect(lanes.length).toBeGreaterThan(10);
    // And the check itself notices each kind of mistake.
    if(i85){
      // The kit starts each mapped piece afresh, so a joint between two bridge pieces can fall in a longer gap.
      // i85_bents.py adds a support at these joints, and one by the merge that carries the short bridge too.
      expect([...faults(columns)].sort()).toEqual([...JOINTS].sort());
      exportPiers();
      return;
    }
    expect(faults(columns)).toEqual([]);
    expect(faults([columns[0]]).filter(f=>f.startsWith('No column')).length).toBeGreaterThan(3);
    const missed=columns.filter((_,i)=>!faults(columns.filter((_,j)=>j!==i)).length);
    // These stand in stretches the kit could cross in one span, most on the ramps' shorter ones. Losing any other has to show.
    expect(missed.map(c=>Math.round(c.z)).sort((a,b)=>a-b)).toEqual(ga13?[-7410,-7221,-7218,-7199,-7196,-7194,-6577,-6572]:[-7898,-7756,-7752,-7738,-7705,-7683,-7668,-7642,-7601,-7413,-7409]);
    const [x,z]=lanes[0].pts[0],[u,v]=lanes[0].pts[1],l=Math.hypot(u-x,v-z);
    expect(faults([...columns,{x:(x+u)/2,z:(z+v)/2,dx:(u-x)/l,dz:(v-z)/l}])).toHaveLength(1);
    exportPiers();
  }finally{study.dispose();}
},60_000);
