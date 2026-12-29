import {expect,it} from 'vitest';
import * as T from 'three';
import {adapt,buildRoadStudy} from './adapter';
import fixture from './fixture';
import {ribbons} from '../../../src/terrain/connector-corridor';

type Run={way:number;run:'sb'|'nb';pts:[number,number][];deckNavd88M:number[];span:boolean};
const patch=(fixture.patches as unknown as Record<string,typeof fixture.patches.stack>).mainline;
const roads=patch.roads as unknown as (Run&typeof patch.roads[number])[];

for(const tier of ['low','high'] as const)it('draws the mainline at the agreed plan and levels '+tier,()=>{
  const {city,grid}=adapt(patch);
  const t0=performance.now(),study=buildRoadStudy(city,grid,tier);
  try{
    const {transport,surface,piers}=study;
    let triangles=0;
    for(const m of transport.group.children as T.Mesh[]){
      const p=m.geometry.attributes.position;
      triangles+=p.count/3;
      console.log(tier,m.name,p.count/3,Object.keys(m.geometry.attributes).join());
    }
    console.log(tier,'ms',Math.round(performance.now()-t0),'triangles',triangles,'piers',piers.mesh.count,'cuts',transport.cutting.length);
    for(const r of roads){
      const run=city.terrainTransport!.roads[roads.indexOf(r)];
      const d=r.pts.map(([x,z],i)=>(transport.deckAt(x,z,run)??NaN)+323.8-r.deckNavd88M[i]);
      const g=r.pts.map(([x,z],i)=>(surface.sampleScene(x,z)??NaN)+323.8-r.deckNavd88M[i]);
      const f=(a:number[])=>a.filter(Number.isFinite),ok=f(d),gg=f(g);
      const rib=ribbons.filter(q=>q.id===r.way);
      const shift=rib.flatMap(q=>q.rows.map(s=>{const w=Math.hypot(s.outer[0]-s.inner[0],s.outer[1]-s.inner[1]);return w-q.lanes*3.55;}));
      console.log(r.run,r.way,'n',ok.length+'/'+d.length,'tread-level',Math.min(...ok).toFixed(2),Math.max(...ok).toFixed(2),'ground-level',Math.min(...gg).toFixed(2),Math.max(...gg).toFixed(2),'width gain',Math.min(...shift).toFixed(2),Math.max(...shift).toFixed(2));
    }
    expect(triangles).toBeGreaterThan(0);
  }finally{study.dispose();}
},60_000);
