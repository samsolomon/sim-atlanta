import { FollowHold } from '../follow-hold';
import { VehicleFollow } from '../vehicle-follow';
import { expect, it, vi } from 'vitest';
import { brookwoodPreset, insideR16, StripOpening } from './opening';

function fixture(owner?:AbortSignal) {
  const note = vi.fn(), publish = vi.fn();
  let release!:()=>void;
  const host = { mask:[-1000,-11300,3500,-6500] as [number,number,number,number], ready:false,
    prepare:vi.fn(async()=>{
      await new Promise<void>(resolve=>{ release = resolve; });
      host.ready = true;
    }) };
  const gate = new StripOpening(host,note,publish,owner);
  return {gate,host,note,publish,finish:()=>release()};
}
const backing = { active:true, ready:false, unavailable:false, bounds:{ minX:-1000, maxX:1800, minZ:-6500, maxZ:-5700 } };
const north = {x:200,z:-9300};

it('does no background work until revealed and within 3 km, then never replays a drag',async()=>{
  const {host,gate,publish,finish} = fixture();
  gate.approach(-6100);
  gate.reveal();
  gate.approach(-3499);
  expect(host.prepare).not.toHaveBeenCalled();
  gate.approach(-3500);
  gate.approach(-6500);
  expect(host.prepare).toHaveBeenCalledTimes(1);
  finish();
  await gate.start();
  expect(publish).toHaveBeenCalledOnce();
});

it('keeps the same base download through Follow release and a round trip without replaying the camera', async()=>{
  const {gate,host,finish,publish} = fixture();
  const frame = vi.fn();
  gate.waitForBoard(frame);
  gate.visit(north.x,north.z);
  expect(gate.holdFollow(north)).toBe(true);
  expect(gate.holdFollow(north,false)).toBe(false);
  gate.visit(490,-3025);
  gate.visit(2880,-9372);
  expect(host.prepare).toHaveBeenCalledOnce();
  finish();
  expect(await gate.start()).toBe(true);
  expect(publish).toHaveBeenCalledOnce();
  expect(frame).not.toHaveBeenCalled();
  expect(gate.holdFollow(north)).toBe(false);
});

it('a full-board request starts immediately and only the latest lands after publication',async()=>{
  const {host,gate,publish,finish} = fixture();
  const old = vi.fn(), latest = vi.fn();
  expect(gate.waitForBoard(old)).toBe(true);
  expect(host.prepare).toHaveBeenCalledOnce();
  gate.waitForBoard(latest);
  expect(latest).not.toHaveBeenCalled();
  finish();
  await gate.start();
  expect(old).not.toHaveBeenCalled();
  expect(publish).toHaveBeenCalledBefore(latest);
  expect(host.prepare).toHaveBeenCalledOnce();
});

it.each(['gesture','dispose','south'])('drops stale intent on %s',async reason=>{
  const {gate,finish,publish} = fixture();
  const land = vi.fn();
  gate.waitForBoard(land);
  const pending = gate.start();
  if (reason==='gesture') gate.cancel();
  if (reason==='dispose') gate.dispose();
  if (reason==='south') gate.visit(200,-6400);
  finish();
  await pending;
  expect(land).not.toHaveBeenCalled();
  expect(publish).toHaveBeenCalledTimes(reason==='dispose'?0:1);
});

it('requires Retry after failure even on a stationary approach',async()=>{
  const {host,gate,note,finish} = fixture();
  host.prepare.mockRejectedValueOnce(Error('503'));
  gate.reveal();
  gate.visit(north.x,north.z);
  expect(await gate.start()).toBe(false);
  for(let i=0;i<10;i++)gate.approach(-6400);
  expect(note).toHaveBeenCalledOnce();
  expect(host.prepare).toHaveBeenCalledOnce();
  const pending=gate.retry();
  finish();
  expect(await pending).toBe(true);
  expect(host.prepare).toHaveBeenCalledTimes(2);
});

it.each(['503','410','budget'])('releases a followed train to the mounted edge after %s',async reason=>{
  const {host,gate} = fixture();
  const follow = new VehicleFollow();
  const train = {kind:'train',id:'gold',pathId:'north',tier:'scheduled'} as const;
  follow.start(train);
  const point = {x:1450,z:-6600};
  const fix = {...train,...point,cars:[point],hidden:null};
  follow.frame({...fix,z:-6400,cars:[{x:1450,z:-6400}]},p=>p.z>=-6500,0,false);
  expect(follow.phase).toBe('drawn');
  const frame = () => {
    if (!gate.holdFollow(fix)) follow.frame(fix,p=>p.z>=-6500,100,false);
  };
  host.prepare.mockRejectedValueOnce(Error(reason));
  frame();
  expect(follow.active).toBe(true);
  expect(await gate.start()).toBe(false);
  frame();
  expect(follow.phase).toBe('outside');
  expect(follow.active).toBe(false);
  expect(host.prepare).toHaveBeenCalledOnce();
});

