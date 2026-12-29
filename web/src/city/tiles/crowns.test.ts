import { expect, it, vi } from 'vitest';
import { farCrown, farCrownDay } from '../../landscape/far-crown';
import { cellRandom } from '../../vignette/geom';
import { layout } from './atlas';
import { circleRecords, CrownReplay, replayBytes } from './crowns';
import { Reader, type Row, type Strip } from './packets';

const west = { coverage: [-1000,-11300,-200,-10500], crowns: 1 } as Row;
const east = { coverage: [-200,-11300,600,-10500], crowns: 0 } as Row;
const strip = { rows: [west,east], overview: { crownOffset: 3, bytes: 9 } } as Strip;

function bundle() {
  const buffer = new ArrayBuffer(9), data = new DataView(buffer,3);
  data.setUint16(0,7995,true); // x = -200.5, crosses into the eastern leaf
  data.setUint16(2,4005,true);
  data.setUint8(4,63);
  return buffer;
}

it('owns just the six-byte tail and rejects a wrong owner, radius, shade or range', () => {
  const input = bundle(), data = circleRecords(strip,input);
  expect(data.buffer.byteLength).toBe(6);
  new Uint8Array(input).fill(0);
  expect(data.getUint16(0,true)).toBe(7995);
  for (const [at,value] of [[4,255],[7,0],[7,101],[8,1]]) {
    const bad = bundle();
    new Uint8Array(bad)[at] = value;
    expect(()=>circleRecords(strip,bad)).toThrow();
  }
  expect(()=>circleRecords(strip,bundle().slice(0,8))).toThrow();
  expect(()=>circleRecords(strip,new ArrayBuffer(10))).toThrow();
  expect(replayBytes(layout('mixed'),{...strip,overview:{...strip.overview,bytes:85179}})).toBeLessThan(1065182);
});

it('replays both sides of a cut at full radius and publishes only the latest pick', async () => {
  const fill = vi.fn(), arc = vi.fn(), putImageData = vi.fn(), publish = vi.fn();
  const noop = () => {};
  const ctx = { save:noop, restore:noop, beginPath:noop, rect:noop, clip:noop, setTransform:noop,
    moveTo:noop, arc, fill, getImageData:()=>({data:new Uint8ClampedArray(96*96*4)}), putImageData };
  const replay = new CrownReplay(layout('mixed'),ctx as unknown as CanvasRenderingContext2D,
    circleRecords(strip,bundle()),farCrownDay(195),publish);
  replay.add(west);
  replay.add(east);
  expect(arc).toHaveBeenCalledTimes(2);
  replay.setDay(farCrownDay(93));
  replay.setDay(farCrownDay(15));
  await vi.waitFor(()=>expect(publish).toHaveBeenCalledOnce());
  expect(putImageData).toHaveBeenCalledTimes(2);
  expect(arc).toHaveBeenCalledTimes(4);
  for (const args of arc.mock.calls) expect(args).toEqual([-200.5,-10899.5,6.3,0,2*Math.PI]);
  const winter = farCrown(cellRandom(-200.5,-10899.5),farCrownDay(15),0);
  expect(fill).toHaveBeenCalled();
  expect(ctx).toMatchObject({globalAlpha:winter.opacity});
  replay.setDay(farCrownDay(195));
  replay.dispose();
  await new Promise(resolve=>setTimeout(resolve,20));
  expect(publish).toHaveBeenCalledOnce();
});

it('keeps the records, indices and one decoded image on Low and preserves High RGB',()=>{
  const full = {...strip,overview:{...strip.overview,bytes:85179}};
  expect(replayBytes(layout('mixed'),full)).toBe(268632);
  expect(replayBytes(layout('uniform'),full)).toBe(268632);
  expect(replayBytes(layout('high'),full)).toBe(1317208);
});

it('leaves the last complete texture up through a failed reload and repaints the latest pick',async()=>{
  const noop=()=>{}, publish=vi.fn(), read=vi.fn();
  const ctx={save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,setTransform:noop,
    moveTo:noop,arc:noop,fill:noop,getImageData:read};
  let fail=true;
  const restore=vi.fn(async (row:Row,_signal:AbortSignal,_retry:boolean)=>{
    if(row===east && fail) throw Error('offline');
  });
  const replay=new CrownReplay(layout('mixed'),ctx as unknown as CanvasRenderingContext2D,
    circleRecords(strip,bundle()),195,publish,restore);
  replay.add(west);
  replay.add(east);
  replay.setDay(195);
  expect(restore).not.toHaveBeenCalled();
  replay.setDay(93);
  await vi.waitFor(()=>expect(restore).toHaveBeenCalledTimes(2));
  expect(publish).not.toHaveBeenCalled();
  fail=false;
  await vi.waitFor(()=>expect(publish).toHaveBeenCalledOnce());
  expect(restore.mock.calls[2]).toEqual([east,expect.any(AbortSignal),true]);
  expect(read).not.toHaveBeenCalled();
  replay.setDay(312);
  replay.setDay(195);
  await vi.waitFor(()=>expect(publish).toHaveBeenCalledTimes(2));
  replay.dispose();
  expect(restore.mock.calls[0][1].aborted).toBe(true);
});

it.each([404,410])('freezes the published season when the pinned paint returns %i',async status=>{
  const noop=()=>{}, publish=vi.fn();
  const ctx={save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,setTransform:noop,
    moveTo:noop,arc:noop,fill:noop};
  const get=vi.fn(async()=>new Response(null,{status}));
  const restore=vi.fn(async (_row:Row,signal:AbortSignal)=>{
    await new Reader(get).packet({hash:'0'.repeat(64),bytes:10,ext:'png'},signal);
  });
  const replay=new CrownReplay(layout('mixed'),ctx as unknown as CanvasRenderingContext2D,
    circleRecords(strip,bundle()),195,publish,restore);
  try {
    replay.add(west);
    replay.setDay(93);
    await vi.waitFor(()=>expect(restore.mock.calls[0]?.[1].aborted).toBe(true));
    replay.setDay(312);
    await new Promise(resolve=>setTimeout(resolve,350));
    expect(get).toHaveBeenCalledOnce();
    expect(publish).not.toHaveBeenCalled();
  } finally { replay.dispose(); }
});

it('restores only marked pixels on both junction charts when Low changes season', async () => {
  const noop = () => {};
  const arc = vi.fn(), putImageData = vi.fn(), publish = vi.fn(), reload = vi.fn(), rect = vi.fn();
  const ctx = {save:noop,restore:noop,beginPath:noop,rect,clip:noop,setTransform:noop,
    moveTo:noop,arc,fill:noop,getImageData:()=>({data:new Uint8ClampedArray(40*40*4)}),putImageData};
  const plan = layout('mixed',true);
  const replay = new CrownReplay(plan,ctx as unknown as CanvasRenderingContext2D,
    circleRecords(strip,bundle()),farCrownDay(195),publish,reload);
  replay.add(west,[-300,-10900,0]);
  replay.add(east,[-200,-10900,1]);
  expect(rect.mock.calls).toEqual([[0,576,40,40],[40,576,40,40]]);
  expect(arc).toHaveBeenCalledTimes(2);
  replay.setDay(farCrownDay(8));
  await vi.waitFor(()=>expect(publish).toHaveBeenCalledOnce());
  expect(putImageData).toHaveBeenCalledTimes(2);
  expect(arc).toHaveBeenCalledTimes(4);
  expect(reload).not.toHaveBeenCalled();
  replay.dispose();
});
