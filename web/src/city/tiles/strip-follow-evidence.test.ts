import { Group, MeshBasicMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import { FollowHold } from '../follow-hold';
import { VehicleFollow } from '../vehicle-follow';
import { Bridge } from './bridge';
import { StripOpening } from './opening';
import { StripRuntime } from './runtime';

it.each(['low','high'] as const)('releases Follow on %s when neither index fetch ever settles', async tier => {
  vi.useFakeTimers();
  const ref = {hash:'a'.repeat(64),bytes:1};
  const root = new Group(), masses = new MeshBasicMaterial();
  const get = vi.fn(() => new Promise<Response>(()=>{}));
  const runtime = new StripRuntime({schema:2,look:ref,strip:{...ref,hash:'b'.repeat(64)}},
    {root,masses,paint:vi.fn(),upload:vi.fn()},tier,get,undefined,undefined,true);
  const bridge = new Bridge(runtime,root,[],[-1000,-11300,3500,-6500],{value:0},()=>{});
  const note = vi.fn(), publish = vi.fn();
  const gate = new StripOpening(bridge,note,publish);
  const hold = new FollowHold(), follow = new VehicleFollow();
  const camera = {x:1410,z:-6492};
  const train = {kind:'train',id:'gold',tier:'scheduled',pathId:'north'} as const;
  const fix = {...train,x:1425,z:-6690,cars:[],hidden:null};
  follow.start(train);
  const waiting = (t:number) => gate.holdTrain(fix,camera,
    {active:follow.active,ready:true,unavailable:false},hold,t,t);
  try {
    expect(waiting(0)).toBe(true);
    expect(get).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(7999);
    expect(waiting(7999)).toBe(true);
    expect(note).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(waiting(8000)).toBe(false);
    expect(note).toHaveBeenCalledOnce();
    expect(publish).not.toHaveBeenCalled();
    follow.frame(fix,p=>p.z>=-6500,8000,false,camera);
    expect(follow.phase).toBe('outside');
    expect(follow.active).toBe(false);
    expect(get).toHaveBeenCalledTimes(2);
  } finally {
    gate.dispose(); bridge.dispose(); masses.dispose(); vi.useRealTimers();
  }
});
