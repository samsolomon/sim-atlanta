import {expect,it,vi} from 'vitest';
import {Admission} from './admission.mjs';
import {handoff,omitted} from './handoff.mjs';

function setup(tier){
  const ledger=new Admission(tier),edge=handoff(ledger),high=tier==='high';
  const ticket=ledger.reserve({id:'near/r16',cost:{
    bytes:high?123731968:55574528,triangles:high?1600000:800000,draws:110
  }});
  return {ledger,edge,ticket};
}

it.each(['low','high'])('continues once after a late R16 release on %s without a timer',async tier=>{
  const {ledger,edge,ticket}=setup(tier);
  const first=ledger.reserve({id:'strip/a',cost:{bytes:1000,triangles:1,draws:2}});
  ledger.retain(first);
  const publish=vi.fn();
  const waiting=edge.wait('strip/b',performance.now()-4100).then(publish);
  ledger.retain(ticket);
  ledger.cancel(ticket);
  await Promise.resolve();
  expect(publish).not.toHaveBeenCalled();
  ledger.release('near/r16');
  ledger.release('near/r16');
  await waiting;
  expect(publish).toHaveBeenCalledExactlyOnceWith(true);
  expect(ledger.held.get('strip/a')).toBe(first);
});

it('cancels an obsolete wait and resumes the latest on pending withdrawal',async()=>{
  const {edge,ledger,ticket}=setup('low');
  const old=edge.wait('strip/a',0);
  edge.move(-6800,-6500);
  const next=edge.wait('strip/b',0);
  ledger.cancel(ticket);
  expect(await old).toBe(false);
  expect(await next).toBe(true);
});

it('keeps priority on the board and uses a 20 m band on the north side',()=>{
  const {edge}=setup('low');
  for(const [z,expected] of [[-6505,false],[-6520,true],[-6505,true],[-6500,false],[-6490,false]]){
    edge.move(z,-6500);
    edge.request(true);
    expect(edge.yielding).toBe(expected);
  }
});

it('logs every omitted sibling as a separate refusal',()=>{
  const {ledger}=setup('high');
  const tail=['b','c','d'].map(key=>({request:{id:'strip/'+key,cost:{bytes:42}}}));
  expect(omitted(ledger,tail)).toBe(3);
  expect(ledger.rejected.map(r=>[r.id,r.reason])).toEqual([
    ['strip/b','overlap'],['strip/c','overlap'],['strip/d','overlap']
  ]);
});

it.each(['low','high'])('resumes a real priced stop after four seconds on %s',async tier=>{
  const {study}=await import('./strip.mjs');
  const {createHash}=await import('node:crypto');
  const {Scene,MeshBasicMaterial}=await import('three');
  const assets=new Map();
  function put(bytes){
    const hash=createHash('sha256').update(bytes).digest('hex');
    assets.set('/strip/'+hash,bytes);
    return {hash,bytes:bytes.length};
  }
  const grid={...put(new Uint8Array(6)),layout:{idx:['Uint16Array',0,3]}};
  const width=tier==='low'?800:1152;
  const rows=Array.from({length:36},(_,i)=>({
    key:'cell'+i,coverage:[600+i*800,-7300,1400+i*800,-6500],
    fallback:grid,terrain:{...grid,layout:{}},paint:{[width]:put(new Uint8Array([1]))},
    [tier]:{width,decoded:1,triangles:1}
  }));
  const manifest=put(Buffer.from(JSON.stringify({schema:1,mask:[600,-7300,29400,-6500],rows,shared:{800:grid}})));
  vi.stubGlobal('window',{});
  vi.stubGlobal('location',{search:'?tiles=candidate'});
  vi.stubGlobal('document',{createElement:()=>({getContext:()=>({drawImage(){}})})});
  vi.stubGlobal('createImageBitmap',async()=>({close(){}}));
  vi.stubGlobal('fetch',async url=>new Response(assets.get(url)));
  try{
    const ledger=new Admission(tier);
    study(ledger,manifest);
    const s=window.strip;
    s.connect(new Scene(),tier);
    s.materials(new MeshBasicMaterial(),new MeshBasicMaterial());
    await vi.waitFor(()=>expect(s.ready).toBeTruthy());
    const high=tier==='high';
    ledger.retain(ledger.reserve({id:'shared',cost:{bytes:high?53000000:45592070,triangles:0,draws:0}}));
    ledger.retain(ledger.reserve({id:'near/r16',cost:{
      bytes:high?123731968:55574528,triangles:high?1600000:800000,draws:110
    }}));
    s.move(1400,-6800,800);
    await vi.waitFor(()=>expect(s.yieldR16).toBe(true));
    expect(s.live.size).toBe(high?1:0);
    expect(s.refusals).toBe(high?1:2);
    expect(ledger.rejected.at(-1).id).toBe('strip/cell1');
    const first=ledger.held.get('strip/cell0');
    const stopped=s.stopped;
    vi.useFakeTimers({toFake:['setTimeout','clearTimeout']});
    await vi.advanceTimersByTimeAsync(4100);
    expect(s.finished).toBeNull();
    vi.useRealTimers();
    ledger.release('near/r16');
    await vi.waitFor(()=>expect(s.live.size).toBe(2));
    expect(s.stopped).toBe(stopped);
    expect(s.finished).toBeGreaterThanOrEqual(stopped);
    if(high)expect(ledger.held.get('strip/cell0')).toBe(first);
    expect(s.failures).toEqual([]);
  }finally{vi.useRealTimers();vi.unstubAllGlobals();}
});

it('holds back the same reserve in both admission orders, including the retry check',()=>{
  for(const order of [['near/east-s1','strip/a'],['strip/a','near/east-s1']]){
    const ledger=new Admission('high');
    ledger.selectionLimit={bytes:ledger.cap.bytes-2097152,draws:220};
    const first=ledger.reserve({id:order[0],cost:{bytes:ledger.selectionLimit.bytes-100,triangles:0,draws:219}});
    expect(ledger.reserve({id:order[1],cost:{bytes:101,triangles:0,draws:1}})).toBeNull();
    expect(ledger.retryable(order[1])).toBe(false);
    expect(ledger.reserve({id:'other',cost:{bytes:100,triangles:0,draws:2}})).toBeNull();
    ledger.cancel(first);
    expect(ledger.retryable(order[1])).toBe(true);
  }
});
