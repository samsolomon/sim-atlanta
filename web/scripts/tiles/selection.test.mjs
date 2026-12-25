import {afterAll,it,expect,vi} from 'vitest';
import * as THREE from 'three';
import {Admission} from './admission.mjs';

vi.stubGlobal('window',{});
vi.stubGlobal('location',{search:'?tiles=candidate'});
vi.mock('virtual:tile-look',()=>({default:{coverage:{pairs:[{ids:['east-s11','summerhill-north'],owner:'summerhill-north',
  halves:[{id:'shared/west',cls:'house',floorY:15}]}]}}}));
vi.mock('./session',async()=>({enabled:true,ledger:new (await import('./admission.mjs')).Admission('low')}));
const {ledger}=await import('./session');
const {record,LayerSelection,section,validateBuilt,retryAfterRelease,leave,ownerFloors,neighbor}=await import('./selection');
afterAll(()=>vi.unstubAllGlobals());

function make(){
  const boards=Array.from({length:4},(_,i)=>({id:'east-s'+(i+1),bounds:{
    minX:1800,maxX:3500,minZ:i*800,maxZ:(i+1)*800}}));
  const rows=boards.map(b=>b.id);
  const mounted=new Map(rows.map(id=>[id,{}]));
  const needed=new Set(['east-s1']);
  const host={boards,eastRows:rows,mounted:()=>mounted,eastSeen:()=>null,
    standsOn:(id,t)=>t.z>=boards[rows.indexOf(id)].bounds.minZ&&t.z<=boards[rows.indexOf(id)].bounds.maxZ,
    target:()=>({x:2650,z:2400}),needed:id=>needed.has(id),whiteIn:()=>true,
    unmount:id=>mounted.delete(id)};
  return {selection:new LayerSelection(host),mounted,needed};
}

it('retains the followed row beside a nearer seam pair until the seek expires',()=>{
  const {selection,mounted,needed}=make();
  selection.tick(500);
  expect([...mounted.keys()]).toEqual(['east-s1','east-s3','east-s4']);
  needed.clear();
  selection.tick(1000);
  expect([...mounted.keys()]).toEqual(['east-s3','east-s4']);
});

it('drops a stale request, schedules one retry after release and accounts the new batch once',async()=>{
  make();
  const id='east-s2',reason=Error('obsolete');
  const built=new Map([[id,{group:new THREE.Group()}]]);
  const before=ledger.total();
  await expect(section(id,async()=>{
    ledger.start(new Set());
    validateBuilt(built,reason);
  },reason)).rejects.toBe(reason);
  expect(ledger.total()).toEqual(before);
  expect(retryAfterRelease(id)).toBe(true);
  expect(retryAfterRelease(id)).toBe(false);
  const area=built.get(id);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial());
  area.group.add(mesh);
  await section(id,async()=>{
    validateBuilt(built,reason);
    validateBuilt(built,reason);
    return built;
  },reason);
  expect(ledger.total().triangles).toBe(12);
  leave(id);
  expect(ledger.total()).toEqual(before);
  expect(ledger).toBeInstanceOf(Admission);
});

it('publishes the same shared foundation with either half arriving first',()=>{
  const owner='summerhill-north',child='east-s11';
  const live={connectorBoard:{city:{buildings:[{id:'shared/west',floorY:18}]}}};
  expect(neighbor(owner,child,live)).toBeUndefined();
  const alone=neighbor(child,owner,undefined).connectorBoard.city.buildings[0];
  expect(alone.cls).toBe('house');
  expect(neighbor(child,owner,live).connectorBoard.city.buildings[0]).toEqual(alone);
  expect(ownerFloors(owner,live.connectorBoard.city).buildings[0].floorY).toBe(alone.floorY);
});

it('finishes a moving seam build across view generations and cancels a returning handover',async()=>{
  const {selection,mounted}=make();
  const id='east-s3',built=new Map([[id,{group:new THREE.Group()}]]);
  await section(id,async()=>{
    for(let i=0;i<4;i++){ledger.start(new Set());validateBuilt(built,Error('obsolete'));}
    return built;
  },null);
  expect(ledger.held.has('near/'+id)).toBe(true);
  leave(id);
  selection.host.wanted=key=>key==='r16';
  mounted.set('r16',{});
  selection.permitted.add('r16');
  selection.tick(500);
  expect(selection.permits('r16')).toBe(false);
});

it('rechecks pressure once after pending work drains without another camera event',async()=>{
  const {selection,mounted}=make();
  mounted.delete('east-s3');
  mounted.delete('east-s2');
  const reason=Error('no overlap');
  const old=ledger.reserve({id:'old',cost:{bytes:ledger.cap.bytes,triangles:0,draws:0}});
  const retry=selection.host.retry=vi.fn();
  const request=()=>section('east-s3',async()=>{throw Error('unexpected build');},reason);
  await expect(request()).rejects.toBe(reason);
  selection.tick(500);
  expect(retry).not.toHaveBeenCalled();
  ledger.retain(old);
  selection.tick(1000);
  expect(retry).not.toHaveBeenCalled();
  ledger.release('old');
  selection.tick(1500);
  selection.tick(2000);
  expect(retry).toHaveBeenCalledTimes(1);
});

