import { describe, expect, it, vi } from 'vitest';
import { MeshLambertMaterial, type BufferAttribute } from 'three';
import { roadCost, StripRoad, type RoadPacket } from './strip-road';
import type { Row } from './packets';
import { LANE_MIDDLE } from '../../materials/facade';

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
  it('charges both working copies at the ungrouped Low peak across jumps and restore',()=>{
    const low = new StripRoad(spec,data.slice(0),rows,new MeshLambertMaterial(),null,'low');
    const high = make();
    const g = low.mesh.geometry;
    expect(high.mesh.geometry.index!.array.length).toBe(30);
    expect(g.index!.array.length).toBe(27);
    expect(roadCost(spec,null,'low')).toEqual({...roadCost(spec),bytes:roadCost(spec).bytes-12});
    for (const z of [-10500,-9100,-10500]) {
      low.update(2200,z,240);
      high.update(2200,z,240);
      const count = g.drawRange.count;
      expect(count).toBe(high.mesh.geometry.drawRange.count);
      expect(g.index!.array.slice(0,count)).toEqual(high.mesh.geometry.index!.array.slice(0,count));
    }
    for (const a of Object.values(g.attributes)) (a as BufferAttribute).onUploadCallback();
    expect(low.lost()).toBe(true);
    low.restore(data.slice(0));
    expect(g.drawRange.count).toBe(27);
    expect(g.index!.array.length).toBe(27);
  });

  it('falls back to the entire far road on overflow during a Low swap and restores it',()=>{
    // Four coincident cells fit at x=1500. The fifth joins at x=2200.
    const broken = rows.map((r,i)=>({...r,coverage:rows[i===4 ? 1 : 0].coverage}));
    const low = new StripRoad(spec,data.slice(0),broken,new MeshLambertMaterial(),null,'low');
    const g = low.mesh.geometry;
    const before = g.index!.array.slice(0,g.drawRange.count);
    low.update(1500,-11000,240);
    expect(g.drawRange.count).toBe(27);
    const message = 'Strip road needs 30 indices, allocated 27';
    expect(()=>low.update(2200,-11000,240)).toThrow(message);
    expect(low.mesh.visible).toBe(true);
    expect(g.drawRange.count).toBe(15);
    expect(g.index!.array.slice(0,g.drawRange.count)).toEqual(before);
    for (const a of Object.values(g.attributes)) (a as BufferAttribute).onUploadCallback();
    expect(low.lost()).toBe(true);
    low.restore(data.slice(0));
    expect(low.mesh.visible).toBe(true);
    expect(g.index!.array.slice(0,g.drawRange.count)).toEqual(before);
  });

  it('lets City render far after a bad block without retrying or hiding unrelated failures',()=>{
    const broken = rows.map(r=>({...r,coverage:rows[0].coverage}));
    const low = new StripRoad(spec,data.slice(0),broken,new MeshLambertMaterial(),null,'low');
    const warn = vi.spyOn(console,'warn').mockImplementation(()=>{});
    try {
      vi.spyOn(low,'update').mockImplementationOnce(()=>{ throw Error('unexpected'); });
      expect(()=>low.updateFrame(1500,-11000,240)).toThrow('unexpected');
      for (let frame=0; frame<3; frame++) low.updateFrame(1500,-11000,240);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('Strip road needs 30 indices, allocated 27');
      expect(low.mesh.geometry.drawRange.count).toBe(15);
      expect(low.mesh.visible).toBe(true);
    } finally {
      vi.restoreAllMocks();
    }
  });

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
  it('drops its arrays after their upload, still changes its index, and takes the packet again after a lost context',()=>{
    const raw=data.slice(0);
    new Uint8Array(raw,0,18*4).fill(3);
    const road=make(raw), g=road.mesh.geometry, fields=()=>Object.values(g.attributes) as BufferAttribute[];
    const full=fields().map(a=>a.array.slice()), sphere=g.boundingSphere!.clone();
    expect(g.index!.array.buffer).not.toBe(raw);
    for(const a of fields()) a.onUploadCallback();
    expect(fields().map(a=>a.array.byteLength)).toEqual([0,0,0,0,0]);
    // Nothing the road holds on to may keep the packet alive.
    for(const run of (road as unknown as { runs: { near: Uint16Array; far: Uint16Array }[] }).runs)
      for(const list of [run.near,run.far]) expect(list.buffer).not.toBe(raw);
    road.update(2197,-10498,240);
    expect(g.drawRange.count).toBe(27);
    expect(Array.from(g.index!.array.slice(0,6))).toEqual([0,1,2,1,2,3]);
    expect(g.boundingSphere).toEqual(sphere);
    road.lost();
    expect(road.mesh.visible).toBe(false);
    road.update(2200,-10500,1500);       // the view may move meanwhile
    road.restore(raw.slice(0));
    expect(road.mesh.visible).toBe(true);
    expect(fields().map(a=>a.array)).toEqual(full);
    expect(g.drawRange.count).toBe(15);
    expect(()=>road.restore(raw.slice(2))).toThrow();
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

it('rejects a skewed footing crossing the pavement even with all four corners clear', () => {
  const raw = data.slice(0);
  new Float32Array(raw,0,12).set([1590,0,-11000, 1610,0,-11000, 1590,0,-10999, 1610,0,-10999]);
  const road = make(raw);
  const u = Math.SQRT1_2;
  expect(road.clearFootprint(1600,-11000,u,u,1,5)).toBe(false);
  expect(road.clearFootprint(1600,-11006,u,u,1,5)).toBe(true);
  road.mesh.geometry.dispose();
});
describe('the plain I-85 deck',()=>{
  // Two squares: a road with the deck at the end of both lists, and a square with the deck alone.
  const at=(key:string)=>rows.find(r=>r.key===key)!;
  const spec: RoadPacket = {hash:'',bytes:18*8+2*(9+6+3+3),vertices:8,
    runs:[{key:'0/40/26',near:9,far:6,plain:3},{key:'0/41/26',near:3,far:3,plain:3}]};
  const packet=()=>{
    const data=new ArrayBuffer(spec.bytes);
    // Vertices 4 to 7: five lanes, median and outer side, then four and six. Vertex 0 is ordinary asphalt.
    new Uint8Array(data,15*8,24).set([23,24,28, 1,1,1, 1,1,1, 1,1,1, 23,128+9,6, 23,9,255, 23,128+5,0, 23,13,24]);
    new Uint16Array(data,18*8).set([0,1,2,1,2,3,4,5,6, 0,1,2,4,5,6, 5,6,7, 5,6,7]);
    return data;
  };
  const make=()=>new StripRoad(spec,packet(),[at('0/40/26'),at('0/41/26')],new MeshLambertMaterial());
  const drawn=(r:StripRoad)=>Array.from(r.mesh.geometry.index!.array.slice(0,r.mesh.geometry.drawRange.count));

  it('goes only where the sharp road is drawn, near and far, and comes back with it',()=>{
    const road=make();
    expect(drawn(road)).toEqual([0,1,2,4,5,6,5,6,7]);
    road.cover(new Set(['0/40/26']));
    expect(drawn(road)).toEqual([0,1,2,5,6,7]);
    road.update(1500,-11000,240);
    expect(drawn(road)).toEqual([0,1,2,1,2,3,5,6,7]);
    road.cover(new Set(['0/40/26','0/41/26','0/9/9']));
    expect(drawn(road)).toEqual([0,1,2,1,2,3]);
    const version=road.mesh.geometry.index!.version;
    road.cover(new Set(['0/41/26','0/40/26']));
    expect(road.mesh.geometry.index!.version).toBe(version);
    road.cover(new Set());
    expect(drawn(road)).toEqual([0,1,2,1,2,3,4,5,6,5,6,7]);
  });
  it('turns the marks into lanes and plain asphalt, again after a lost context',()=>{
    const road=make(), look=()=>{
      const { color, aBase, aStyle } = road.mesh.geometry.attributes;
      return { base:Array.from(aBase.array), style:Array.from(aStyle.array), color:Array.from(color.array) };
    };
    const first=look();
    expect(first.base).toEqual([1,1,1,1,LANE_MIDDLE-1055,LANE_MIDDLE+1055,LANE_MIDDLE-877,LANE_MIDDLE+1233]);
    expect(first.style).toEqual([-1,-1,-1,-1,-122,127,-128,-104]);
    expect(first.color.slice(12)).toEqual([23,24,32, 23,24,32, 23,24,28, 23,24,36]);
    expect(first.color.slice(0,3)).toEqual([23,24,28]);
    for(const a of Object.values(road.mesh.geometry.attributes) as BufferAttribute[]) a.onUploadCallback();
    expect(road.lost()).toBe(true);
    road.restore(packet());
    expect(look()).toEqual(first);
  });
  it('reads one and two lanes, and leaves every other green alone',()=>{
    const read=(green:number)=>{
      const data=packet(); new Uint8Array(data,15*8,3).set([23,green,28]);
      const { color, aBase } = new StripRoad(spec,data,[at('0/40/26'),at('0/41/26')],new MeshLambertMaterial()).mesh.geometry.attributes;
      return [aBase.array[0]!-LANE_MIDDLE, color.array[2]];
    };
    expect(read(33)).toEqual([345,16]);
    expect(read(128+33)).toEqual([-345,16]);
    expect(read(37)).toEqual([523,20]);
    expect(read(1)).toEqual([700,24]);
    expect(read(18)).toEqual([0,24]);
    for(const green of [0,146,24,25,32,41]) expect(read(green)).toEqual([1-LANE_MIDDLE,28]);
  });
  it('rejects a deck longer than its list',()=>{
    expect(()=>roadCost({...spec,runs:[{...spec.runs[0]!,plain:9},spec.runs[1]!]})).toThrow();
    expect(()=>roadCost({...spec,runs:[{...spec.runs[0]!,plain:2},spec.runs[1]!]})).toThrow();
  });
});
