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
test('phase markers can coincide with a frame, adjacent frames cannot',()=>{
  const j=join();
  const p=j.phases[0];
  p.frames=[p.start,251,501,p.end];
  assert.deepEqual(judge(j).misses,[]);
  p.frames.push(p.end);
  assert.deepEqual(judge(j).misses,['out missing samples']);
  p.frames.pop();
  p.end--;
  assert.deepEqual(judge(j).misses,['out missing samples']);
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
test('a missing return and a recovered standby error both stay red',()=>{
  const j=join();
  j.metrics.miss='standby fetch failed';
  assert.deepEqual(judge(j).misses,['strip error']);
  const timeout='Timeout waiting for q.near()';
  assert.deepEqual(judge({row:'orbit',mode:'cost',timeout}).misses,[timeout]);
});
test('one failed S1 request needs a distinct, spaced retry and actual landing',()=>{
  const j=join();
  j.row='cold';
  j.mode='retry';
  j.metrics.attempts=[1,901];
  j.metrics.recovered=1050;
  j.phases=[{...j.phases[1],name:'retry',start:950,frames:[960,1200],stop:1000,arrived:1500,end:1600,
    atDispatch:2,initial:{x:2650,z:-6100,east:true,near:false}}];
  assert.deepEqual(judge(j).misses,[]);
  j.metrics.recovered=999;
  assert.deepEqual(judge(j).misses,['retry S1 attempts']);
  j.metrics.recovered=1050;
  assert.deepEqual(judge(j).misses,[]);
  j.metrics.attempts[1]--;
  assert.deepEqual(judge(j).misses,['retry S1 attempts']);
  j.phases[0].last.x=1800;
  assert.ok(judge(j).misses.includes('retry landing'));
});

test("the direct Orbit return checks both elapsed time and ground",()=>{
  const j=join("coverage");
  j.row="orbit";
  const orbit=(name,x,z)=>{
    const p={...far,x,z};
    return {...phase,name,initial:p,last:p,turn:360,move:0,changes:1,refresh:1};
  };
  const inside=orbit("inside",200,-9300);
  const back={...j.phases[1],name:"return",initial:inside.last};
  j.phases=[j.phases[0],orbit("join",1000,-6450),inside,back];
  assert.deepEqual(judge(j).misses,[]);
  back.maxBare=39.53;
  assert.deepEqual(judge(j).misses,["return coverage"]);
  back.maxBare=0;
  inside.turn=0;
  assert.deepEqual(judge(j).misses,["inside rotation"]);
  back.last.near=false;
  assert.ok(judge(j).misses.includes("return R16 return"));
});
