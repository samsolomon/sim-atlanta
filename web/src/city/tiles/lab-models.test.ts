import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sites, replaceLabShells, nearForm, placeLabModels } from './lab-models';
import { geometry, shared } from './upload';
import type { Row, Packet } from './packets';
import { resurgensPlazaFar } from '../../models/landmarks/buckhead-offices';
import { Group, Mesh, MeshLambertMaterial, PerspectiveCamera, BufferGeometry, BufferAttribute, type LOD } from 'three';
import { makeProjector } from '../../core/scene-data';
import { Selection, cost, limits } from './selection';
import { formCost } from './strip-landmark';

it('prices every batch one Lab far form including the held tunnel site', () => {
  for (const {far,id} of [...sites,{far:resurgensPlazaFar,id:"resurgens"}]) {
    const group = far();
    expect(group.children).toHaveLength(1);
    expect((group.children[0] as Mesh).geometry.attributes.position.count/3).toBe(
      id==='village-north' ? 58 : id==='village-south' ? 43 : id==='village-peachtree' ? 26 : 12);
  }
});

const root = process.env.CITY_STRIP_ROOT;
it.skipIf(!root)('replaces whole shells in both sharp tiers and the overview without growing a packet',()=>{
  const read = (file:string)=>readFileSync(join(root!,file));
  const packet = (p:Packet):Buffer=>{
    const bytes = read('strip/v1/'+(p.base64??p).hash+'.'+(p.ext??'json'));
    return p.base64 ? Buffer.from(JSON.parse(bytes.toString()),'base64') : bytes;
  };
  const pin = JSON.parse(read('road-pin.json').toString());
  const strip = JSON.parse(packet(pin.strip).toString());
  const bundle = packet(strip.overview);
  for (const row of strip.rows as Row[]) {
    const models = sites.filter(s=>s.row===row.key);
    if (!models.length) continue;
    for (const ref of [row.skyline!,row.low.mesh,row.high.mesh]) {
      const offset = strip.overview.offsets[ref.hash];
      const bytes = ref===row.skyline ? bundle.subarray(offset,offset+ref.bytes) : packet(ref);
      const g = geometry(ref,Uint8Array.from(bytes).buffer);
      const before = g.index!.count;
      const far = ref===row.skyline;
      const terrain = far ? row.coarse : row.terrain;
      const width = row.coverage[2]-row.coverage[0];
      const indices = strip.shared[far ? row.far ?? 'far'+width : width];
      const buffer = (p:Packet)=>Uint8Array.from(packet(p)).buffer;
      const land = geometry(terrain,buffer(terrain),shared(indices,buffer(indices)));
      const ranges = replaceLabShells(row,g,far,land);
      expect(ranges.length,row.key+' '+ref.hash).toBe(models.length);
      for (const {start,end,site} of ranges) {
        const box = site.far().children[0] as Mesh;
        expect(end-start).toBe(box.geometry.attributes.position.count);
        const ys = Array.from(g.index!.array.slice(start,end),i=>g.attributes.position.array[3*i+1]/40-100);
        expect(Math.min(...ys)).toBeLessThanOrEqual(site.y+.013);
        expect(Math.max(...ys)).toBeGreaterThan(site.y+7);
      }
      expect(g.index!.count).toBeLessThanOrEqual(before);
      expect(g.index!.array.buffer).toBe(g.attributes.position.array.buffer);
    }
  }
});


it('keeps the Lab triangle counts, one colour per lamp vertex and a grounded base',()=>{
  for (const s of sites) for (const low of [true,false]) {
    const {geometry,lit,glow} = nearForm(s,low,s.y-3);
    const triangles = low ? s.low : s.high;
    expect(formCost(geometry).triangles,s.id).toBe(triangles);
    expect(glow.length,s.id).toBe(lit.length*3);
    if (s.id.startsWith('village-')) expect(lit.length).toBeGreaterThan(0);
    else {
      const styles = geometry.attributes.aStyle.array;
      expect(styles,s.id).toContain(19);
      expect(styles,s.id).toContain(-2);
      expect(formCost(geometry).bytes,s.id).toBeLessThanOrEqual(3*triangles*58);
      expect(lit.length>0).toBe(s.id==='tower-place-100');
    }
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.y,s.id).toBeLessThanOrEqual(-3);
    geometry.dispose();
  }
});
it('uses the Five Points projection for the model reference points',()=>{
  const project = makeProjector({lon:-84.3916,lat:33.7539});
  const centres: Record<string,number[]> = {
    'park-place-peachtree':[33.827464,-84.388162], elora:[33.848675,-84.366987],
    '2828-peachtree':[33.833038,-84.385347], realm:[33.845788,-84.369309],
    'salesforce-tower':[33.8467684,-84.3571111], 'two-alliance':[33.8511177,-84.3666274],
    'three-alliance':[33.8520568,-84.3674732], 'monarch-tower':[33.8517904,-84.3644429],
    'tower-place-100':[33.847444,-84.370955],
    'village-north':[33.8395,-84.38,99,90], 'village-south':[33.8395,-84.38,-37,205],
    'village-peachtree':[33.8395,-84.38,-9,90],
  };
  for (const s of sites) {
    const [lat,lon,dx=0,dz=0] = centres[s.id];
    const [x,z] = project(lon,lat);
    expect(Math.hypot(s.x-x-dx,s.z-z-dz),s.id).toBeLessThan(.1);
  }
});

it.skipIf(process.env.CITY_LAB_MODELS!=='1')('keeps the packed form on refusal and restores only its own indices on retreat',()=>{
  const group = new Group(), selection = new Selection('low');
  const site = sites.find(s=>s.id==='tower-place-100')!;
  const original = Uint16Array.from({length:42},(_,i)=>i);
  const mesh = new Mesh(new BufferGeometry().setIndex(new BufferAttribute(original.slice(),1)),new MeshLambertMaterial());
  const release: (()=>void)[] = [];
  const night = {value:0};
  group.add(mesh);
  placeLabModels(group,mesh,[{site,start:3,end:39,floor:site.y}],selection,night,release);
  const lod = group.children[0] as LOD, camera = new PerspectiveCamera();
  camera.position.set(site.x,site.y+150,site.z);
  selection.charge('full',cost(limits.low.bytes));
  lod.update(camera);
  expect(mesh.geometry.index!.array).toEqual(original);
  expect(lod.children).toHaveLength(0);
  selection.release('full');
  release.pop()!();
  placeLabModels(group,mesh,[{site,start:3,end:39,floor:site.y}],selection,night,release);
  const next = group.children[0] as LOD;
  night.value=1;
  next.update(camera);
  expect(selection.total().draws).toBe(1);
  expect(mesh.geometry.index!.array).toEqual(original.slice().fill(3,3,39));
  const tower = next.children[0] as Mesh;
  expect(tower.material).toBe(mesh.material);
  const {color:c,aStyle} = tower.geometry.attributes;
  const green = aStyle.array.indexOf(-5);
  expect(green).toBeGreaterThan(0);
  expect(c.getY(green)).toBeCloseTo(.895,2);
  camera.position.y += 650;
  next.update(camera);
  expect(mesh.geometry.index!.array).toEqual(original);
  expect(selection.total()).toEqual(cost(0));
  release.pop()!();
});
