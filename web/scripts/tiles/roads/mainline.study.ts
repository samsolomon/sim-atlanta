import {expect,it} from 'vitest';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {adapt,buildRoadStudy} from './adapter';
import fixture from './fixture';

type Run={way:number;run:'sb'|'nb';pts:[number,number][];deckNavd88M:number[];span:boolean};
const patch=(fixture.patches as unknown as Record<string,typeof fixture.patches.stack>).mainline;
const roads=patch.roads as unknown as (Run&typeof patch.roads[number])[];

for(const tier of ['low','high'] as const)it('draws the mainline at the agreed plan and levels '+tier,()=>{
  const {city,grid}=adapt(patch);
  const study=buildRoadStudy(city,grid,tier);
  try{
    const {transport,surface,piers}=study;
    const triangles=(transport.group.children as T.Mesh[]).reduce((n,m)=>n+m.geometry.attributes.position.count/3,0);
    // Every road at its survey level plus the kit's own 12 cm, with no pier under it.
    expect(piers.mesh.count).toBe(0);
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
