import {expect,it} from 'vitest';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {adapt,buildRoadStudy} from './adapter';
import {DEEP,columnFaults,type Column} from './columns';
import fixture from './fixture';
import {lengthenTapers} from './tapers';

type Run={way:number;run:'sb'|'nb';pts:[number,number][];deckNavd88M:number[];span:boolean};
// mainline.py writes one file for the road and one for its columns. Run this once with each.
const patches=fixture.patches as unknown as Record<string,typeof fixture.patches.stack|undefined>;
const patch=(patches.mainline??patches.supports)!;
const roads=patch.roads as unknown as (Run&typeof patch.roads[number])[];

// One lane leaves southbound before Sidney Marcus Boulevard and one joins northbound after it. The columns' run has
// the ramps there, so the kit shapes those joints itself.
const tapers=lengthenTapers('GA 400');
it.runIf(patches.mainline)('tapers both lane changes gradually',()=>{
  expect(tapers).toEqual([{way:484029154,metres:90},{way:493157849,metres:90}]);
});

for(const tier of ['low','high'] as const)it.runIf(patches.mainline)('draws the mainline at the agreed plan and levels '+tier,()=>{
  const {city,grid}=adapt(patch);
  const study=buildRoadStudy(city,grid,tier);
  try{
    const {transport,surface}=study;
    const triangles=(transport.group.children as T.Mesh[]).reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
    // Every road at its survey level plus the kit's own 12 cm.
    for(const r of roads){
      const run=city.terrainTransport!.roads[roads.indexOf(r)];
      const over=r.pts.map(([x,z],i)=>(transport.deckAt(x,z,run)??NaN)+323.8-r.deckNavd88M[i]).filter(Number.isFinite);
      expect(over.length,String(r.way)).toBeGreaterThan(0);
      for(const v of over)expect(Math.abs(v-.12),String(r.way)).toBeLessThan(.02);
      if(r.span||r.pts.some(([,z])=>z>-7449))continue;
      // The corrected ground stays under the road and near enough to need no fill.
      for(const [i,[x,z]] of r.pts.entries()){
        const ground=surface.sampleScene(x,z);
        if(ground===null)continue;
        const gap=r.deckNavd88M[i]-ground-323.8;
        expect(gap,r.way+' '+i).toBeGreaterThan(0);
        expect(gap,r.way+' '+i).toBeLessThan(1.6);
      }
    }
    if(process.env.GA400_OUT)for(const m of transport.group.children as T.Mesh[]){
      const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry,p=g.attributes.position.array,c=g.attributes.color.array;
      writeFileSync(`${process.env.GA400_OUT}-${tier}.json`,JSON.stringify({p:Array.from(p,v=>+v.toFixed(3)),c:Array.from(c,v=>+v.toFixed(4))}));
    }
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
    // Roads on the ground need none: every box stands under a bridge or the raised road south of it.
    for(const b of boxes)expect(b[14]).toBeGreaterThan(-7990);
    const decks=roads.filter(r=>r.run).map(r=>({run:r.run,pts:r.pts,deckNavd88M:r.deckNavd88M}));
    const lanes=city.terrainTransport!.roads.filter(r=>r.kind==='ground');
    const ground=(x:number,z:number)=>{const y=study.surface.sampleScene(x,z);return y===null?null:y+323.8;};
    // The box's third axis runs along the deck.
    const columns:Column[]=boxes.map(b=>{const l=Math.hypot(b[8],b[10]);return {x:b[12],z:b[14],dx:b[8]/l,dz:b[10]/l};});
    const faults=(some:Column[],below=lanes)=>columnFaults(decks,some,below,ground);
    // Each column's top is the underside of its deck, so the check and the kit agree on how much room there is.
    const level=roads.filter(r=>r.run).flatMap(r=>r.pts.slice(1).flatMap((p,i)=>Array.from({length:101},(_,k)=>{
      const t=k/100,q=r.pts[i],u=r.deckNavd88M;return [q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t,u[i]+(u[i+1]-u[i])*t];})));
    for(const b of boxes){
      const near=level.reduce((a,p)=>Math.hypot(p[0]-b[12],p[1]-b[14])<Math.hypot(a[0]-b[12],a[1]-b[14])?p:a);
      expect(Math.abs(b[13]+Math.abs(b[5])/2+323.8-(near[2]-DEEP)),`${b[12]}, ${b[14]}`).toBeLessThan(.05);
    }
    expect(lanes.length).toBeGreaterThan(10);
    expect(faults(columns)).toEqual([]);
    // And the check itself notices each kind of mistake.
    expect(faults([columns[0]]).filter(f=>f.startsWith('No column')).length).toBeGreaterThan(3);
    const missed=columns.filter((_,i)=>!faults(columns.filter((_,j)=>j!==i)).length);
    // Three stand in stretches the kit could cross in one span. Losing any other one has to show.
    expect(missed.map(c=>Math.round(c.z)).sort()).toEqual([-7193,-7413,-7898]);
    const [x,z]=lanes[0].pts[0],[u,v]=lanes[0].pts[1],l=Math.hypot(u-x,v-z);
    expect(faults([...columns,{x:(x+u)/2,z:(z+v)/2,dx:(u-x)/l,dz:(v-z)/l}])).toHaveLength(1);
    if(process.env.GA400_OUT)writeFileSync(process.env.GA400_OUT+'-piers.json',JSON.stringify(boxes));
  }finally{study.dispose();}
},60_000);
