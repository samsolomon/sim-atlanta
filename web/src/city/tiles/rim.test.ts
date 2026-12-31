import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { expect, it } from 'vitest';
import join85 from '../../../../pipeline/prototypes/ga400/i85-join.json';
import { farI85 } from '../../terrain/i85-viaduct';
import type { P2 } from '../../vignette/geom';
import type { TerrainCity } from '../../terrain/transport-data';
import { buildArea, placeholderGroundAt } from '../placeholder';
import { paintCover } from './paint';
import { i85RimExtra } from '../i85-rim';
import { farGroundAt, farRow, farWindows, installFarRim } from '../east-far';
import { decodeEastFar } from '../east-far-data';
import type { PlaceholderAreaData } from '../placeholder-data';
import type { Tile } from './atlas';
import type { Strip, MeshPacket } from './packets';
import { readRim } from './rim';
import { railCut } from './north-track';

function tile(x: number, points: Uint16Array): Tile {
  const mesh = new Mesh(new BufferGeometry().setAttribute('position',new BufferAttribute(points,3,true)));
  mesh.position.set(x,-323.8,-7300);
  return { mesh, offset:0, count:points.length/3, indices:new Uint16Array(), shown:true, start:0 };
}
function edge(data: PlaceholderAreaData, colors: Uint8Array, heights: Float32Array) {
  const { bounds, ground } = data.area;
  const { land, masses } = farRow({ ...data, join: heights }, colors, bounds);
  // A failed opening still has the original exterior. On Retry the same
  // held row must draw exactly what a later, freshly built one would.
  const early = farRow(data,colors,bounds);
  expect(early.masses.index!.count - masses.index!.count).toBe(6*(ground.cols-1));
  const bends = (ground.rows===21 ? i85RimExtra/2 : 0) + (data.area.brookwood ? 28 : 0);
  expect(early.land.attributes.position.count).toBe(ground.cols*ground.rows+bends);
  farWindows(early.masses,[early.masses]);
  installFarRim(early,data,heights,bounds);
  farWindows(masses,[masses]);
  for (const [actual,want] of [[early.land,land],[early.masses,masses]]) {
    expect(actual.index!.array).toEqual(want.index!.array);
    for (const key of Object.keys(want.attributes))
      expect(actual.attributes[key].array).toEqual(want.attributes[key].array);
  }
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
  expect(ix.length/3).toBe(2*(ground.cols-1)*(ground.rows-1)+heights.length-ground.cols+bends);
  // Both row ends, including the shortened last S1 cell. Restrict this
  // to the wall vertices so a coincident building cannot satisfy the test.
  const m = masses.attributes.position;
  // Sample the baked wall bases as well as the row's own perimeter.
  let first = 0, unsupported = 0;
  for (const n of data.ringN) {
    for (let a = first; a < first+4*n; a+=4) {
      const dx = m.getX(a+1)-m.getX(a), dz = m.getZ(a+1)-m.getZ(a);
      const steps = Math.max(1,Math.ceil(Math.hypot(dx,dz)*5));
      if (Math.min(m.getZ(a),m.getZ(a+1)) > bounds.minZ+ground.step) continue;
      for (let j=0;j<=steps;j++) {
        const x = m.getX(a)+dx*j/steps, z = m.getZ(a)+dz*j/steps;
        if (z>bounds.minZ+ground.step) continue;
        const h = farGroundAt({...data,join:heights},x,z);
        if (h!==null) unsupported = Math.max(unsupported,m.getY(a)-h);
      }
    }
    first += 5*n;
  }
  expect(unsupported).toBeLessThanOrEqual(.05);
  const bottom = Math.fround(Math.round(data.area.bottomY*10)/10);
  // The side walls end the skirt. R16's painted I-85 deck follows it.
  const skirtEnd: number = masses.userData.skirt.vertices;
  for (const col of [0,ground.cols-1]) {
    const tops = [];
    for (let j=skirtEnd-8*(ground.rows-1); j<skirtEnd; j+=4) {
      if (m.getY(j)!==bottom || m.getY(j+1)!==bottom) continue;
      for (const k of [j+2,j+3]) if (m.getX(k)===p.getX(col) && m.getZ(k)===bounds.minZ) {
        expect(masses.index!.array.includes(k)).toBe(true);
        tops.push(m.getY(k));
      }
    }
    expect(tops).toEqual([p.getY(col)]);
  }
  for (const i of masses.index!.array) if (m.getZ(i)===bounds.minZ && m.getY(i)===bottom)
    expect([bounds.minX,bounds.maxX]).toContain(m.getX(i));
}
it.each([['r16',-1000,1800],['east-s1',1800,3500]] as const)('meets all of %s within 5 cm and drops the internal wall', (id,minX,maxX)=>{
  const cols = Math.ceil((maxX-minX)/40)+1;
  const data: PlaceholderAreaData = {
    area:{id,ox:minX,oz:-6500,bottomY:-150,bounds:{minX,maxX,minZ:-6500,maxZ:-6460},
      ground:{step:40,cols,rows:2}, buildings:0,ringVerts:0,roofTris:0},
    ground:new Int16Array(cols*2),ringN:new Uint8Array(),y:new Int16Array(),xz:new Int16Array(),roof:new Uint8Array(),
  };
  const heights = Float32Array.from({length:(maxX-minX)/5+1},(_,i)=>Math.sin(i));
  heights[0] = -1.2;
  heights[heights.length-1] = 2.3;
  edge(data,new Uint8Array(),heights);
});
// East S1's far form carries the I-85 viaduct after its skirt: fitting the rim must leave it whole.
it.each(['ready first', 'published later'])('fits the rim round a mesh appended after the skirt, rim %s', order => {
  const bounds = { minX: 1800, maxX: 3500, minZ: -6500, maxZ: -6460 }, cols = 44;
  const data: PlaceholderAreaData = {
    area:{id:'east-s1',ox:bounds.minX,oz:bounds.minZ,bottomY:-150,bounds,ground:{step:40,cols,rows:2}, buildings:0,ringVerts:0,roofTris:0},
    ground:new Int16Array(cols*2),ringN:new Uint8Array(),y:new Int16Array(),xz:new Int16Array(),roof:new Uint8Array(),
  };
  const heights = Float32Array.from({length:341},(_,i)=>Math.sin(i));
  const roads = Object.values(join85.ways).map(way => ({ cls:'motorway', bridge:true,
    pts: way.levels.filter(p => p[0] > 1800 && p[1] > join85.z).map(p => [p[0], p[1]] as P2) }));
  const bridge = farI85({ bounds, roads } as unknown as TerrainCity, 323.8)!;
  const form = (join?: Float32Array, extra?: BufferGeometry) =>
    farRow({ ...data, join }, new Uint8Array(), bounds, undefined, undefined, extra).masses;
  const alone = form(heights);
  let merged: BufferGeometry;
  if (order === 'ready first') merged = form(heights, bridge);
  else {
    const early = farRow(data, new Uint8Array(), bounds, undefined, undefined, bridge);
    installFarRim(early, data, heights, bounds);
    merged = early.masses;
  }
  const n = alone.attributes.position.count, m = alone.index!.count;
  for (const key of Object.keys(alone.attributes)) {
    expect(merged.attributes[key].array.subarray(0, alone.attributes[key].array.length)).toEqual(alone.attributes[key].array);
    expect(merged.attributes[key].array.subarray(alone.attributes[key].array.length)).toEqual(bridge.attributes[key].array);
  }
  expect(merged.index!.count).toBe(m + bridge.index!.count);
  expect(Array.from(merged.index!.array.subarray(0, m))).toEqual(Array.from(alone.index!.array));
  expect(Array.from(merged.index!.array.subarray(m))).toEqual(Array.from(bridge.index!.array, i => i + n));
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
  const sample = (key:'terrain'|'coarse')=>readRim(rows.map(row=>{
    const t=tile(row.coverage[0],read(row[key]));
    if (row.key==='0/40/31') {
      const ix=strip.shared[key==='terrain'?'800':'far800'];
      const bytes=Buffer.from(file(ix.base64!.hash),'base64');
      t.mesh.geometry.setIndex(new BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.length/2),1));
      railCut(row.key,t.mesh.geometry);
    }
    return t;
  }));
  const sharp = sample('terrain'), coarse = sample('coarse');
  for (const id of ['r16','east-s1']) {
    const raw = gunzipSync(readFileSync('public/data/scene/placeholder/far/'+id+'.bin.gz'));
    const {area,colors} = decodeEastFar(Uint8Array.from(raw).buffer);
    expect(coarse(area.area)).toEqual(sharp(area.area));
    edge(area,colors,sharp(area.area)!);
    if (id === 'r16' && area.area.brookwood) for (const thinWest of [true,false]) checkBrookwood(area,colors,thinWest);
  }
});