it('frames the old board on failure and on repeat, then expands only on Retry',async()=>{
  const {host,gate,note,finish} = fixture();
  host.prepare.mockRejectedValueOnce(Error('503'));
  const frame = vi.fn(()=>host.ready);
  const board = () => { if (!gate.waitForBoard(frame)) frame(); };
  board();
  expect(await gate.start()).toBe(false);
  expect(frame.mock.results.map(r=>r.value)).toEqual([false]);
  board();
  expect(note).toHaveBeenCalledTimes(2);
  expect(frame.mock.results.map(r=>r.value)).toEqual([false,false]);
  const pending = gate.retry();
  finish();
  await pending;
  expect(frame.mock.results.map(r=>r.value)).toEqual([false,false,true]);
});

it('does not report a failed opening after the incoming City load is cancelled',async()=>{
  const owner = new AbortController();
  const {gate,host,note,publish} = fixture(owner.signal);
  const land = vi.fn();
  host.prepare.mockRejectedValueOnce(Error('aborted while loading the pair'));
  gate.waitForBoard(land);
  const pending = gate.start();
  owner.abort();
  expect(await pending).toBe(false);
  expect(note).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
  expect(land).not.toHaveBeenCalled();
});

it.each([
  [-6492, -6670], [-6509, -6327],
])('waits at z %i and eases toward z %i with the shared Follow clock', async (z, end) => {
  const { gate, host, finish } = fixture();
  const hold = new FollowHold(), follow = new VehicleFollow();
  const south = z < -6500;
  host.ready = south;
  const west = vi.fn(async () => {});
  const camera = { x:1425, z }, goal = { x:1425, z:end };
  const train = { kind:'train', id:'gold', pathId:'north', tier:'scheduled' } as const;
  follow.start(train);
  const sample = (t: number, point: typeof camera, westReady: boolean) => {
    if (gate.holdTrain(point, camera, { ...backing, ready:westReady, ensure:west }, hold, t, t)) return;
    const fix = { ...train, ...point, cars:[point], hidden:null };
    const preset = follow.framingRequested;
    const aim = follow.frame(fix, p => p.z < -6500 ? host.ready : westReady, t, false, camera);
    if (aim) return hold.frame(camera, aim, t, t, false, preset, follow);
  };
  expect(sample(0, camera, !south)).toEqual(camera);
  expect(sample(100, goal, !south)).toBeUndefined();
  expect(sample(5000, goal, !south)).toBeUndefined();
  expect(follow.active).toBe(true);
  expect(west).toHaveBeenCalledTimes(south ? 1 : 0);
  if (!south) {
    finish();
    await gate.start();
  }
  const next = sample(5100, goal, true)!;
  expect(next.z - z).toBeCloseTo(Math.sign(end - z) * .0456, 4);
  expect(follow.phase).toBe('drawn');
});

it('releases a failed strip at the mounted edge without a late camera move', async () => {
  const { gate, host } = fixture();
  const hold = new FollowHold();
  const camera = { x:1400, z:-6492 };
  host.prepare.mockRejectedValueOnce(Error('failed'));
  expect(gate.holdTrain(north, camera, { ...backing, ready:true }, hold, 0, 0)).toBe(true);
  expect(await gate.start()).toBe(false);
  expect(gate.holdTrain(north, camera, { ...backing, ready:true }, hold, 100, 100)).toBe(false);
  expect(camera.z).toBe(-6492);
});

it('requests the backing as soon as the southbound cab crosses, before the centre', () => {
  const { gate, host } = fixture();
  host.ready = true;
  const camera = { x:1400, z:-6509 };
  const train = { x:1400, z:-6550, aim:[{ x:1400, z:-6491 }] };
  const west = vi.fn(async () => {});
  expect(gate.holdTrain(train, camera, { ...backing, ensure:west }, new FollowHold(), 0, 0)).toBe(true);
  expect(west).toHaveBeenCalledOnce();
});

it.each([{x:565,z:-3965}, {x:1801,z:-6200}, {x:1400,z:-5700}])(
  'does not block a new Follow outside R16 at %o', lead => {
    const { gate, host } = fixture();
    host.ready = true;
    const ensure = vi.fn(async () => {});
    const camera = { x:1400, z:-8000 };
    expect(gate.holdTrain(lead, camera, { ...backing, ensure }, new FollowHold(), 0, 0)).toBe(false);
    expect(ensure).not.toHaveBeenCalled();
  });

