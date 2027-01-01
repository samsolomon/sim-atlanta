import { describe, expect, it, vi } from 'vitest';
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshLambertMaterial, PerspectiveCamera } from 'three';
import { r16Peak } from '../../../scripts/tiles/r16-proof';
import { maxTriangles as s1Triangles } from '../../../scripts/tiles/s1-proof';
import { Bridge, buildingMaterials, dormant, WetMaterials } from './bridge';
import { StripLandmark, type StripLandmarkSpec } from './strip-landmark';
import type { Pin, Row } from './packets';
import type { StripRuntime } from './runtime';
import { Driver, type Crossing } from './driver';
import { StripOpening } from './opening';
import type { StreamHost } from '../stream/stream-city';
import { reserveStreet, streetCost } from './street';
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

function eastSeam(triangles: number, north = 'east-s4', south = 'east-s5', seam = -3300) {
  const {host,crossing,ledger} = scene();
  const target = {x:2450,z:seam+201.24};
  const mounted = new Map([[north,{group:new Group()}]]);
  host.mounted = () => mounted;
  host.target = () => target;
  host.eastRows = [north,south];
  host.boards = host.eastRows.map((id,i) => ({
    id, bounds:{minX:1800,maxX:3500,minZ:seam-800+800*i,maxZ:seam+800*i}, floor:'white',
  }));
  host.standsOn = (id,p=target) => id === (p.z < seam ? north : south);
  crossing.pending = () => undefined;
  ledger.charge('shared',cost(0,670980));
  ledger.charge('near/'+north,cost(0,triangles));
  return {driver:new Driver(host,crossing,ledger),host,crossing,target,mounted,ledger};
}

it('lets a refused camera row retry after its unneeded partner yields to white during Follow',async()=>{
  const {driver,host,crossing,target,mounted} = eastSeam(474051);
  const build = vi.fn(async()=>true);
  await expect(driver.section('east-s5',build,'dropped')).rejects.toBe('dropped');
  host.canUnmount = () => false;
  driver.tick(0);
  host.canUnmount = () => true;
  crossing.following = () => true;
  host.needed = id => id === 'east-s4';
  driver.tick(500);
  expect(host.unmount).not.toHaveBeenCalled();
  host.needed = () => false;
  driver.tick(750);
  expect(host.unmount).toHaveBeenCalledWith('east-s4',true);
  expect(driver.permits('east-s4')).toBe(true);
  target.z = -3324;
  expect(driver.permits('east-s4')).toBe(false);
  target.z = -3280;
  expect(driver.permits('east-s4')).toBe(true);
  mounted.clear();
  driver.leave('east-s4');
  expect(driver.mayBuildEast('east-s4',target)).toBe(false);
  expect(driver.mayBuildEast('east-s5',target)).toBe(true);
  await driver.section('east-s5',build,'dropped');
  expect(build).toHaveBeenCalledOnce();
});

it('holds background admission through S7 publication or a definitive failure', async () => {
  const {host,crossing,ledger} = scene();
  const target = {x:2450,z:-1600};
  const mounted = new Map<string,{group:Group}>();
  host.mounted = () => mounted;
  host.target = () => target;
  host.eastRows = ['east-s7','east-s8'];
  host.boards = [
    ...host.boards,
    {id:'east-s7',bounds:{minX:1800,maxX:3500,minZ:-1930,maxZ:-1300},floor:'white'},
    {id:'east-s8',bounds:{minX:1800,maxX:3500,minZ:-1300,maxZ:-550},floor:'white'},
  ];
  host.standsOn = (id,p=target) => id === (p.z < -1300 ? 'east-s7' : 'east-s8');
  crossing.pending = () => undefined;
  const failed = new Set<string>();
  crossing.failed = id => failed.has(id);
  const driver = new Driver(host,crossing,ledger);
  const build = vi.fn(async () => true);

  expect(driver.cameraClaim).toBe('east-s7');
  expect(driver.canReserve('midtown-upper')).toBe(true); // Pinned work can satisfy dependencies.
  expect(driver.mayBuildEast('east-s8',target)).toBe(false);
  await expect(driver.section('r16',build,'dropped')).rejects.toBe('dropped');
  await expect(driver.section('east-s8',build,'dropped')).rejects.toBe('dropped');
  expect(ledger.total()).toEqual(cost(0));
  expect(build).not.toHaveBeenCalled();

  failed.add('east-s7');
  expect(driver.cameraClaim).toBeUndefined();
  expect(driver.canReserve('east-s8')).toBe(true);
  failed.clear();
  await driver.section('east-s7',async () => {
    expect(driver.cameraClaim).toBe('east-s7');
    expect(driver.canReserve('east-s8')).toBe(false);
    mounted.set('east-s7',{group:new Group()});
  },'dropped');
  expect(driver.cameraClaim).toBeUndefined();
  expect(driver.canReserve('east-s8')).toBe(true);
  target.z = -1200;
  expect(driver.cameraClaim).toBe('east-s8');
});

