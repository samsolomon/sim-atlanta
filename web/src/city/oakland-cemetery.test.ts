import { readFileSync } from 'node:fs';
import { InstancedMesh, Mesh, type Object3D } from 'three';
import { expect, it } from 'vitest';
import type { TerrainCity } from '../terrain/transport-data';
import { pointInRing } from '../vignette/geom';
import { oakland } from './oakland-cemetery';
import { bellTower, bellTowerId } from './oakland-architecture';

function context(dir: string) {
  const url = new URL('../../../pipeline/prototypes/' + dir + '/context.json', import.meta.url);
  const data = JSON.parse(readFileSync(url,'utf8')) as TerrainCity & { trees?: number[][] };
  return { ...data, trees: data.trees ?? [] };
}

function bytes(group: Object3D) {
  let sum = 0;
  group.traverse(m => {
    if (!(m instanceof Mesh)) return;
    for (const a of Object.values(m.geometry.attributes) as { array: ArrayBufferView }[]) sum += a.array.byteLength;
    if (m instanceof InstancedMesh) sum += m.instanceMatrix.array.byteLength;
  });
  return sum;
}

it.each([false,true])('fits four sections without closing gates or building walls across seams (High=%s)',high=>{
  let memory = 0, gates = 0, markers = 0, vaults = 0;
  for (const dir of ['king-memorial','square-board/south-corner','square-board/south-band','square-board/east-s10']) {
    const city = context(dir);
    const ring = city.ground!.find(g=>g.name==='Oakland Cemetery')!.rings[0];
    const site = oakland(city,city.trees,()=>12,high)!;
    memory += bytes(site.group);
    for (const m of site.group.children) {
      if (m.name==='Oakland Avenue gate') gates++;
      if (!(m instanceof InstancedMesh)) continue;
      if (m.name==='vault') vaults+=m.count;
      for (let i=0;i<m.count;i++) {
        const [x,y,z] = m.instanceMatrix.array.slice(16*i+12,16*i+15);
        if (m.name==='wall') {
          if (x===1800 || z===640 || z===700 || (x<1530 && Math.abs(z-717.53)<4)) throw Error('blocked seam or entrance');
        } else if (m.name!=='oak' && m.name!=='magnolia') {
          if (!pointInRing(x,z,ring) || y!==12) throw Error('misplaced monument');
          markers++;
        }
      }
    }
    site.dispose();
  }
  const { buildings }=context('king-memorial');
  const tower = bellTower(buildings,buildings.find(b=>b.id===bellTowerId)!,12,()=>12)!;
  expect(tower.buildings.length).toBe(buildings.length-1);
  memory+=bytes(tower.group);
  console.info({high,markers,vaults,memory});
  expect(gates).toBe(1);
  expect(markers).toBeGreaterThan(high ? 3000 : 1200);
  expect(vaults).toBeGreaterThan(20);
  expect(memory).toBeLessThan((high ? 1.3 : .8)*1024**2);
});