it.each(['resident', 'failed backing', 'mounted Brookwood', 'off board', 'Stop'] as const)('hands back to ordinary Follow on %s', async reason => {
  const { gate, host } = fixture();
  host.ready = true;
  const camera = { x:1400, z:-6509 }, point = { x:1400, z:-5750 };
  const hold = new FollowHold(), ensure = vi.fn(async () => {});
  const west = { ...backing, ensure };
  expect(gate.holdTrain(point, camera, west, hold, 0, 0)).toBe(true);
  await Promise.resolve();
  west.ready = reason === 'resident';
  west.unavailable = reason === 'failed backing';
  west.active = reason !== 'Stop';
  const lead = reason === 'mounted Brookwood' ? { x:1400, z:-5691 }
    : reason === 'off board' ? { x:4000, z:-5750 } : point;
  // The centre can still be over missing R16 after the cab reaches Brookwood.
  expect(gate.holdTrain({ ...point, aim:[lead] }, camera, west, hold, 2000, 2000)).toBe(false);
  expect(ensure).toHaveBeenCalledOnce();
});

it.each(['Stop', 'off board'])('releases a pending northbound hold on %s', reason => {
  const { gate } = fixture();
  const camera = { x:1400, z:-6492 }, hold = new FollowHold();
  expect(gate.holdTrain(north, camera, backing, hold, 0, 0)).toBe(true);
  const point = reason === 'Stop' ? north : { ...north, z:-11400 };
  expect(gate.holdTrain(point, camera, { ...backing, active:reason !== 'Stop' }, hold, 100, 100)).toBe(false);
});

const gold = { kind:'train', id:'gold', pathId:'north', tier:'scheduled' } as const;
it('frames the visible Brookwood car once from downtown and preserves the arrival ramp', () => {
  const follow = new VehicleFollow(), hold = new FollowHold();
  const { gate } = fixture();
  const downtown = {x:490,z:-3025}, car = {x:870,z:-5690};
  const fix = { ...gold, x:865, z:-5670, cabBeyondStation:true, hidden:null,
    cars:[{x:875,z:-5704,shown:.1},car,{x:863,z:-5670}] };
  follow.start(gold);
  expect(gate.holdTrain(fix,downtown,backing,hold,0,0)).toBe(true);
  const preset = brookwoodPreset(fix, { minX:-1000,maxX:1800,minZ:-5700,maxZ:-5100 })!;
  expect(follow.frame(preset,p=>p.z>=-5700,0,true,downtown)).toEqual(car);
  expect(follow.phase).toBe('drawn');
  expect(follow.framingRequested).toBe(false);
  const next = hold.frame(car,{x:900,z:-5820},100,100,false,false,follow)!;
  expect(Math.hypot(next.x-car.x,next.z-car.z)).toBeCloseTo(.0456,4);
  expect(brookwoodPreset({...fix,cars:[]},backing.bounds)).toBeUndefined();
});

it('keeps a pending trip active over bare R16 after strip failure without moving to the timetable centre', async () => {
  const { gate,host } = fixture();
  const follow = new VehicleFollow(), hold = new FollowHold();
  follow.start(gold);
  const camera = {x:870,z:-5690};
  follow.frame({...gold,...camera,cars:[camera],hidden:null},()=>true,0,false,camera);
  const fix = {...gold,x:940,z:-5820,hidden:null,cars:[],cabBeyondStation:true};
  host.prepare.mockRejectedValueOnce(Error('offline'));
  expect(gate.holdTrain(fix,camera,backing,hold,100,100)).toBe(true);
  expect(await gate.start()).toBe(false);
  expect(gate.holdTrain(fix,camera,backing,hold,200,200)).toBe(false);
  const aim = follow.frame(fix,()=>true,200,false,camera)!; // mosaic.pending
  expect(hold.frame(camera,aim,200,200,insideR16(aim,backing.bounds),false,follow)).toBeUndefined();
  expect(follow.active).toBe(true);
  expect(insideR16({x:870,z:-5700},backing.bounds)).toBe(false);
  follow.frame(fix,()=>false,300,false,camera);
  expect(follow.phase).toBe('outside');
});

it.each([[-3900,0,-3925],[-8300,180,-8275]])('prepares the backing before a moving cab arrives from z %s without holding the camera', (z,heading,next)=>{
  const {gate,host}=fixture(), hold=new FollowHold(), ensure=vi.fn(async()=>{});
  gate.reveal();
  host.ready = heading === 180; // The southbound train starts on the published strip.
  const frame=(z:number,t:number)=>gate.holdTrain({id:'red',x:900,z,heading},{x:0,z:0},{...backing,ensure},hold,t,t);
  expect(frame(z,0)).toBe(false);
  expect(ensure).not.toHaveBeenCalled();
  expect(frame(next,1000)).toBe(false);
  expect(frame(next,1001)).toBe(false);
  expect(ensure).toHaveBeenCalledOnce();
  expect(host.prepare).toHaveBeenCalledTimes(heading === 180 ? 0 : 1);
});