it('holds detail on ten short reversals after a swap, then yields 41 m across',async()=>{
  const {driver,host,crossing,target,mounted} = eastSeam(376293,'east-s2','east-s3',-4900);
  crossing.ready = () => true;
  target.z = -4897;
  host.camera.position.set(2450,4200,-4900);
  const build = vi.fn(async()=>true);
  await expect(driver.section('east-s3',build,'dropped')).rejects.toBe('dropped');
  driver.tick(0);
  mounted.clear();
  driver.leave('east-s2');
  await driver.section('east-s3',build,'dropped');
  mounted.set('east-s3',{group:new Group()});
  target.z = -4903;
  await expect(driver.section('east-s2',build,'dropped')).rejects.toBe('dropped');
  for (let i=1;i<=10;i++) {
    target.z = i%2 ? -4903 : -4897;
    driver.tick(250*i);
  }
  expect(host.unmount).toHaveBeenCalledTimes(1);
  expect(build).toHaveBeenCalledOnce();
  target.z = -4941;
  driver.tick(3000);
  expect(host.unmount).toHaveBeenLastCalledWith('east-s3',true);
});

it('keeps both east rows when the second peak fits on Low',async()=>{
  const {driver,host,crossing,mounted} = eastSeam(350000);
  crossing.ready = () => true;
  await driver.section('east-s5',async()=>true,'dropped');
  mounted.set('east-s5',{group:new Group()});
  driver.tick(0);
  driver.tick(105000);
  expect(host.unmount).not.toHaveBeenCalled();
});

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

it.each(['r16','east-s2'])('credits the near street downgrade before retrying %s',async id=>{
  const {host,crossing}=scene();
  const ledger=new Selection('high');
  const peakDraws=id==='r16'?110:52;
  const target={...host,low:false,needed:(row:string)=>row===id,
    boards:[...host.boards,{...host.boards[0],id:'east-s2'}]};
  crossing.reclaim=()=>{ledger.release('children'); reserveStreet(ledger,false);};
  crossing.resumeDetail=()=>{reserveStreet(ledger,true);};
  const driver=new Driver(target,crossing,ledger);
  // Three draws left after reclaim, but S1 temporarily needs another four.
  ledger.charge('shared',cost(0,0,217-peakDraws-streetCost('high',false).draws));
  ledger.charge('near/east-s1',cost(0,0,4));
  expect(reserveStreet(ledger,true)).toBe(true);
  const build=vi.fn(async()=>true);
  await expect(driver.section(id,build,'dropped')).rejects.toBe('dropped');
  if (id==='east-s2') crossing.resumeDetail();
  driver.tick(0);
  expect(crossing.retry).not.toHaveBeenCalled();
  driver.leave('east-s1');
  expect(ledger.fits(cost(0,0,peakDraws))).toBe(false);
  driver.tick(300);
  expect(crossing.retry).toHaveBeenCalledOnce();
  await driver.section(id,build,'dropped');
  expect(build).toHaveBeenCalledOnce();
  expect(ledger.total().draws).toBe(217);
  ledger.dispose();
});

it('keeps the last good charge if a second pass would exceed the draw limit',()=>{
  const {ledger}=scene();
  expect(ledger.charge('near/r16',cost(1,2,110))).toBe(true);
  expect(ledger.charge('near/r16',cost(1,2,221))).toBe(false);
  expect(ledger.total()).toEqual(cost(1,2,110));
});

