import { expect, it, vi } from 'vitest';
import { armourCost } from './armour-draw';
import { northWay } from './north-way';

it.each(['high','ribbon','paint'])('prices the %s Armour layout in the shared draw',mode=>{
  const tier=mode==='high'?'high':'low';
  vi.stubGlobal('__CITY_STRIP_TEST__',true);
  vi.stubGlobal('location',{search:''});
  const base=northWay({tier});
  vi.stubGlobal('location',{search:'?fan='+mode});
  const yard=northWay({tier});
  try {
    const bytes=(g:typeof base.mesh.geometry)=>Object.values(g.attributes)
      .reduce((n,attr)=>n+attr.array.buffer.byteLength,g.index!.array.buffer.byteLength);
    const before=base.mesh.geometry, after=yard.mesh.geometry;
    const resident=2*(bytes(after)-bytes(before));
    const triangles=(after.index!.count-before.index!.count)/3;
    console.log({mode,resident,triangles});
    expect(yard.yardSets).toHaveLength(9);
    expect(triangles+(tier==='high'?14082:6142)).toBeLessThanOrEqual(armourCost({tier}).triangles);
    expect(resident+(tier==='high'?1473030:593442)).toBeLessThanOrEqual(armourCost({tier}).bytes);
  } finally {
    yard.dispose();
    base.dispose();
    vi.unstubAllGlobals();
  }
});