it('does not speculate for a stopped Follow, receding train or unrelated trip',()=>{
  const {gate,host}=fixture(), hold=new FollowHold(), ensure=vi.fn(async()=>{});
  gate.reveal();
  const frames = [['a',-3900,true],['a',-3875,true],['b',-3920,true],['b',-5550,false]] as const;
  for(const [i,[id,z,active]] of frames.entries())
    gate.holdTrain({id,x:740,z,heading:0},north,{...backing,ensure,active},hold,i*1000,i*1000);
  expect(ensure).not.toHaveBeenCalled();
  expect(host.prepare).not.toHaveBeenCalled();
});

it('announces one second on paper once, regardless of prefetch time, then clears on publication', async () => {
  const {gate,note,finish} = fixture();
  const job = gate.start();
  gate.paperFrame(0,{x:490,z:-3025},false);
  gate.paperFrame(5000,north,false);
  gate.paperFrame(5999,north,false);
  expect(note).not.toHaveBeenCalled();
  for (const t of [6000,6016,9000]) gate.paperFrame(t,north,false);
  expect(note.mock.calls).toEqual([['Loading Buckhead...']]);
  expect(gate.loading).toBe(true);
  finish();
  await job;
  expect(note.mock.calls).toEqual([['Loading Buckhead...'],[null]]);
  expect(gate.loading).toBe(false);
});

it.each(['move','Follow','pause','dispose'])('clears a paper wait on %s without cancelling the download', async exit => {
  const {gate,note,host,finish} = fixture();
  const job = gate.start();
  gate.paperFrame(0,north,false);
  gate.paperFrame(1000,north,false);
  if (exit==='dispose') gate.dispose();
  else if (exit==='pause') gate.leavePaper();
  else gate.paperFrame(1100,exit==='move' ? {x:200,z:-6500} : north,exit==='Follow');
  expect(note.mock.calls).toEqual([['Loading Buckhead...'],[null]]);
  gate.paperFrame(5000,north,false);
  gate.paperFrame(5999,north,false);
  finish();
  await job;
  expect(note).toHaveBeenCalledTimes(2);
  expect(host.prepare).toHaveBeenCalledOnce();
});

it('replaces the paper wait directly with a retryable failure and restarts the delay on Retry', async () => {
  const {gate,note,host,finish} = fixture();
  host.prepare.mockRejectedValueOnce(Error('offline'));
  const job = gate.start();
  gate.paperFrame(0,north,false);
  gate.paperFrame(1000,north,false);
  await job;
  gate.paperFrame(2000,north,false);
  expect(note.mock.calls).toEqual([['Loading Buckhead...'],[expect.stringContaining('couldn’t load')]]);
  expect(gate.loading).toBe(false);
  const retry = gate.retry();
  gate.paperFrame(3000,north,false);
  expect(note).toHaveBeenCalledTimes(2);
  gate.paperFrame(4000,north,false);
  expect(note).toHaveBeenLastCalledWith('Loading Buckhead...');
  finish();
  await retry;
  expect(note).toHaveBeenLastCalledWith(null);
});

it('shows failure only after one automatic timeout retry and still allows manual Retry', async () => {
  const {gate,host,note,finish,publish} = fixture();
  const timeout = new DOMException('Strip deadline','TimeoutError');
  host.prepare.mockRejectedValueOnce(timeout).mockRejectedValueOnce(timeout);
  const frame = vi.fn();
  gate.waitForBoard(frame);
  expect(await gate.start()).toBe(false);
  expect(host.prepare).toHaveBeenCalledTimes(2);
  expect(note).toHaveBeenCalledOnce();
  expect(frame).toHaveBeenCalledOnce();
  expect(await gate.start()).toBe(false);
  expect(host.prepare).toHaveBeenCalledTimes(2);
  const pending = gate.retry();
  finish();
  expect(await pending).toBe(true);
  expect(publish).toHaveBeenCalledOnce();
});

it('does not publish or show failure when disposed during an automatic retry', async () => {
  const {gate,host,note,finish,publish} = fixture();
  host.prepare.mockRejectedValueOnce(new DOMException('Strip deadline','TimeoutError'));
  const pending = gate.start();
  await Promise.resolve();
  expect(host.prepare).toHaveBeenCalledTimes(2);
  gate.dispose();
  finish();
  expect(await pending).toBe(false);
  expect(note).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
});