describe('Follow into R16', () => {
  const row = { minX:-1000, maxX:1800, minZ:-6500, maxZ:-5700 };
  const fix = (z:number, x=1000, id='train') => ({ id,x,z });
  function approach(low = true) {
    const {host,crossing} = scene();
    host.low = low;
    host.boards = [...host.boards,{id:'east-s2',bounds:{minX:1800,maxX:3500,minZ:-5700,maxZ:-4900},floor:'white'}];
    host.eastRows = ['east-s1','east-s2'];
    const ledger = new Selection(low ? 'low' : 'high');
    const select = vi.fn(async () => {});
    const runtime = {selection:ledger,select,dispose:()=>ledger.dispose()} as unknown as StripRuntime;
    const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},vi.fn());
    crossing.pending = () => undefined;
    host.target = () => fix(-6670);
    host.standsOn = () => false;
    host.needed = id => id === 'r16'; // the existing 600 m seek also outlives Stop
    host.mounted = () => new Map([['r16',{group:new Group()}]]);
    const driver = new (bridge.driverClass({...crossing,pending: () => crossing.pending()}))(host);
    bridge.move(1000,-6670,false);
    const follow = (p:ReturnType<typeof fix> | null) => bridge.followTrain(p,row);
    return {bridge,driver,host,follow,select,crossing,ledger};
  }

  it.each([true,false])('keeps R16 through free pan and both Follow directions without a second charge (low=%s)', async low => {
    const {bridge,driver,host,follow,ledger} = approach(low);
    bridge.move(1300,-6300,false);
    await driver.section('r16',async()=>true,'dropped');
    const ticket = ledger.total();
    expect(ticket.bytes).toBeLessThanOrEqual(limits[ledger.tier].bytes);
    expect(ticket.triangles).toBeLessThanOrEqual(limits[ledger.tier].triangles);
    expect(ticket.draws).toBeLessThanOrEqual(limits[ledger.tier].draws);
    let z = -6300;
    host.target = () => fix(z);
    host.needed = () => false;
    let time = 0;
    for (z of [-6300,-5474,-4950,-6300]) driver.tick(time += 250);
    host.needed = id => id === 'r16' && z <= -5100;
    for (z of [-4998,-5100,-5215,-5700,-6400,-5700,-5100,-4998]) {
      follow(fix(z));
      driver.tick(time += 250);
    }
    follow(null);
    z = -4200;
    driver.tick(time += 250);
    expect(host.unmount).not.toHaveBeenCalled();
    expect(ledger.total()).toEqual(ticket);
    z = -4199;
    driver.tick(time += 250);
    expect(host.unmount).toHaveBeenCalledWith('r16',true);
    bridge.dispose();
  });

  it.each(['east-s1','east-s2'])('gives retained R16 back for a still-wanted refused %s', async id => {
    const {bridge,driver,host,ledger,crossing} = approach();
    bridge.move(1300,-4950,false);
    host.target = () => fix(-4950);
    host.needed = key => key === id;
    const mounted = new Map([['r16',{group:new Group()}]]);
    host.mounted = () => mounted;
    ledger.charge('shared',cost(40*2**20));
    await driver.section('r16',async()=>true,'dropped');
    const build = vi.fn(async()=>true);
    await expect(driver.section(id,build,'dropped')).rejects.toBe('dropped');
    host.needed = () => false;
    driver.tick(0);
    expect(host.unmount).not.toHaveBeenCalled();
    host.needed = key => key === id;
    driver.tick(250);
    expect(host.unmount).toHaveBeenCalledWith('r16',true);
    expect(driver.permits('r16')).toBe(true);
    mounted.clear();
    driver.leave('r16');
    driver.tick(500);
    expect(crossing.retry).toHaveBeenCalledOnce();
    await driver.section(id,build,'dropped');
    expect(build).toHaveBeenCalledOnce();
    bridge.dispose();
  });

  it('ignores a 20 m back-step on a northbound train', () => {
    const {bridge,follow} = approach();
    for (const z of [-6600,-6700,-6680,-6710]) {
      follow(fix(z));
      expect(bridge.yielding).toBe(true);
    }
    bridge.dispose();
  });

  it('keeps the original High yield until the camera crosses', () => {
    const {bridge,follow} = approach(false);
    follow(fix(-6900)); follow(fix(-6670));
    expect(bridge.yielding).toBe(true);
    bridge.move(1000,-6490,false);
    expect(bridge.yielding).toBe(false);
    bridge.dispose();
  });

  it('measures live corrections from the furthest south fix across the admission boundary', () => {
    const {bridge,follow} = approach();
    follow(fix(-6850)); follow(fix(-6800));
    follow(fix(-6825)); follow(fix(-6850));
    expect(bridge.yielding).toBe(false);
    follow(fix(-6851));
    expect(bridge.yielding).toBe(true);
    bridge.dispose();
  });

  it('admits the seek 300 m early and retains a fast mount across a cover wait and handover', async () => {
    const {bridge,driver,host,follow} = approach();
    follow(fix(-6900)); follow(fix(-6801));
    expect(bridge.yielding).toBe(true);
    follow(fix(-6800));
    expect(bridge.yielding).toBe(false);
    await driver.section('r16',async()=>true,'dropped');
    follow(fix(-6670)); driver.tick(0);
    follow(fix(-6670)); driver.tick(5000);
    follow(fix(-6490)); driver.tick(5200);
    bridge.move(1000,-6490,false);
    follow(null); driver.tick(5400);
    expect(host.unmount).not.toHaveBeenCalled();
    bridge.dispose();
  });

  it.each([null,fix(-6721),fix(-6660,1801),fix(-6660,1000,'other')])(
    'restores stationary detail on Stop, reversal, east departure or trip change (%j)', async next => {
      const {bridge,driver,host,follow,select} = approach();
      follow(fix(-6770)); follow(fix(-6670));
      expect(bridge.yielding).toBe(false);
      await driver.section('r16',async()=>follow(next),'dropped');
      expect(bridge.yielding).toBe(true);
      driver.tick(0);
      expect(host.unmount).toHaveBeenCalledWith('r16',true);
      driver.leave('r16');
      expect(select).toHaveBeenCalledTimes(2);
      expect(select).toHaveBeenLastCalledWith(1000,-6670,false,expect.any(AbortSignal));
      bridge.dispose();
    });

  it.each(['east-s1','east-s2'])('defers incidental %s before the handover, including queued and mounted rows', id => {
    const {bridge,driver,host,follow,crossing} = approach();
    host.mounted = () => new Map([[id,{group:new Group()}]]);
    host.needed = () => true;
    const west = fix(-7030,1790);
    follow(fix(-7101,1810)); follow(fix(-7080,1800));
    expect(driver.mayBuildEast(id,west)).toBe(true);
    follow(west);
    expect(bridge.yielding).toBe(true); // retain Buckhead until the last 300 m
    expect(driver.mayBuildEast(id,west)).toBe(false);
    expect(driver.mayBuildEast(id,west,0,false)).toBe(false);
    host.canUnmount = () => false;
    driver.tick(0);
    expect(host.unmount).not.toHaveBeenCalled();
    host.canUnmount = () => true;
    driver.tick(250);
    expect(host.unmount).toHaveBeenCalledWith(id,true);
    const east = fix(-6100,2000);
    host.standsOn = (key,p=host.target!()) => key === id && p.x > 1800;
    crossing.pending = () => east;
    expect(driver.mayBuildEast(id,east)).toBe(true);
    expect(driver.permits(id)).toBe(false);
    crossing.pending = () => undefined;
    host.target = () => east;
    expect(driver.mayBuildEast(id,west)).toBe(true);
    host.target = () => west;
    follow(null);
    expect(driver.mayBuildEast(id,west)).toBe(true);
    bridge.dispose();
  });

  it('keeps strip detail on stationary and northbound views and on the S1 side', () => {
    const {bridge,follow,select} = approach();
    for (const point of [null,fix(-6670),fix(-6670),fix(-6680),fix(-6650,1850)]) {
      follow(point);
      expect(bridge.yielding).toBe(true);
    }
    expect(select).toHaveBeenCalledTimes(1);
    bridge.dispose();
  });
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

