import {it,expect} from 'vitest';
import {Admission,cost,cut,dispatch,limits,MiB,priority} from './admission.mjs';

const request=(id,bytes,extra={})=>({id,cost:cost({decoded:bytes}),programs:82,...extra});
const ledger=(bytes=100)=>new Admission('low',{...limits.low,bytes});
const ready={ground:true,masses:true,traffic:true};
const complete=new Map([['nw',ready],['se',ready]]);
it('reserves texture mips, upload and all passes before dispatch',()=>{
  const charge=cost({decoded:10,upload:12,transfer:13,textures:[[2550,1230],[2550,600]],
    passes:[{bytes:5,draws:2,triangles:12},{bytes:0,draws:1,triangles:8}]});
  expect(charge).toEqual({bytes:24888040,draws:3,triangles:20});
  expect(limits.high.bytes).toBe(210*MiB);
  const a=ledger();
  a.retain(a.reserve(request('parent',60,{pinned:true})));
  const old=a.reserve(request('old',30));
  a.start(new Set());
  expect(a.reserve(request('new',20))).toBeNull();
  expect(a.publish(old,['nw'],complete,82)).toBe(false);
  expect(a.total().bytes).toBe(60);
  expect(a.rejected.map(r=>r.reason)).toEqual(['bytes','stale']);
});
it.each(['ground','masses','traffic'])('keeps parent if a sibling lacks %s',field=>{
  const a=ledger();
  a.retain(a.reserve(request('root',10)));
  const sibling=new Map(complete);
  sibling.set('se',{...ready,[field]:false});
  expect(a.publish(a.reserve(request('row',50)),['nw','se'],sibling,82)).toBe(false);
  expect([...a.held.keys()]).toEqual(['root']);
  expect(a.publish(a.reserve(request('row',50)),['nw','se'],complete,83)).toBe(false);
  expect(a.rejected.at(-1).reason).toBe('compile');
  expect(a.publish(a.reserve(request('row',50)),['nw','se'],complete,82)).toBe(true);
});
it('stops speculation, evicts backed invisible LRU, then softens by value',()=>{
  const a=ledger(),dropped=[];
  for(const [id,benefit] of [['unbacked',0],['old',1],['recent',2],['soft',3],['fine',4]]){
    a.retain(a.reserve(request(id,20,{benefit,backed:()=>id!=='unbacked',dispose:()=>dropped.push(id)})));
  }
  a.start(new Set(['soft','fine']));
  expect(a.reserve(request('spec',1,{speculative:true}))).toBeNull();
  expect(a.speculative).toBe(false);
  expect(dropped).toEqual([]);
  expect(a.reserve(request('large',101,{benefit:100}))).toBeNull();
  expect(dropped).toEqual([]);
  expect(a.reserve(request('open',51,{benefit:20}))).toBeTruthy();
  expect(dropped).toEqual(['old','recent','soft']);
});
it('uses roof height, centre and predicted motion and culls individual cells',()=>{
  const view={x:0,z:0,y:500,cx:0,cz:0,dx:900,dz:0,focal:500,threshold:4};
  const node={bounds:[-100,-100,100,100],floor:0,top:0,error:3,children:[]};
  expect(priority(node,view).error).toBe(3);
  const root={...node,top:300,children:['a','b','c']};
  const tree={root,a:node,b:{...node,bounds:[800,0,1000,10]},c:{...node,bounds:[-1000,0,-800,10]}};
  expect(cut(tree,'root',view,n=>n!==node).map(n=>n.id)).toEqual(['b','c']);
  expect(cut(tree,'root',{...view,dx:-900},n=>n!==node).map(n=>n.id)).toEqual(['c','b']);
});
it('a failed worker waits for its sibling and never publishes partial results',async()=>{
  let drained=false;
  await expect(dispatch([0,1,2],2,async i=>{
    if(!i)throw Error('corrupt');
    await new Promise(r=>setTimeout(r,10));
    drained=true;
  })).rejects.toThrow('corrupt');
  expect(drained).toBe(true);
});

import {cells,cull} from './cells.mjs';
it('retains joins and restores both rows after a reverse pan',()=>{
  const draw={index:{array:Uint32Array.from({length:15},(_,i)=>i)},userData:{},
    setDrawRange(start,count){this.drawRange={start,count}}};
  const row={userData:{cells:[[0,3,'a'],[6,9,'b']]},index:{count:9}};
  cells(draw,[row,{userData:{cells:[[0,3,'c']]},index:{count:6}}]);
  expect(cull(draw,{intersectsBox:id=>id==='b'})).toBe(2);
  expect([...draw.index.array.slice(0,9)]).toEqual([3,4,5,6,7,8,12,13,14]);
  expect(cull(draw,{intersectsBox:()=>true})).toBe(0);
  expect([...draw.index.array]).toEqual(Array.from({length:15},(_,i)=>i));
});

