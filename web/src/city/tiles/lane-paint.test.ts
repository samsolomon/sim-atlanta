import { expect, it, vi } from 'vitest';
import { MeshLambertMaterial, type BufferAttribute } from 'three';
import { paintProof, paintTrial } from './lane-paint';
import { StripRoad, roadCost, type RoadPacket } from './strip-road';
import type { Row } from './packets';

// Two paint faces at opposite ends of each 800 m cell, one solid in both lists.
function fixture(keys: string[]) {
  const vertices = 9*keys.length;
  const spec: RoadPacket = {hash:'abc',bytes:18*vertices+24*keys.length,vertices,
    runs:keys.map(key=>({key,near:9,far:3}))};
  const raw = new ArrayBuffer(spec.bytes);
  const pos = new Float32Array(raw,0,3*vertices);
  const color = new Uint8Array(raw,15*vertices,vertices*3);
  const index = new Uint16Array(raw,18*vertices);
  const rows = keys.map((key,i)=>{
    const [,col,line] = key.split('/').map(Number);
    const x = col*800-30600, z = line*800-32100;
    for (let k=0;k<9;k++) {
      const j = 9*i+k;
      pos[3*j+2] = z+(k<3 ? 5 : 790);
      color[3*j] = k<3 ? 218 : k<6 ? 23 : 202;
    }
    index.set([0,1,2,3,4,5,6,7,8,3,4,5].map(k=>k+9*i),12*i);
    return {key,coverage:[x,z,x+800,z+800]} as Row;
  });
  return {spec,raw,rows,proof:paintProof(spec,raw)};
}

it('limits the Low trial to a matching packet and keeps High at its full price',()=>{
  const {spec,raw,rows,proof} = fixture(['0/41/29']);
  vi.stubGlobal('__LOW_PAINT_PROOF__',proof);
  try {
    expect(paintTrial('low')).toEqual(proof);
    expect(paintTrial('high')).toBeNull();
    expect(roadCost(spec,proof)).toEqual({bytes:roadCost(spec).bytes+9,triangles:2,draws:1});
    expect(()=>roadCost({...spec,hash:'xyz'},proof)).toThrow('proof');
    const road = new StripRoad(spec,raw,rows,new MeshLambertMaterial(),paintTrial('high'));
    road.update(2800,-8500,540);
    expect(road.mesh.geometry.drawRange.count).toBe(9);
  } finally { vi.unstubAllGlobals(); }
});

it('preserves asphalt, rounds outward, and holds paint for ten metres after vertex release',()=>{
  const {spec,raw,rows,proof} = fixture(['0/41/29']);
  const road = new StripRoad(spec,raw,rows,new MeshLambertMaterial(),proof);
  const g = road.mesh.geometry;
  const draw = (z:number)=>{
    road.update(2800,z,540);
    return Array.from(g.index!.array.slice(0,g.drawRange.count));
  };
  expect(draw(-8500)).toEqual([3,4,5]);
  expect(draw(-8525)).toEqual([3,4,5]);
  expect(draw(-8526)).toEqual([0,1,2,3,4,5]);
  for (const attr of Object.values(g.attributes) as BufferAttribute[]) attr.onUploadCallback();
  expect(draw(-8516)).toEqual([0,1,2,3,4,5]);
  expect(draw(-8515)).toEqual([3,4,5]);
  expect(road.lost()).toBe(true);
  road.restore(raw.slice(0));
  expect(draw(-8100)).toEqual([3,4,5,6,7,8]);
});

it('sweeps all four runs together, with adjacent ungrouped runs unchanged',()=>{
  const {spec,raw,rows,proof} = fixture(['0/41/28','0/41/29','0/41/30','0/42/30','0/41/31']);
  const road = new StripRoad(spec,raw,rows,new MeshLambertMaterial(),proof,'low');
  expect(road.mesh.geometry.index!.array.length).toBe(3*9+2*3);
  const cap = roadCost(spec,proof).triangles;
  expect(cap).toBe(8);
  let highest = 0;
  for (const direction of [1,-1]) for (let j=-1600;j<=1600;j+=5) {
    road.update(3000,-8100+direction*j,400);
    highest = Math.max(highest,road.mesh.geometry.drawRange.count/3);
  }
  expect(highest).toBe(cap);
  road.update(2900,-9300,400);
  expect(road.mesh.geometry.drawRange.count/3).toBe(7);
});

it('tags both colours for the same fade after restore and follows the target between index changes',()=>{
  const {spec,raw,rows,proof} = fixture(['0/41/29']);
  const material = new MeshLambertMaterial();
  const road = new StripRoad(spec,raw,rows,material,proof);
  const g = road.mesh.geometry;
  const tags = () => Array.from(g.attributes.aBase.array);
  expect(tags()).toEqual([-32768,-32768,-32768,1,1,1,-32768,-32768,-32768]);
  const before = tags();
  road.update(2800,-8500,540);
  road.update(2800,-8501,540);
  expect(material.userData.paintTargetZ.value).toBe(-8501);
  for (const attr of Object.values(g.attributes) as BufferAttribute[]) attr.onUploadCallback();
  expect(road.lost()).toBe(true);
  road.restore(raw.slice(0));
  expect(tags()).toEqual(before);
});