// The strip's near squares carry GA 400's bridges beside the join, so they may never be up with the old R16 board.
it('never holds the near squares and R16 together, in either direction', async () => {
  vi.useFakeTimers();
  try {
    const {host,ledger,crossing} = scene();
    const near = cost(4*2**20,30_000), seen: string[] = [];
    const watch = () => seen.push(`${ledger.charged('near/r16')?'r16':''}+${ledger.total().triangles % 100_000 === 30_000?'near':''}`);
    const select = vi.fn(async () => ledger.replace('children',near,near,
      async () => { watch(); return { value:undefined, attach: watch, dispose(){} }; }));
    const runtime = {selection:ledger,select,dispose:()=>ledger.dispose()} as unknown as StripRuntime;
    const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},vi.fn());
    const driver = new (bridge.driverClass(crossing))(host);
    // North: R16 is still up when the camera reaches the join.
    await driver.section('r16',async()=>watch(),'dropped');
    bridge.move(2000,-6900,false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(select).not.toHaveBeenCalled();
    driver.leave('r16');
    await vi.advanceTimersByTimeAsync(200);
    expect(select).toHaveBeenCalledTimes(1);
    expect(ledger.total()).toEqual(near);
    // South: the near squares go before R16 is charged.
    await driver.section('r16',async()=>watch(),'dropped');
    expect(seen).toEqual(['r16+','+near','+near','r16+']);
    bridge.dispose();
  } finally { vi.useRealTimers(); }
});

it('does not turn recovered detail into a new R16 request while capacity is unchanged', async () => {
  const {host,ledger,crossing} = scene();
  const select = vi.fn(async () => ledger.replace('children',cost(4*2**20),cost(2*2**20),
    async () => ({ value:undefined, attach(){}, dispose(){} })));
  const runtime = {selection:ledger,select,dispose:()=>ledger.dispose()} as unknown as StripRuntime;
  const bridge = new Bridge(runtime,new Group(),[],[-1000,-11300,3500,-6500],{value:0},vi.fn());
  const driver = new (bridge.driverClass(crossing))(host);
  ledger.charge('other',cost(46*2**20));
  bridge.move(200,-9300,false);
  await select.mock.results[0].value;
  const build = vi.fn(async()=>1);
  await expect(driver.section('r16',build,'dropped')).rejects.toBe('dropped');
  driver.tick(0); // restarted reader
  await select.mock.results[1].value;
  for (let t = 200; t <= 1200; t += 200) {
    driver.tick(t);
    // The mosaic can also ask directly, even without a retry callback.
    await expect(driver.section('r16',build,'dropped')).rejects.toBe('dropped');
  }
  expect(crossing.retry).not.toHaveBeenCalled();
  expect(select).toHaveBeenCalledTimes(2);
  expect(build).not.toHaveBeenCalled();
  ledger.release('other');
  driver.tick(1500);
  driver.tick(1800);
  expect(crossing.retry).toHaveBeenCalledTimes(1);
  await driver.section('r16',build,'dropped');
  expect(build).toHaveBeenCalledTimes(1);
  bridge.dispose();
});

it('counts a cancelled detail reader until it drains, then allows R16 again', async () => {
  const {ledger,crossing,d} = scene();
  ledger.charge('shared',cost(44*2**20));
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const job = ledger.replace('children',cost(2*2**20),cost(1),async () => {
    await pending;
    return { value:undefined, attach(){}, dispose(){} };
  });
  crossing.reclaim = () => ledger.release('children');
  await expect(d.section('r16',async()=>1,'dropped')).rejects.toBe('dropped');
  await expect(job).rejects.toMatchObject({name:'AbortError'});
  d.tick(0);
  expect(crossing.retry).not.toHaveBeenCalled();
  finish();
  await vi.waitFor(()=>expect(ledger.total().bytes).toBe(44*2**20));
  d.tick(250);
  expect(crossing.retry).toHaveBeenCalledTimes(1);
});

