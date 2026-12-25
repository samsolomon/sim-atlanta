import {expect,it} from 'vitest';
import fixture from 'virtual:roads';
import {adapt,buildRoadStudy} from './adapter';
import {roadLint} from '../../../src/terrain/road-lint';
import {ribbons} from '../../../src/terrain/connector-corridor';

it('binds all new axes before resolving ribbons',()=>{
  expect(Object.keys(fixture.ways).length).toBeGreaterThan(0);
  for(const id in fixture.ways) expect(ribbons.some(r=>r.id===Number(id))).toBe(true);
});

for (const tier of ['low','high'] as const) for(const [name,patch] of Object.entries(fixture.patches)) {
  it(name+' '+tier,()=>{
    const {city,grid}=adapt(patch);
    const study=buildRoadStudy(city,grid,tier);
    try {
      const {transport,surface}=study;
      const [id,x,z,h] = name==='peachtree' ? [96433091,2216,-10386,303.15]
        : name==='stack' ? [274792332,3144,-7644,278.66] : [38982156,2065,-6500,0];
      const run=patch.roads.find(r=>r.way===id)!;
      const levelAt=(x:number,z:number)=>transport.deckAt(x,z,run);
      const y=levelAt(x,z);
      expect(y).not.toBeNull();
      if(h) expect(Math.abs(y!+323.8-h)).toBeLessThan(.6);
      const bounds={minX:x-35,maxX:x+35,minZ:z-35,maxZ:z+35};
      const result=roadLint(transport.group,[{id:name,bounds,terrain:[],terrainAt:surface.sampleScene.bind(surface)}],
        {bridges:[{id:String(id),board:name,box:bounds,levelAt,depthM:.95,crossings:[{x,z,spanM:14}]}]});
      const br=result.bridges![0];
      console.log(name,tier,y!+323.8,br.treadM2,br.clearanceM);
      expect(br.treadM2).toBeGreaterThan(0);
      expect(br.clearanceM).not.toBeNull();
      expect(br.clearanceM!).toBeGreaterThanOrEqual(4.9);
      if(name==='peachtree'){
        // Re-run the actual lint against an impossible girder depth.
        const bad=roadLint(transport.group,[{id:name,bounds,terrain:[],terrainAt:surface.sampleScene.bind(surface)}],
          {bridges:[{id:String(id),board:name,box:bounds,levelAt,depthM:6,crossings:[{x,z,spanM:14}]}]});
        expect(bad.boards[name].bridgeLowClearance).toBe(1);
      }
    } finally {study.dispose();}
  });
}