it('seats a wall over a dip between its endpoints and keeps the window datum',()=>{
  const data = {
    area:{id:'r16',ox:0,oz:-6500,bottomY:-20,bounds:{minX:0,maxX:40,minZ:-6500,maxZ:-6460},
      ground:{step:40,cols:2,rows:2}, buildings:1,ringVerts:4,roofTris:2},
    ground:new Int16Array(4),ringN:Uint8Array.of(4),y:Int16Array.of(0,80),
    xz:Int16Array.of(20,0,20,100,280,100,280,0),roof:Uint8Array.of(0,1,2,0,2,3),
    join:Float32Array.of(0,0,0,-3,0,0,0,0,0),
  };
  const { masses } = farRow(data,new Uint8Array(6),data.area.bounds);
  farWindows(masses,[masses]);
  expect(masses.attributes.position.getY(12)).toBeLessThanOrEqual(-3);
  expect(masses.attributes.position.getY(14)).toBe(8);
  expect(masses.attributes.aBase.getX(12)).toBe(0);
  expect(farGroundAt(data,15,-6500)).toBe(-3);
  expect(farGroundAt(data,27.5,-6480)).toBe(-1.5);
  expect(farGroundAt(data,30,-6460)).toBe(0);
});

it.each(['r16','east-s1'])('matches the I-85 edge of %s with the opposite 5 m grid',id=>{
  const path='public/data/scene/';
  const raw=gunzipSync(readFileSync(path+'placeholder/far/'+id+'.bin.gz'));
  const {area:data,colors}=decodeEastFar(Uint8Array.from(raw).buffer);
  const {land,masses}=farRow(data,colors,data.area.bounds);
  const p=land.attributes.position, index=land.index!;
  const sharp=readFileSync(path+'square-board/east-s1/ground.i16');
  const heights=new Map<number,number>();
  for (let j=0;j<index.count;j+=3) {
    const tri=[0,1,2].map(k=>index.getX(j+k));
    const edge=tri.filter(k=>p.getX(k)===1800).sort((a,b)=>p.getZ(a)-p.getZ(b));
    if (edge.length!==2 || p.getZ(edge[0])< -6380 || p.getZ(edge[1])> -6260) continue;
    const [a,b]=edge;
    for (let z=p.getZ(a);z<=p.getZ(b);z+=5) {
      const h=p.getY(a)+(p.getY(b)-p.getY(a))*(z-p.getZ(a))/(p.getZ(b)-p.getZ(a));
      expect(Math.abs(h-(sharp.readInt16LE((z+6500)/5*341*2)/10-323.8))).toBeLessThan(.00001);
      heights.set(z,h);
    }
    const mean=(axis:(v:number)=>number)=>tri.reduce((n,k)=>n+axis(k),0)/3;
    expect(farGroundAt(data,mean(k=>p.getX(k)),mean(k=>p.getZ(k)))).toBeCloseTo(mean(k=>p.getY(k)),4);
  }
  expect(heights.size).toBe(25);
  for (const normals of [false,true]) {
    const white = buildArea(data,normals);
    const old = buildArea({...data,area:{...data.area,id:'control'}},normals);
    expect(white.geometry.index!.count).toBe(old.geometry.index!.count);
    expect(white.groundEnd).toBe(old.groundEnd);
    expect(white.geometry.attributes.position.count).toBeLessThanOrEqual(old.geometry.attributes.position.count);
    const {ox,oz,ground:{cols,rows},bottomY} = data.area;
    const pos = white.geometry.attributes.position, ix = white.geometry.index!;
    const x = (i:number)=>ox+pos.getX(i)/10, z = (i:number)=>oz+pos.getZ(i)/10;
    const y = (i:number)=>pos.getY(i)/10;
    if (normals) {
      const n = white.geometry.attributes.normal, ref = land.attributes.normal;
      for (let i=cols*rows; i<cols*rows+14; i++) {
        const j = Array.from({length:p.count},(_,k)=>k).find(k=>p.getX(k)===1800 && p.getZ(k)===z(i))!;
        for (let axis=0;axis<3;axis++)
          expect(Math.abs(n.getComponent(i,axis)-ref.getComponent(j,axis))).toBeLessThan(.005);
      }
    }
    const spans = [0,0];
    let base = 0;
    for (let j=0;j<white.groundEnd;j+=3) {
      const tri=[ix.getX(j),ix.getX(j+1),ix.getX(j+2)];
      const skirt = j<white.skirtEnd;
      if (skirt && tri.every(i=>z(i)===-5700)) {
        const [a,b,c]=tri;
        expect((x(b)-x(a))*(y(c)-y(a))-(y(b)-y(a))*(x(c)-x(a))).toBeGreaterThan(0);
        if (tri.filter(i=>Math.abs(y(i)-bottomY)<.01).length===2) base++;
      }
      const edge=tri.filter(i=>x(i)===1800 && y(i)>bottomY+.01 && heights.has(z(i)));
      if (!skirt && edge.length===1 && tri.every(i=>z(i)>=-6380 && z(i)<=-6260)) {
        const mean = (f:(i:number)=>number)=>tri.reduce((sum,i)=>sum+f(i),0)/3;
        expect(placeholderGroundAt(data,mean(x),mean(z))).toBeCloseTo(mean(y),4);
      }
      if (edge.length!==2) continue;
      for (const i of edge) expect(y(i)).toBeCloseTo(heights.get(z(i))!,4);
      spans[Number(skirt)]++;
      if (!skirt) {
        const mean = (f:(i:number)=>number)=>tri.reduce((sum,i)=>sum+f(i),0)/3;
        expect(placeholderGroundAt(data,mean(x),mean(z))).toBeCloseTo(mean(y),4);
      }
    }
    expect(spans).toEqual([17,17]);
    expect(base).toBe(cols-1-28);
    paintCover(white.geometry,data,normals,{ground:new Uint8Array(cols*rows*3).fill(255)});
    const color=white.geometry.attributes.color;
    for (let j=cols*rows;j<cols*rows+14;j++) expect(color.getX(j)).toBe(1);
    expect(color.getX(white.geometry.userData.rim.massStart)).toBeLessThan(1);
    white.geometry.dispose(); old.geometry.dispose();
  }
  // The side panels precede the highway. Each straight top must stay
  // below the land between its endpoints too, including the dip at −6285.
  const m = masses.attributes.position, end = masses.userData.skirt.vertices;
  let panels = 0;
  for (let j=end-8*(data.area.ground.rows-1); j<end; j+=4) {
    const a=j+2, b=j+3;
    if (m.getX(a)!==1800 || m.getX(b)!==1800) continue;
    const za=m.getZ(a), zb=m.getZ(b);
    if (!heights.has(za) || !heights.has(zb)) continue;
    expect(Math.abs(zb-za)).toBe(40);
    for (let z=Math.min(za,zb); z<=Math.max(za,zb); z+=5) {
      const top=m.getY(a)+(m.getY(b)-m.getY(a))*(z-za)/(zb-za);
      expect(top).toBeLessThanOrEqual(heights.get(z)!+.00001);
    }
    panels++;
  }
  expect(panels).toBe(3);
});