it('wets the atlas, shared masses and incoming child paint until release', () => {
  const wet = new WetMaterials();
  const bridge = new Bridge({ dispose() {} } as StripRuntime, new Group(), [], [-1000,-11300,3500,-6500],
    { value: 0 }, vi.fn(), wet);
  const [atlas, masses, first, next] = Array.from({ length: 4 }, () => new MeshLambertMaterial());
  wet.register(new Group().add(new Mesh(undefined, atlas), new Mesh(undefined, masses)));
  bridge.setWet(.75);
  wet.register(new Group().add(new Mesh(undefined, masses), new Mesh(undefined, first)));
  expect([atlas, masses, first].map(m => m.color.r)).toEqual([.775, .775, .775]);
  first.dispose();
  bridge.setWet(1);
  wet.register(new Group().add(new Mesh(undefined, next)));
  expect([atlas, masses, first, next].map(m => m.color.r)).toEqual([.7, .7, .775, .7]);
  bridge.setWet(0);
  expect([atlas, masses, first, next].map(m => m.color.r)).toEqual([1, 1, .775, 1]);
  bridge.dispose();
});

it('waits for actual backed release before staging and reopens admission afterwards',async()=>{
  const {d,ledger,host,crossing}=scene();
  ledger.charge('near/east-s1',cost(20*2**20));
  const peak=cost(80*2**20);
  const ready=d.makeRoom(peak,new AbortController().signal);
  expect(host.unmount).toHaveBeenCalledWith('east-s1',true);
  expect(d.permits('east-s1')).toBe(true);
  expect(ledger.fits(peak)).toBe(false);
  await expect(d.section('r16',async()=>1,'busy')).rejects.toBe('busy');
  d.leave('east-s1');
  await ready;
  expect(ledger.fits(peak)).toBe(true);
  d.finishOpening();
  expect(crossing.retry).toHaveBeenCalledOnce();
  await expect(d.section('r16',async()=>1,'busy')).resolves.toBe(1);
});

it('never evicts unbacked ground to make room for cover',async()=>{
  const {d,ledger,host}=scene();
  host.canUnmount=()=>false;
  ledger.charge('near/east-s1',cost(20*2**20));
  await expect(d.makeRoom(cost(80*2**20),new AbortController().signal)).rejects.toThrow('budget');
  expect(host.unmount).not.toHaveBeenCalled();
  d.finishOpening();
  expect(ledger.charged('near/east-s1')).toBe(true);
});

it('waits for off-target S2, then releases outgoing detail for a committed S2 even on an unchanged ledger',async()=>{
  const {d,host,crossing,ledger}=scene();
  host.boards = [...host.boards,{id:'east-s2',bounds:{minX:1800,maxX:3500,minZ:-5700,maxZ:-4900},floor:'white'}];
  host.standsOn=(id,p)=>id==='east-s2' && !!p && p.z>=-5700;
  const dispose=vi.fn();
  ledger.charge('shared',cost(1,1_000_000));
  const detail=cost(1,80_000);
  await ledger.replace('children',detail,detail,async()=>({value:1,attach(){},dispose}));
  crossing.reclaim=()=>ledger.release('children');
  const build=vi.fn(async()=>1);
  await expect(d.section('east-s2',build,'wait')).rejects.toBe('wait');
  expect(dispose).not.toHaveBeenCalled();
  expect(build).not.toHaveBeenCalled();
  crossing.pending=()=>({x:2000,z:-5300});
  await d.section('east-s2',build,'wait');
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(build).toHaveBeenCalledTimes(1);
  expect(ledger.total().triangles).toBe(1_470_000);
});

it('uses the verified S1 price only for free Low construction with current ground',async()=>{
  const page={search:''};
  vi.stubGlobal('location',page);
  try {
    const {host,ledger,crossing}=scene();
    const d=new Driver(host,crossing,ledger,s1Triangles);
    const s1=()=>d.section('east-s1',async()=>ledger.total().triangles,'dropped');
    expect(await s1()).toBe(s1Triangles);
    d.leave('east-s1');
    page.search='?ground=old';
    expect(await s1()).toBe(470000);
    d.leave('east-s1');
    page.search='';
    const mounted=host.mounted;
    host.mounted=()=>new Map([['r16',{group:new Group()}]]);
    expect(await s1()).toBe(470000);
    d.leave('east-s1');
    host.mounted=mounted;
    await d.section('r16',async()=>expect(await s1()).toBe(800000+470000),'dropped');
  } finally { vi.unstubAllGlobals(); }
});

it.each([
  [false,'',53],[true,'?ground=old',53],[true,'?perf&pack=off',53],[true,'',50],
] as const)('prices R16 with verified=%s and search %s',async(verified,search,mib)=>{
  const {host,crossing,ledger}=scene();
  vi.stubGlobal('location',{search});
  try {
    const driver = new Driver(host,crossing,ledger,undefined,verified);
    await driver.section('r16',async()=>{
      expect(ledger.total()).toEqual(cost(mib===50 ? r16Peak.bytes : mib*2**20,mib===50 ? r16Peak.triangles : 800000,110));
    },'dropped');
  } finally { vi.unstubAllGlobals(); }
});