import {Refinements} from './admission.mjs';
it('retains the parent and retries a stale or softened visible row on return',()=>{
  const r=new Refinements(),row='east-s11';
  r.record(row,1);
  expect(r.wanted(row,1,true,true)).toBe(false);
  expect(r.wanted(row,1,true,false)).toBe(true);
  r.record(row,1);
  expect(r.wanted(row,1,true,false)).toBe(false);
  expect(r.wanted(row,2,false,false)).toBe(false);
  expect(r.wanted(row,3,true,false)).toBe(true);
});

it('never retries without root coverage or beyond the fetch horizon',()=>{
  const a=ledger();
  expect(a.canRefine(430,5000)).toBe(false);
  a.retain(a.reserve(request('6/0/0',20)));
  expect(a.canRefine(5000,5000)).toBe(true);
  expect(a.canRefine(5001,5000)).toBe(false);
});

it('keeps the stationary Cherokee retry until both provisional near tickets drain',()=>{
  const a=new Admission('low'), retries=new Refinements(), row='east-s11';
  const charge=(id,triangles)=>({id,cost:{bytes:0,draws:0,triangles}});
  a.retain(a.reserve(charge('6/0/0',553341)));
  const west=a.reserve({...charge('near/summerhill-north',470000),resident:charge('',250000).cost});
  const east=a.reserve(charge('near/east-s11',470000));
  const eligible=()=>a.canRefine(430,5000)&&retries.wanted(row,a.generation,true,false);
  retries.record(row,a.generation);
  expect(a.reserve(charge(row,10000))).toBeNull();
  expect(eligible()).toBe(false);
  a.retain(west);
  expect(eligible()).toBe(false);
  a.cancel(east,'withdrawn');
  expect(eligible()).toBe(true);
  retries.record(row,a.generation);
  expect(a.reserve(charge(row,10000))).toBeTruthy();
  expect(eligible()).toBe(false);
});

it.each(['bytes','triangles'])('saves another row’s one retry until resident %s free up',field=>{
  const a=ledger(), row='east-s3', r=new Refinements();
  const spec=(id,n)=>({id,cost:{bytes:0,triangles:0,draws:0,[field]:n}});
  a.retain(a.reserve(spec('6/0/0',1)));
  a.retain(a.reserve(spec('outgoing',a.cap[field]-1)));
  const eligible=()=>a.canRefine(430,5000,row)&&r.wanted(row,a.generation,true,false);
  r.record(row,a.generation);
  expect(a.reserve(spec(row,5))).toBeNull();
  for(let i=0;i<20;i++)expect(eligible()).toBe(false);
  expect(a.rejected).toHaveLength(1);
  a.release('outgoing');
  expect(eligible()).toBe(true);
  r.record(row,a.generation);
  const ticket=a.reserve(spec(row,5));
  expect(ticket).toBeTruthy();
  a.cancel(ticket);
  expect(eligible()).toBe(false);
});

it('does not spend a strip retry when a camera sample changes during pressure',()=>{
  const a=ledger(), near=a.reserve(request('near/east-s4',90));
  for(const id of ['strip-base','strip/0/40/30']){
    expect(a.reserve(request(id,20))).toBeNull();
    a.start(new Set());
    expect(a.retryable(id)).toBe(false);
  }
  a.cancel(near);
  expect(a.retryable('strip-base')).toBe(true);
  expect(a.retryable('strip/0/40/30')).toBe(true);
});

it('recognises newly backed lower-priority victims without evicting during the check',()=>{
  const a=ledger(), row=a.reserve(request('east-s4',90));
  const spec=request('near/east-s3',20,{benefit:1e7});
  expect(a.reserve(spec)).toBeNull();
  expect(a.retryable(spec.id)).toBe(false);
  a.retain(row);
  row.dispose=()=>{};
  row.backed=()=>true;
  expect(a.retryable(spec.id)).toBe(true);
  expect(a.held.has(row.id)).toBe(true);
  expect(a.reserve(spec)).toBeTruthy();
  expect(a.held.has(row.id)).toBe(false);
});
