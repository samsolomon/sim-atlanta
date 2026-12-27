import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { expect, it } from 'vitest';
import { farRow } from '../east-far';
import { decodeEastFar } from '../east-far-data';
import type { PlaceholderAreaData } from '../placeholder-data';
import type { Tile } from './atlas';
import type { Strip, MeshPacket } from './packets';
import { readRim } from './rim';

function tile(x: number, points: Uint16Array): Tile {
  const mesh = new Mesh(new BufferGeometry().setAttribute('position',new BufferAttribute(points,3,true)));
  mesh.position.set(x,-323.8,-7300);
  return { mesh, offset:0, count:points.length/3, indices:new Uint16Array(), shown:true, start:0 };
}
function edge(data: PlaceholderAreaData, colors: Uint8Array, heights: Float32Array) {
  const { bounds, ground } = data.area;
  const { land, masses } = farRow({ ...data, join: heights }, colors, bounds);
  const p = land.attributes.position, ix = land.index!.array;
  const seen = new Set<number>();
  let error = 0;
  for (let i=0; i<ix.length; i+=3) {
    const [a,b,c] = [ix[i],ix[i+1],ix[i+2]];
    expect((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)) -
      (p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))).toBeGreaterThan(0);
    const north = [a,b,c].filter(j=>p.getZ(j)===bounds.minZ).sort((u,v)=>p.getX(u)-p.getX(v));
    if (north.length!==2) continue;
    const [u,v] = north, start = (p.getX(u)-bounds.minX)/5, n = (p.getX(v)-p.getX(u))/5;
    for (let k=0; k<=n; k++) {
      const y = p.getY(u) + k/n*(p.getY(v)-p.getY(u));
      error = Math.max(error,Math.abs(y-heights[start+k]));
    }
    for (let k=0; k<n; k++) {
      expect(seen.has(start+k)).toBe(false);
      seen.add(start+k);
    }
  }
  expect(seen.size).toBe(heights.length-1);
  expect(error).toBeLessThanOrEqual(.05);
  expect(ix.length/3).toBe(2*(ground.cols-1)*(ground.rows-1)+heights.length-ground.cols);
  const m = masses.attributes.position;
  for (let i=0;i<m.count;i++) if (m.getZ(i)===bounds.minZ && m.getY(i)===data.area.bottomY)
    expect([bounds.minX,bounds.maxX]).toContain(m.getX(i));
}
it.each([['r16',-1000,1800],['east-s1',1800,3500]] as const)('meets all of %s within 5 cm and drops the internal wall', (id,minX,maxX)=>{
  const cols = Math.ceil((maxX-minX)/40)+1;
  const data: PlaceholderAreaData = {
    area:{id,ox:minX,oz:-6500,bottomY:-150,bounds:{minX,maxX,minZ:-6500,maxZ:-6460},
      ground:{step:40,cols,rows:2}, buildings:0,ringVerts:0,roofTris:0},
    ground:new Int16Array(cols*2),ringN:new Uint8Array(),y:new Int16Array(),xz:new Int16Array(),roof:new Uint8Array(),
  };
  edge(data,new Uint8Array(),Float32Array.from({length:(maxX-minX)/5+1},(_,i)=>Math.sin(i)));
});
it('rejects missing and inconsistent cover samples',()=>{
  const a = tile(-1000,new Uint16Array([0,10000,32000]));
  expect(()=>readRim([a])).toThrow('Incomplete');
  expect(()=>readRim([a,tile(-1000,new Uint16Array([0,10001,32000]))])).toThrow('Inconsistent');
});
const root = process.env.CITY_STRIP_ROOT;
it.skipIf(!root)('checks both actual far meshes against all sharp and cover edges',()=>{
  const file = (hash:string)=>JSON.parse(readFileSync(join(root!,'strip/v1',hash+'.json'),'utf8'));
  const strip: Strip = file(JSON.parse(readFileSync(join(root!,'pin.json'),'utf8')).strip.hash);
  const rows = strip.rows.filter(row=>row.coverage[3]===-6500);
  const read = (packet:MeshPacket) => {
    const bytes = Buffer.from(file(packet.base64!.hash),'base64');
    return new Uint16Array(bytes.buffer,bytes.byteOffset+packet.layout.p[1],packet.layout.p[2]);
  };
  const sample = (key:'terrain'|'coarse')=>readRim(rows.map(row=>tile(row.coverage[0],read(row[key]))));
  const sharp = sample('terrain'), coarse = sample('coarse');
  for (const id of ['r16','east-s1']) {
    const raw = gunzipSync(readFileSync('public/data/scene/placeholder/far/'+id+'.bin.gz'));
    const {area,colors} = decodeEastFar(Uint8Array.from(raw).buffer);
    expect(coarse(area.area)).toEqual(sharp(area.area));
    edge(area,colors,sharp(area.area)!);
  }
});
