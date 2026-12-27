import assert from 'node:assert/strict';
import test from 'node:test';
import {judge,schedule} from './gate.mjs';

const near={x:1000,z:-6400,near:true,ground:[{key:'a',parent:false,child:true,far:false}]};
const far={...near,z:-6850,near:false,far:true,live:['a']};
const phase={start:1,frames:[251,501],end:751,unbacked:0,move:1,touches:1,holes:0,maxBare:5,lost:0};
function join(mode='cost') {
  return structuredClone({row:'join',mode,ready:10,
    metrics:{screen:[384,692,2.8125],hiddenAt:[],failures:[],peak:[{bytes:98*1024**2,triangles:1500000,draws:220}]},
    phases:[{...phase,name:'out',initial:near,last:far},
      {...phase,name:'back',initial:far,last:near,stop:1,arrived:501}],
    views:[540,800,1600,2200].map(distance=>({...near,distance,z:-6450,bearing:0,
      ground:(distance===2200?['0/39/30','0/39/31']:['0/39/31']).map(key=>({key,far:true,parent:false,child:false}))}))});
}
test('30 loads with a separate projection run',()=>{
  assert.deepEqual(['join','south','north','pinch','orbit','cold'].map(row=>schedule(row).length),[9,9,3,3,3,3]);
  assert.deepEqual(schedule('cold'),['direct','jump','retry']);
  assert.throws(()=>schedule('other'));
});
test('250 ms is inclusive, retain each raw miss and reject missing samples',()=>{
  const j=join();
  assert.deepEqual(judge(j).misses,[]);
  j.phases[0].frames=[251.001,501.002];
  assert.equal(judge(j).gaps[0].over.length,2);
  j.phases[0].frames=[];
  assert.ok(judge(j).misses.includes('out missing samples'));
});
test('10 s is inclusive, require eviction and remount',()=>{
  const j=join('coverage'),b=j.phases[1];
  b.arrived=b.end=10001;
  assert.deepEqual(judge(j).misses,[]);
  b.arrived=b.end=10001.001;
  assert.deepEqual(judge(j).misses,['back R16 return']);
  b.arrived=10001;
  b.initial.near=true;
  assert.ok(judge(j).misses.includes('back R16 return'));
});
test('projection and evidence fail closed',()=>{
  for (const corrupt of [
    j=>j.phases.pop(), j=>j.metrics.hiddenAt.push(1), j=>j.metrics.peak[0].bytes++,
    j=>j.phases[0].maxBare+=.001, j=>j.phases[0].holes++, j=>j.phases[0].lost++,
    j=>j.phases[0].unbacked++, j=>j.phases[0].touches--, j=>j.phases[1].last.z++,
    j=>j.views[3].ground.pop(), j=>j.views[2].ground[0].parent=true
  ]) {
    const j=join('coverage');
    corrupt(j);
    assert.ok(judge(j).misses.length,String(corrupt));
  }
});
test('one failed S1 request needs a distinct, spaced retry and actual landing',()=>{
  const j=join();
  j.row='cold';
  j.mode='retry';
  j.metrics.attempts=[1,901];
  j.phases=[{...j.phases[1],name:'retry',atDispatch:1,initial:{x:2650,z:-6100,east:true,near:false}}];
  assert.deepEqual(judge(j).misses,[]);
  j.metrics.attempts[1]--;
  assert.deepEqual(judge(j).misses,['retry S1 attempts']);
  j.phases[0].last.x=1800;
  assert.ok(judge(j).misses.includes('retry landing'));
});
