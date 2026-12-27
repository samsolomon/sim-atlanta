// Export only the existing two-lane northbound bridge and its landing.
// The terrain and the masonry share the same NAVD88 datum in the packet bake.
import {writeFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import * as T from 'three';
import {adapt,buildRoadStudy} from './adapter';
import fixture from './fixture';

for(const tier of ['low','high'] as const)it('isolates the northbound deck '+tier, async()=>{
  const patch=fixture.patches.stack;
  const roads=patch.roads.filter(r=>r.way===197131456);
  const {city,grid}=adapt({...patch,roads});
  const study=buildRoadStudy(city,grid,tier);
  try{
    await expect.poll(()=>study.piers.mesh.count).toBeGreaterThan(0);
    const piers=study.piers.mesh;
    const deck:number[][]=[];
    for(const mesh of study.transport.group.children as T.Mesh[]){
      const {position:p,color:c}=mesh.geometry.attributes;
      expect(mesh.geometry.index).toBeNull();
      // The isolated build also emits unrelated embedded rails to the east.
      for(let i=0;i<p.count;i+=3){
        if(p.getX(i)>3050)continue;
        for(let j=i;j<i+3;j++)deck.push([p.getX(j),p.getY(j)+323.8,p.getZ(j),c.getX(j),c.getY(j),c.getZ(j)]);
      }
    }
    const supports:number[][]=[];
    for(let i=0;i<piers.count;i++){
      const m=new T.Matrix4();
      piers.getMatrixAt(i,m);
      if(m.elements[12]>3050)continue;
      const g=piers.geometry.clone().applyMatrix4(m);
      for(const j of g.index!.array){
        const p=g.attributes.position;
        supports.push([p.getX(j),p.getY(j)+323.8,p.getZ(j),...piers.material.color.toArray()]);
      }
      g.dispose();
    }
    // One graded bed. The last row belongs to the painted continuation too.
    study.surface.carve([{grade:true,conformEdges:true,
      ring:[[2985,-7710],[2985,-7655],[3015,-7655],[3015,-7710]],
      floor:(_x,z)=>266.55+(z+7705)*.027-323.8}]);
    const bed=[];
    for(let z=-7705;z<=-7660;z+=5)for(let x=2990;x<=3010;x+=5){
      const h=study.surface.sampleScene(x,z)!+323.8;
      expect(h).toBeCloseTo(266.55+(z+7705)*.027,2);
      bed.push([x,z,h]);
    }
    writeFileSync(process.env.GA400_PROOF+'/'+tier+'.json',JSON.stringify({deck,supports,bed}));
  }finally{study.dispose();}
});
