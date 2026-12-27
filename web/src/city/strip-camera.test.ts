import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { VehicleFollow } from './vehicle-follow';
import { StripCamera } from './strip-camera';

function fixture() {
  const moves: boolean[] = [], refresh: number[] = [];
  const host = {
    ready: true,
    point: (x:number,z:number) => z < -6500 ? { x: Math.min(3000, x), z } : undefined,
    height: () => 4,
    selection: (x:number,z:number,far:boolean) => far ? '*' : String(Math.floor(x / 800)),
    move: (_x:number,_z:number,far:boolean) => moves.push(far),
    refresh: () => refresh.push(now),
  };
  const observer = new StripCamera(host), camera = new PerspectiveCamera(), target = new Vector3();
  let now = 0;
  function frame(x = 1000, z = -6900, distance = 1600) {
    now += 20;
    target.set(x, 0, z);
    camera.position.set(x, distance, z);
    observer.frame(now, target, camera);
  }
  return { host, observer, camera, frame, moves, refresh };
}

it('holds a drag at the existing edge until ready and resumes with only the next delta', () => {
  const { host, observer, frame, moves } = fixture();
  host.ready = false;
  let z = -6490;
  const drag = (dz:number) => {
    z = observer.point(1000, z + dz)?.z ?? Math.max(-6500, z + dz);
    frame(1000, z);
  };
  drag(-200); drag(-300);
  expect(z).toBe(-6500);
  expect(moves).toHaveLength(0);
  host.ready = true;
  drag(0);
  expect(z).toBe(-6500);
  drag(-10);
  expect(z).toBe(-6510);
  expect(observer.contains({x:3100,z})).toBe(false);
});
it('keeps the overview stable through a resting pinch', () => {
  const { frame, moves } = fixture();
  const pinch = (d:number) => frame(1000, -6900, d);
  pinch(2140); pinch(2250);
  for (let i = 0; i < 60; i++) { pinch(2160); pinch(2240); }
  pinch(2150); pinch(2200);
  expect(moves).toEqual([false, true, false]);
});
it('preserves the R16 join hysteresis and does not cancel every drag frame', () => {
  const { frame, moves } = fixture();
  for (const z of [-6480,-6501,-6519,-6520,-6501,-6500]) frame(1000,z);
  expect(moves).toHaveLength(3);
  frame(1700,-6500);
  expect(moves).toHaveLength(4);
});
it('refreshes lens changes without cancelling sharp work and flushes once after rest', () => {
  const { frame, camera, moves, refresh } = fixture();
  frame();
  for (let i = 0; i < 20; i++) { camera.zoom += .01; camera.updateProjectionMatrix(); frame(); }
  expect(refresh).toHaveLength(4);
  for (let i = 0; i < 20; i++) frame();
  expect(refresh).toHaveLength(5);
  expect(moves).toHaveLength(1);
});
it.each(['takeover','loss'])('hands the strip back after Follow %s', reason => {
  const { observer, frame, moves, refresh } = fixture();
  const f = new VehicleFollow();
  f.start({kind:'train',id:'a',tier:'scheduled'});
  const bounds = (p:{x:number;z:number}) => observer.contains(p);
  for (let i = 0; i < 3000; i++) {
    const p = {x:1000+i/10,z:-7300};
    const focus = f.frame({...p,id:'a',tier:'scheduled',cars:[p],hidden:null},bounds,i*20,false)!;
    frame(focus.x,focus.z);
  }
  expect(f.active).toBe(true);
  expect(moves).toHaveLength(1);
  expect(refresh.length).toBeGreaterThan(590);
  if (reason === 'takeover') f.stop();
  expect(f.frame(null,bounds,60000,true)).toBeUndefined();
  expect(f.active).toBe(false);
  frame(1700,-7300);
  expect(moves).toHaveLength(2);
});

it('replays only the latest explicit link once and cancels it on takeover', () => {
  const { observer, host } = fixture();
  host.ready = false;
  observer.remember(1000, -8200);
  expect(observer.takeLink()).toBeUndefined();
  observer.remember(1100, -8500);
  host.ready = true;
  expect(observer.takeLink()).toEqual({x:1100,z:-8500});
  expect(observer.takeLink()).toBeUndefined();
  host.ready = false;
  observer.remember(1100, -8500);
  observer.cancel();
  host.ready = true;
  expect(observer.takeLink()).toBeUndefined();
});

it('ignores orbit roundoff either side of an exact leaf boundary', () => {
  const { frame, moves } = fixture();
  frame(1600);
  frame(1599.9999999999998);
  expect(moves).toHaveLength(1);
});

it('does not toggle R16 while wobbling about the 20 metre entry',()=>{
  const {frame,moves}=fixture();
  frame(1000,-6490);
  frame(1000,-6519);
  expect(moves).toHaveLength(1);
  for(let i=0;i<30;i++){ frame(1000,-6521); frame(1000,-6519); }
  frame(1000,-6501);
  expect(moves).toHaveLength(2);
  frame(1000,-6500);
  expect(moves).toHaveLength(3);
});
