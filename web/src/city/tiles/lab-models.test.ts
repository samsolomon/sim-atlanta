import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sites, replaceLabShells } from './lab-models';
import { geometry, shared } from './upload';
import type { Row, Packet } from './packets';
import { resurgensPlazaFar } from '../../models/landmarks/buckhead-offices';
import type { Mesh } from 'three';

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
      expect(replaceLabShells(row,g,far,land).length,row.key+' '+ref.hash).toBe(models.length);
      expect(g.index!.count).toBeLessThanOrEqual(before);
      expect(g.index!.array.buffer).toBe(g.attributes.position.array.buffer);
    }
  }
});

import { nearForm } from './lab-models';
import { formCost } from './strip-landmark';

it('keeps the Lab triangle counts, one colour per lamp vertex and a grounded base',()=>{
  for (const s of sites) for (const low of [true,false]) {
    const {geometry,lit,glow} = nearForm(s,low,s.y-3);
    const triangles = low ? s.low : s.high;
    expect(formCost(geometry).triangles,s.id).toBe(triangles);
    expect(glow.length,s.id).toBe(lit.length*3);
    expect(lit.length).toBeGreaterThan(0);
    geometry.computeBoundingBox();
    expect(geometry.boundingBox!.min.y,s.id).toBeLessThanOrEqual(-3);
    geometry.dispose();
  }
});
