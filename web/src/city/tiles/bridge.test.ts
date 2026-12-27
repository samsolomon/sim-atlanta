import { describe, expect, it, vi } from 'vitest';
import { Group, PerspectiveCamera } from 'three';
import { Bridge } from './bridge';
import type { StripRuntime } from './runtime';
import { Driver, type Crossing } from './driver';
import type { StreamHost } from '../stream/stream-city';
import { cost, limits, Selection } from './selection';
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
    retry:vi.fn(),yieldNorth:()=>false,reclaim:vi.fn(),resumeDetail:vi.fn()};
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
  expect(host.unmount).toHaveBeenCalledWith('east-s1',true);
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

describe('recovering detail after a failed return', () => {
  it.each(['failure','refusal','reversal','disposal'])('%s respects the last observed move', async state => {
    const {host,ledger,crossing} = scene();
    const select = vi.fn(async () => {});
    const runtime = {selection:ledger,select,dispose:()=>ledger.dispose()} as unknown as StripRuntime;
    const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},vi.fn());
    const Gate = bridge.driverClass(crossing);
    const driver = new Gate(host);
    bridge.move(200,-9300,false);
    expect(select).toHaveBeenCalledTimes(1);
    if (state==='refusal') ledger.charge('other',cost(46*2**20));
    const error = new Error('dropped');
    await expect(driver.section('r16',async () => {
      expect(ledger.charged('near/r16')).toBe(true);
      if (state==='reversal') bridge.move(1000,-6400,false);
      if (state==='disposal') bridge.dispose();
      throw error;
    },error)).rejects.toBe(error);
    expect(ledger.charged('near/r16')).toBe(false);
    expect(select).toHaveBeenCalledTimes(state==='failure' || state==='refusal' ? 2 : 1);
    if (state==='failure') expect(select).toHaveBeenLastCalledWith(200,-9300,false,expect.any(AbortSignal));
    bridge.dispose();
  });
});