it('keeps rain off a landmark that lights with the buildings\' shader', () => {
  const night = { value: 0 }, wet = new WetMaterials(), [masses, windows] = buildingMaterials(night);
  wet.register(new Group().add(new Mesh(undefined, masses)));
  const spec: StripLandmarkSpec = { id: 'test', origin: [0,0,0], turn: 0, enter: 1, leave: 2, farCost: cost(0), nearCost: cost(0),
    build: () => ({ lit: [], geometry: new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(9), 3)).setAttribute('color', new BufferAttribute(new Float32Array(9), 3))
      .setAttribute('aStyle', new BufferAttribute(new Int8Array(3), 1)).setAttribute('aBase', new BufferAttribute(new Int8Array(3), 1)) }) };
  const landmark = new StripLandmark(spec, night, new Selection('low'), null, undefined, windows);
  const camera = new PerspectiveCamera(), drawn = () => {
    camera.position.set(0, 100, 0);
    landmark.update(camera);
    return (landmark.children[0] as Mesh).material as MeshLambertMaterial;
  };
  wet.setWet(1);
  const day = drawn();
  night.value = 1 / 64; // the first step after dusk
  expect(drawn()).toBe(windows);
  expect([masses, day, windows].map(m => m.color.r)).toEqual([.7, 1, 1]);
  // One program for both: the same hook and the same settings.
  expect(windows.customProgramCacheKey()).toBe(masses.customProgramCacheKey());
  expect([windows.side, windows.vertexColors, windows.clippingPlanes]).toEqual([masses.side, masses.vertexColors, masses.clippingPlanes]);
  landmark.dispose();
  // And City hands landmarks the dry copy, not the one it gives the buildings.
  vi.stubGlobal('__CITY_STRIP_TEST__', false);
  const bridge = dormant({ schema: 2, look: {}, strip: {} } as Pin, [-1000,-11300,3500,-6500], 'low');
  vi.unstubAllGlobals();
  const held = bridge as unknown as { windows: MeshLambertMaterial; runtime: { host: { masses: MeshLambertMaterial } } };
  expect(held.windows).toBeInstanceOf(MeshLambertMaterial);
  expect(held.windows).not.toBe(held.runtime.host.masses);
  bridge.dispose();
});


it('blends orbit height at four-way road seams independently of the two chosen children',()=>{
  const rows = [0,1,2,3].map(i=>{
    const x=i%2*800, z=Math.floor(i/2)*800;
    return {key:String(i),coverage:[x,z,x+800,z+800],y:i*10} as Row;
  });
  const runtime = {atlas:{road:{}},selection:{tier:'low'}} as unknown as StripRuntime;
  const bridge = new Bridge(runtime,new Group(),rows,[0,0,1600,1600],{value:0},()=>{});
  expect(bridge.height(800,800)).toBeCloseTo(15);
  expect(Math.abs(bridge.height(801,801)!-bridge.height(799,799)!)).toBeLessThan(.3);
  expect(bridge.height(400,400)).toBe(0);
  expect(bridge.height(1200,1200)).toBe(30);
  expect(bridge.height(400,1600)).toBeUndefined();
});

it('lends Low car triangles to the spring S1 reversal and restores them on release or abort',async()=>{
  const {host,ledger,crossing}=scene();
  vi.stubGlobal('location',{search:''});
  try {
    const driver=new Driver(host,crossing,ledger,s1Triangles);
    expect(ledger.charge('near/east-s2',cost(68_082_032,1_156_687,135))).toBe(true);
    expect(reserveStreet(ledger,true)).toBe(true);
    const full=ledger.total();
    const check=()=>{
      expect(ledger.reservedTriangles('street')).toBe(400);
      expect(ledger.total()).toEqual(cost(89_053_552+308_505,1_494_880,193));
    };
    await expect(driver.section('east-s1',async()=>{check();throw Error('cancel');},null)).rejects.toThrow('cancel');
    expect(ledger.total()).toEqual(full);
    await driver.section('east-s1',async()=>check(),null);
    check();
    driver.leave('east-s1');
    expect(ledger.total()).toEqual(full);
  } finally { vi.unstubAllGlobals(); }
});

it('allows a smaller background row after 15 seconds when the camera row cannot make room', async () => {
  const {host,crossing,ledger,east} = scene();
  host.mounted = () => new Map();
  crossing.pending = () => undefined;
  host.canUnmount = () => false;
  // The camera row fits in isolation, but an in-flight charge leaves room for
  // the verified S1 peak only. Put the camera in S2 so its full peak is used.
  host.boards = [...host.boards, {id:'east-s2',
    bounds:{minX:1800,maxX:3500,minZ:-5700,maxZ:-4900},floor:'white'}];
  host.eastRows = ['east-s1','east-s2'];
  host.standsOn = id => id === 'east-s2';
  host.target = () => ({...east,z:-5300});
  ledger.charge('shared',cost(55_000_000,1_080_000,104));
  const driver = new Driver(host,crossing,ledger,337793);
  vi.stubGlobal('location',{search:''});
  try {
    const build = vi.fn(async () => true);
    await expect(driver.section('east-s2',build,'dropped')).rejects.toBe('dropped');
    driver.tick(0);
    driver.tick(14_800);
    await expect(driver.section('east-s1',build,'dropped')).rejects.toBe('dropped');
    driver.tick(15_000);
    await expect(driver.section('east-s1',build,'dropped')).resolves.toBe(true);
    const retries = vi.mocked(crossing.retry).mock.calls.length;
    ledger.release('shared');
    driver.tick(15_200);
    expect(crossing.retry).toHaveBeenCalledTimes(retries+1);
    await expect(driver.section('east-s2',build,'dropped')).resolves.toBe(true);
  } finally { vi.unstubAllGlobals(); }
});