function checkBrookwood(data: PlaceholderAreaData, colors: Uint8Array, thinWest: boolean) {
  const { bounds, brookwood } = data.area;
  const join = new Float32Array(561).fill(-60);
  const {land,masses} = farRow({...data,thinWest,join},colors,bounds);
  const old = farRow({...data,area:{...data.area,brookwood:undefined},thinWest,join},colors,bounds);
  expect(land.index!.count-old.land.index!.count).toBe(28*3);
  expect(masses.index!.count-old.masses.index!.count).toBe(-28*3);
  const m = masses.attributes.position, p = land.attributes.position;
  const ix = masses.index!.array, bottom = Math.fround(data.area.bottomY);
  // Every top segment meets the drawn ground. Check actual indices after
  // removing the north skirt, including the long triangles along the base.
  let faces = 0, width = 0, floor = 0;
  for (let i=0; i<ix.length; i+=3) {
    const a = ix[i], b = ix[i+1], c = ix[i+2];
    if (![a,b,c].every(k=>m.getZ(k)===-5700) || ![a,b,c].some(k=>m.getY(k)===bottom)) continue;
    expect((m.getX(b)-m.getX(a))*(m.getY(c)-m.getY(a)) -
      (m.getY(b)-m.getY(a))*(m.getX(c)-m.getX(a))).toBeLessThan(0);
    faces++;
    if (m.getY(a)===bottom) floor+=m.getX(a)-m.getX(b);
    else {
      width+=m.getX(b)-m.getX(a);
      for (const k of [a,b]) expect(m.getY(k)).toBeCloseTo(farGroundAt(data,m.getX(k),-5700)!,4);
    }
  }
  expect([faces,width,floor]).toEqual([112,2800,2800]);
  for (let i=0;i<33;i++) expect(farGroundAt(data,640+i*5,-5700)).toBeCloseTo(brookwood![i]/10,4);
  const tri = land.index!.array;
  let checked = 0;
  for (let i=0; i<tri.length; i+=3) {
    const ids = [tri[i],tri[i+1],tri[i+2]];
    const avg = (values:number[])=>values.reduce((a,b)=>a+b)/3;
    const x = avg(ids.map(k=>p.getX(k))), z = avg(ids.map(k=>p.getZ(k)));
    if (x<640 || x>800 || z<-5740) continue;
    expect(farGroundAt(data,x,z)).toBeCloseTo(avg(ids.map(k=>p.getY(k))),4);
    checked++;
  }
  expect(checked).toBe(36);
}

it.each([true,false])('matches Brookwood bends without extra indices, thin west %s', thinWest=>{
  const brookwood = Array.from({length:33},(_,i)=>i===17 ? -628 : -668);
  const data: PlaceholderAreaData = {
    area:{id:'r16',ox:400,oz:-6100,bottomY:-90,bounds:{minX:-1000,maxX:1800,minZ:-6500,maxZ:-5700},
      ground:{step:40,cols:71,rows:21},brookwood,buildings:0,ringVerts:0,roofTris:0},
    ground:new Int16Array(71*21).fill(-668),ringN:new Uint8Array(),y:new Int16Array(),xz:new Int16Array(),roof:new Uint8Array(),
  };
  checkBrookwood(data,new Uint8Array(),thinWest);
});
