import { describe, expect, it } from 'vitest';
import { MeshLambertMaterial } from 'three';
import { roadCost, StripRoad, type RoadPacket } from './strip-road';
import type { Row } from './packets';

const rows = ['0/40/26','0/41/26','0/40/27','0/41/27','0/41/28'].map(key=>{
  const [,col,line] = key.split('/').map(Number);
  const x = col*800-30600, z = line*800-32100;
  return {key,coverage:[x,z,x+800,z+800]} as Row;
});
const spec: RoadPacket = {hash:'',bytes:18*4+2*9*rows.length,vertices:4,
  runs:rows.map(({key})=>({key,near:6,far:3}))};
const data = new ArrayBuffer(spec.bytes);
new Uint16Array(data,18*4).set(rows.flatMap(()=>[0,1,2,1,2,3,0,1,3]));
const make = (raw=data)=>new StripRoad(spec,raw,rows,new MeshLambertMaterial());

describe('resident road',()=>{
  it('keeps both sides sharp through the four-way corner independently of child publication',()=>{
    const road = make(), geometry = road.mesh.geometry;
    expect(geometry.drawRange.count).toBe(15);
    road.update(2197,-10498,240);
    expect(geometry.drawRange.count).toBe(27);
    const before = geometry.index!.array.slice();
    const version = geometry.index!.version;
    for (const dist of [150,240,400]) road.update(2203,-10502,dist);
    expect(geometry.index!.array).toEqual(before);
    expect(geometry.index!.version).toBe(version);
    road.update(2200,-10500,1500);
    expect(geometry.drawRange.count).toBe(15);
    expect(Array.from(geometry.index!.array.slice(0,15))).toEqual(rows.flatMap(()=>[0,1,3]));
  });
  it('bounds all active ranges and keeps hysteresis inside the adjacent block',()=>{
    const road=make(), cap=roadCost(spec);
    expect(cap.draws).toBe(1);
    expect(cap.triangles).toBe(9);
    const count=(x:number)=>{
      road.update(x,-10500,400);
      return road.mesh.geometry.drawRange.count/3;
    };
    expect([2200,2550,2599,2550,2549].map(count)).toEqual([9,9,7,7,9]);
    for(let z=-11300;z<-8000;z+=50) {
      road.update(2200,z,240);
      expect(road.mesh.geometry.drawRange.count/3).toBeLessThanOrEqual(cap.triangles);
    }
  });
  it('rejects over-budget declarations, duplicate cells and out-of-bounds vertices',()=>{
    expect(()=>roadCost({...spec,bytes:spec.bytes-2})).toThrow();
    expect(()=>roadCost({...spec,runs:spec.runs.map(()=>spec.runs[0])})).toThrow();
    const raw=data.slice(0);
    new Uint16Array(raw,18*4)[0]=4;
    expect(()=>make(raw)).toThrow();
    expect(()=>make(data.slice(2))).toThrow();
  });
});