it('does not remount R16 and S1 during a slow pan along their shared edge', async () => {
  const {host,crossing,ledger,east,west} = scene();
  const target = {...west};
  const mounted = new Map([['r16',{group:new Group()}]]);
  const loads: string[] = [];
  host.target = () => target;
  host.camera.position.set(1800,4200,-6100);
  host.mounted = () => mounted;
  host.standsOn = (id,p=target) => id === (p.x < 1800 ? 'r16' : 'east-s1');
  crossing.pending = () => undefined;
  crossing.ready = () => true;
  host.unmount = id => {
    if (!driver.permits(id)) return;
    mounted.delete(id);
    driver.leave(id);
  };
  ledger.charge('pinned', cost(50_605_397,672_684,104));
  ledger.charge('near/r16', cost(50_603_044,676_315,95));
  const driver = new Driver(host,crossing,ledger,337793,true);
  vi.stubGlobal('location',{search:''});
  try {
    const visit = async (x:number,t:number) => {
      target.x = x;
      target.z = east.z + t/250;
      const id = x < 1800 ? 'r16' : 'east-s1';
      const mount = async () => {
        if (mounted.has(id)) return;
        await driver.section(id,async () => {
          mounted.set(id,{group:new Group()});
          loads.push(id);
        },'dropped').catch(error => { if (error !== 'dropped') throw error; });
      };
      await mount();
      driver.tick(t);
      await mount();
    };
    await visit(1841,0);
    for (let i=1;i<=10;i++) await visit(i%2 ? 1797 : 1803,i*250);
    expect(loads).toEqual(['east-s1']);
  } finally { vi.unstubAllGlobals(); }
});

it('skips the protected R16 while a different row can yield for the camera', async () => {
  const {driver,host,crossing,target,mounted,ledger} = eastSeam(100_000,'east-s2','east-s3',-4900);
  host.boards = [{id:'r16',bounds:{minX:-1000,maxX:1800,minZ:-6500,maxZ:-5700},floor:'white'},...host.boards];
  mounted.set('r16',{group:new Group()});
  ledger.charge('near/r16', cost(50_603_044,300_000,95));
  // The rail eligibility callback declines R16 before any fade is scheduled.
  host.canUnmount = id => id !== 'r16';
  crossing.following = () => true;
  target.z = -4850;
  await expect(driver.section('east-s3',async()=>true,'dropped')).rejects.toBe('dropped');
  driver.tick(0);
  expect(host.unmount).toHaveBeenCalledExactlyOnceWith('east-s2',true);
  mounted.delete('east-s2');
  driver.leave('east-s2');
  await expect(driver.section('east-s3',async()=>true,'dropped')).resolves.toBe(true);
  expect(mounted.has('r16')).toBe(true);
});

it.each([1,2,3,4,5,6,7])('bounds a blocked full-board claim at the S%i centre', async row => {
  const {host,crossing,ledger} = scene();
  const id = 'east-s'+row;
  host.boards = [...host.boards.filter(board=>board.id!==id),{
    id, bounds:{minX:1800,maxX:3500,minZ:0,maxZ:800}, floor:'white',
  }];
  host.target = () => ({x:2300,z:400});
  host.standsOn = board => board === id;
  host.mounted = () => new Map([['r16',{group:new Group()}]]);
  host.canUnmount = () => false;
  crossing.pending = () => undefined;
  crossing.following = () => true;
  // R91 fixed strip plus resident R16 from the full-board July ledger.
  ledger.charge('pinned',cost(50_605_397,672_684,104));
  ledger.charge('near/r16',cost(50_603_044,676_315,95));
  const driver = new Driver(host,crossing,ledger);
  await expect(driver.section(id,async()=>true,'dropped')).rejects.toBe('dropped');
  driver.tick(0);
  driver.tick(14_800);
  expect(driver.cameraClaim).toBe(id);
  driver.tick(15_000);
  expect(driver.cameraClaim).toBeUndefined();
  expect(host.unmount).not.toHaveBeenCalled();
});

it('bounds a refusal that first appears when the built row reports its measured size', async () => {
  const {host,crossing,ledger} = scene();
  host.mounted = () => new Map();
  crossing.pending = () => undefined;
  host.standsOn = id => id === 'east-s1';
  host.canUnmount = () => false;
  ledger.charge('shared',cost(55_000_000,1_020_000,104));
  const driver = new Driver(host,crossing,ledger);
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(new Uint16Array(490_000*3),1));
  const group = new Group();
  const mesh = new Mesh(geometry);
  group.add(mesh);
  try {
    await expect(driver.section('east-s1',async()=>{
      driver.validate(new Map([['east-s1',{group}]]),'dropped');
    },'dropped')).rejects.toBe('dropped');
    driver.tick(0);
    driver.tick(14_800);
    expect(driver.cameraClaim).toBe('east-s1');
    driver.tick(15_000);
    expect(driver.cameraClaim).toBeUndefined();
  } finally {
    geometry.dispose();
    if (!Array.isArray(mesh.material)) mesh.material.dispose();
  }
});