function pendingWest(){
  const {selection,mounted,needed}=make();
  needed.clear();
  const host=selection.host;
  host.target=()=>({x:1800,z:400}); // clamped to the western edge of S1
  host.pendingTarget=()=>({x:1000,z:400});
  host.standsOn=(id,t)=>id==='r16'?t.x<1800:id==='east-s1'&&t.x>=1800;
  host.farReady=()=>true;
  host.wanted=()=>false;
  return {selection,host,mounted};
}

it('resolves the clamped target against the requested R16 footprint',()=>{
  const {selection,host}=pendingWest();
  expect(selection.keep('east-s1',['east-s1'])).toBe(false);
  expect(selection.mayBuildEast('east-s1',host.target())).toBe(false);
  expect(selection.keep('r16',[])).toBe(true);
});
it('waits for coloured S1 backing and cancels a reversal before unmount',()=>{
  const {selection,host,mounted}=pendingWest();
  host.farReady=()=>false;
  selection.tick(200);
  expect(mounted.has('east-s1')).toBe(true);
  host.farReady=()=>true;
  host.pendingTarget=()=>({x:2650,z:400});
  selection.tick(400);
  expect(mounted.has('east-s1')).toBe(true);
  host.pendingTarget=()=>({x:1000,z:400});
  selection.tick(600);
  expect(mounted.has('east-s1')).toBe(false);
});
it('keeps the east row at its own target or with no outstanding destination',()=>{
  const {selection,host}=pendingWest();
  for(const point of [undefined,{x:2650,z:400},{x:1800,z:400}]){
    host.pendingTarget=()=>point;
    expect(selection.keep('east-s1',['east-s1'])).toBe(true);
  }
});


it.each(['failed','deadline'])('releases to a verified placeholder only after %s',reason=>{
  const {selection,host,mounted}=pendingWest();
  host.farReady=()=>false;
  let failed=false;
  host.farUnavailable=()=>failed;
  selection.tick(200);
  selection.tick(14000);
  expect(mounted.has('east-s1')).toBe(true);
  failed=reason==='failed';
  const t=failed?14200:15200;
  host.whiteIn=()=>false;
  selection.tick(t);
  expect(mounted.has('east-s1')).toBe(true);
  host.whiteIn=()=>true;
  selection.tick(t+200);
  expect(mounted.has('east-s1')).toBe(false);
});
it('cancels the placeholder deadline when the camera reverses onto S1',()=>{
  const {selection,host,mounted}=pendingWest();
  host.farReady=()=>false;
  const destination=host.pendingTarget;
  selection.tick(200);
  host.pendingTarget=()=>undefined;
  selection.tick(600);
  host.pendingTarget=destination;
  selection.tick(16000);
  expect(mounted.has('east-s1')).toBe(true);
  host.farReady=()=>true;
  selection.tick(16200);
  expect(mounted.has('east-s1')).toBe(false);
});

it('hands R16 to coloured backing even inside the Follow seek margin once the target is in the strip',()=>{
  const {selection,needed}=make(),host=selection.host;
  needed.add('r16');
  host.target=()=>({x:1000,z:-6801});
  host.standsOn=(id,p)=>id==='r16'&&p.z>=-6500;
  host.yieldR16=()=>true;
  host.r16Ready=()=>false;
  expect(selection.keep('r16',[])).toBe(true);
  host.r16Ready=()=>true;
  expect(selection.keep('r16',[])).toBe(false);
  host.pendingTarget=()=>({x:1000,z:-6400});
  expect(selection.keep('r16',[])).toBe(true);
  host.pendingTarget=()=>undefined;
  host.target=()=>({x:1000,z:-6400});
  expect(selection.keep('r16',[])).toBe(true);
});

it('skips the geometry traversal on ordinary study mounts',()=>{
  make();
  const area={get connectorBoard(){throw Error('unexpected audit');}};
  expect(()=>record('east-s1',area,358)).not.toThrow();
});

it('still compares geometry on the explicit audit route',async()=>{
  vi.stubGlobal('location',{search:'?tiles=candidate&tileAudit=1'});
  vi.resetModules();
  const audit=await import('./selection');
  new audit.LayerSelection(make().selection.host);
  const area={connectorBoard:{city:{buildings:[]}},grid:{manifest:{}},board:{}};
  audit.record('east-s1',area,358);
  area.grid.manifest.sha256='changed';
  audit.record('east-s1',area,358);
  expect(window.tileHistory.map(e=>e.match)).toEqual([true,false]);
});
