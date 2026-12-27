import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera } from 'three';
import { Driver, type Crossing } from './driver';
import type { StreamHost } from '../stream/stream-city';
import { cost, limits, Selection } from './selection';
import { joinGrid } from './vertex';

describe('southern join', () => {
  it.each([500,800])('preserves the 5 m perimeter and covers the %i m rectangle once', width => {
    const {take,index} = joinGrid(width);
    const cols = width/5+1;
    const outer = new Set(take);
    let twice = 0;
    for (let i=0;i<index.count;i+=3) {
      const [a,b,c] = Array.from(index.array.slice(i,i+3), k => take[k]);
      const area = ((b/cols|0)-(a/cols|0))*(c%cols-a%cols) - (b%cols-a%cols)*((c/cols|0)-(a/cols|0));
      if (area <= 0) throw Error('Backfacing or degenerate join');
      twice += area;
    }
    expect(twice*25/2).toBe(width*800);
    for (let i=0;i<cols;i++) for (const v of [0,160]) expect(outer.has(v*cols+i)).toBe(true);
    for (let i=0;i<=160;i++) for (const u of [0,cols-1]) expect(outer.has(i*cols+u)).toBe(true);
  });
});

function scene() {
  const ledger = new Selection('low');
  const east = { x:2650,z:-6100 }, west = { x:1000,z:-6400 };
  const areas = new Map([['east-s1',{group:new Group()}]]);
  const host: StreamHost = {
    boards: [{id:'east-s1',bounds:{minX:1800,maxX:3500,minZ:-6500,maxZ:-5700},floor:'white'},
      {id:'r16',bounds:{minX:-1000,maxX:1800,minZ:-6500,maxZ:-5700},floor:'white'}],
    camera: new PerspectiveCamera(), fogFar:()=>5000, sceneGeometryMB:()=>0, inShadow:()=>false,
    mounted:()=>areas, target:()=>east, standsOn:(id,p=east)=>id===(p.x<1800?'r16':'east-s1'),
    needed:()=>false, wanted:()=>false, canUnmount:()=>true, low:true,
    eastRows:['east-s1'],unmount:vi.fn(),
  };
  const crossing: Crossing = {pending:()=>west,ready:()=>false,unavailable:()=>false,
    retry:vi.fn(),yieldNorth:()=>false,reclaim:vi.fn()};
  const d = new Driver(host,crossing,ledger);
  return {d,ledger,host,crossing,east,west};
}

it('keeps S1 through the first attempt and retry, then yields to the plain backing',()=>{
  const {d,host,crossing,west}=scene();
  expect(d.mayBuildEast('east-s1',west)).toBe(false);
  d.tick(0); d.tick(2000);
  expect(host.unmount).not.toHaveBeenCalled();
  crossing.unavailable=()=>true;
  d.tick(2200);
  expect(host.unmount).toHaveBeenCalledWith('east-s1',false);
  expect(d.permits('east-s1')).toBe(true);
});

it('drops permission synchronously on reversal and never releases without backing',()=>{
  const {d,host,crossing,east}=scene();
  host.canUnmount=()=>false;
  d.tick(0); d.tick(16000);
  expect(host.unmount).not.toHaveBeenCalled();
  host.canUnmount=()=>true;
  d.tick(16200);
  expect(d.permits('east-s1')).toBe(true);
  crossing.pending=()=>east;
  expect(d.permits('east-s1')).toBe(false);
});

it('retries the explicit stationary request after the near reservation drains',async()=>{
  const {d,ledger,crossing}=scene();
  ledger.charge('shared',cost(45*2**20));
  ledger.charge('near/east-s1',cost(1));
  const build = vi.fn(async()=>1);
  await expect(d.section('r16',build,'dropped')).rejects.toBe('dropped');
  expect(build).not.toHaveBeenCalled();
  d.tick(0);
  expect(crossing.retry).not.toHaveBeenCalled();
  ledger.release('near/east-s1');
  d.tick(250); d.tick(500);
  expect(crossing.retry).toHaveBeenCalledTimes(1);
  await d.section('r16',build,'dropped');
  expect(ledger.total().bytes).toBe(limits.low.bytes);
  d.leave('r16');
  expect(ledger.total()).toEqual(cost(45*2**20));
});

it('keeps the last good charge if a second pass would exceed the draw limit',()=>{
  const {ledger}=scene();
  expect(ledger.charge('near/r16',cost(1,2,110))).toBe(true);
  expect(ledger.charge('near/r16',cost(1,2,221))).toBe(false);
  expect(ledger.total()).toEqual(cost(1,2,110));
});