it('waits for occupied R16 to clear before making room for the strip', async () => {
  const {d,host,crossing,ledger} = scene();
  let occupied = true;
  host.mounted = () => new Map([['r16',{group:new Group()}]]);
  host.canUnmount = () => !occupied;
  Object.assign(crossing,{waitingForRail:()=>occupied});
  ledger.charge('near/r16',cost(51_914_768));
  host.unmount = vi.fn(id => d.leave(id));
  vi.useFakeTimers();
  try {
    const result = expect(d.makeRoom(cost(52_000_000),new AbortController().signal)).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(14_900);
    expect(host.unmount).not.toHaveBeenCalled();
    occupied = false;
    await vi.advanceTimersByTimeAsync(50);
    await result;
    expect(host.unmount).toHaveBeenCalledExactlyOnceWith('r16',true);
  } finally { vi.useRealTimers(); }
});

it('times out when a paused train holds R16 and retries after the train clears', async () => {
  const {d,host,crossing,ledger} = scene();
  let occupied = true;
  host.mounted = () => new Map([['r16',{group:new Group()}]]);
  host.canUnmount = () => !occupied;
  crossing.waitingForRail = () => occupied;
  ledger.charge('near/r16',cost(51_914_768));
  host.unmount = vi.fn(id => d.leave(id));
  const note = vi.fn(), publish = vi.fn();
  const opening = new StripOpening({
    ready:false, mask:[-1000,-11300,3500,-6500],
    prepare:()=>d.makeRoom(cost(52_000_000),new AbortController().signal).finally(()=>d.finishOpening()),
  },note,publish);
  vi.useFakeTimers();
  try {
    const start = opening.start();
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(start).resolves.toBe(false);
    expect(note).toHaveBeenCalledWith(expect.stringContaining('Buckhead couldn’t load'));
    expect(host.unmount).not.toHaveBeenCalled();
    await expect(d.section('east-s1',async()=>true,'dropped')).resolves.toBe(true);
    ledger.release('near/east-s1');
    occupied = false;
    await expect(opening.retry()).resolves.toBe(true);
    expect(host.unmount).toHaveBeenCalledExactlyOnceWith('r16',true);
    expect(publish).toHaveBeenCalledOnce();
  } finally { vi.useRealTimers(); }
});

it('keeps R16 under a clamped camera and yields after the camera reaches S1', async () => {
  const {d,host,crossing,east,west,ledger} = scene();
  let target = west;
  host.target = () => target;
  host.standsOn = (id, p = target) => id === (p.x < 1800 ? 'r16' : 'east-s1');
  host.mounted = () => new Map([['r16',{group:new Group()}]]);
  crossing.pending = () => east;
  d.tick(0);
  expect(host.unmount).not.toHaveBeenCalled();
  expect(d.permits('r16')).toBe(false);
  target = east;
  ledger.charge('pinned',cost(50_605_397,672_684,104));
  ledger.charge('near/r16',cost(50_603_044,676_315,95));
  await expect(d.section('east-s1',async()=>true,'dropped')).rejects.toBe('dropped');
  d.tick(250);
  expect(host.unmount).toHaveBeenCalledExactlyOnceWith('r16',true);
  expect(d.permits('r16')).toBe(true);
  target = west;
  crossing.pending = () => undefined;
  expect(d.permits('r16')).toBe(false);
});

it.each(['clears','paused','camera leaves'])('handles rail clearance after the opening deadline when %s', async scenario => {
  const {d,host,crossing,ledger} = scene();
  let occupied = true;
  host.mounted = () => new Map([['r16',{group:new Group()}]]);
  host.canUnmount = () => !occupied;
  crossing.waitingForRail = () => occupied;
  ledger.charge('near/r16',cost(51_914_768));
  host.unmount = vi.fn(id => d.leave(id));
  const note = vi.fn(), publish = vi.fn();
  const opener = {
    ready:false, mask:[-1000,-11300,3500,-6500] as [number,number,number,number],
    prepare:vi.fn(async()=>{
      try {
        await d.makeRoom(cost(52_000_000),new AbortController().signal);
        opener.ready = true;
      } finally { d.finishOpening(); }
    }),
  };
  const opening = new StripOpening(opener,note,publish,undefined,()=>d.waitingForRail);
  vi.useFakeTimers();
  try {
    opening.reveal();
    opening.approach(-6100);
    const attempt = opening.start();
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(attempt).resolves.toBe(false);
    expect(note).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Buckhead couldn’t load'));
    if (scenario === 'camera leaves') opening.approach(-2000);
    occupied = scenario === 'paused';
    for (let i=0; i<3; i++) opening.approach(-6100);
    await vi.advanceTimersByTimeAsync(100);
    if (scenario === 'clears') {
      expect(publish).toHaveBeenCalledOnce();
      expect(opener.prepare).toHaveBeenCalledTimes(2);
      expect(note).toHaveBeenLastCalledWith(null);
    } else {
      expect(publish).not.toHaveBeenCalled();
      expect(opener.prepare).toHaveBeenCalledOnce();
    }
  } finally { vi.useRealTimers(); }
});
