// Studio Chrome, strip.config.ts --mode camera-test. No __setView or scripted selection.
import assert from 'node:assert/strict';
import {open,sleep} from './cdp.mjs';

const origin=new URL(process.argv[2]),tier=process.argv[3];
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
assert.ok(['low','high'].includes(tier));
const b=await open(),ev=b.evaluate;
async function until(expr,ms=60000){
  const end=Date.now()+ms;
  while(Date.now()<end){
    if(await ev(expr))return;
    await sleep(100);
  }
  throw Error(expr+' '+JSON.stringify(await ev('window.snapshot?.()')));
}
function probe(){
  const s=window.strip,c=window.__studyCity,d=window.__cityDev,l=s.ledger;
  let samples,previous,record,overview=s.wanted?.length===36;
  const near=()=>d.areas().has('r16')&&l.held.has('near/r16');
  window.snapshot=()=>({...c.target(),dist:c.distance(),bearing:c.camera().bearing,near:near(),
    ground:s.groundCheck(),live:[...s.live.keys()],wanted:s.wanted,pending:c.pendingTarget(),
    errors:s.failures,miss:s.standbyError,follow:c.follow.phase});
  window.begin=name=>{
    samples=0;
    previous=snapshot();
    record={name,initial:previous,turn:0,moves:0,switches:0,refresh:0,touches:0,maxBare:0,holes:0,lost:0};
  };
  window.finish=()=>{
    const r={...record,samples,last:snapshot()};
    record=null;
    return r;
  };
  for(const method of ['move','refresh']){
    const fn=s[method];
    s[method]=(...args)=>{
      if(record)record[method==='move'?'moves':'refresh']++;
      // A slight lateral drift can also cross the 400 m neighbour threshold.
      if(method==='move'&&overview!==args[2]){
        overview=args[2];
        if(record)record.switches++;
      }
      return fn(...args);
    };
  }
  document.addEventListener('pointerdown',e=>{
    if(record&&e.isTrusted&&e.pointerType==='touch'&&e.target.tagName==='CANVAS')record.touches++;
  },true);
  function frame(){
    if(record){
      const now=snapshot();
      samples++;
      record.turn+=((now.bearing-previous.bearing+540)%360)-180;
      let bare=0;
      for(const v of now.ground){
        if(+v.parent + +v.child + +v.far!==1)record.holes++;
        if(v.parent){
          bare+=v.share*100;
          if(previous.ground.some(p=>p.key===v.key&&p.far))record.lost++;
        }
      }
      if(bare>record.maxBare){record.maxBare=bare;record.worst=now;}
      previous=now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
async function settle(){
  await sleep(400);
  await until('strip.finished!=null&&!strip.ledger.pending.size');
  await ev('Promise.resolve(strip.filling).then(()=>true)');
  await sleep(400);
}
async function view(x,z,bearing,dist){
  await ev(`__studyCity.lookAt(${x},${z},{bearing:${bearing},tilt:53,distanceM:${dist}});true`);
  await until(`Math.hypot(__studyCity.target().x - ${x},__studyCity.target().z - ${z})<1`);
  await settle();
}
async function gesture(from,to,n){
  const send=(type,pts)=>b.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id:id+1}))});
  await send('touchStart',from);
  try{
    for(let i=1;i<=n;i++){
      await sleep(65);
      await send('touchMove',from.map((p,k)=>p.map((v,j)=>v+(to[k][j]-v)*i/n)));
    }
  }finally{await send('touchEnd',[]);}
}
const failures=[];
async function check(name,action,valid){
  await ev('begin('+JSON.stringify(name)+')');
  await action();
  await settle();
  const r=await ev('finish()');
  console.log(JSON.stringify(r));
  if(!r.samples||r.lost||r.holes||r.maxBare>5||r.last.errors.length||r.last.miss||
     (!r.last.ground.length&&name!=='follow to -6000')||
     r.last.ground.some(v=>v.parent)||!valid(r))failures.push(name);
}
try{
  await b.send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
  await b.send('Network.enable');
  await b.send('Network.setCacheDisabled',{cacheDisabled:true});
  await b.send('Page.navigate',{url:origin.origin+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&q='+tier+
    '&t=2026-11-20T13:20:00-05:00&cam=1000,-6400,180,53,1600'});
  await until("window.strip?.ready&&window.__studyCity?.follow&&strip.ledger.held.has('near/r16')&&!strip.ledger.pending.size");
  await ev('('+probe+')()');
  for(const dist of [540,800,1600,2200]){
    await view(1000,-6450,0,dist);
    const frame=await ev('snapshot()');
    const keys=dist===2200?['0/39/31','0/39/30']:['0/39/31'];
    assert.ok(frame.near&&Math.abs(frame.dist-dist)<1&&!frame.pending);
    assert.deepEqual(frame.ground.map(v=>v.key),keys);
    assert.ok(frame.ground.every(v=>v.far&&!v.parent&&!v.child));
  }
  await view(1000,-6400,180,1600);
  await check('join',async()=>{
    await gesture([[192,570]],[[192,69.4]],45);
    await until('Math.abs(__studyCity.target().z+6850)<1',12000);
  },
    r=>r.touches===1&&r.moves>0&&Math.abs(r.last.z+6850)<1&&(tier==='high'||!r.last.near)&&r.last.live.length);
  await check('return',async()=>{
    await gesture([[192,168]],[[192,668.6]],45);
    await until('Math.abs(__studyCity.target().z+6400)<1',12000);
    await until("strip.ledger.held.has('near/r16')&&__cityDev.areas().has('r16')");
  },r=>r.touches===1&&r.moves>0&&Math.abs(r.last.z+6400)<1&&r.last.near);
  for(const [where,x,z] of [['join',1000,-6850],['inside',200,-9300]]){
    await view(x,z,0,2100);
    const points=w=>[[192-w,346],[192+w,346]];
    await check(where+' pinch out',()=>gesture(points(120),points(108),24),
      r=>r.touches===2&&r.switches===1&&r.last.dist>=2250&&r.last.live.length===36);
    await check(where+' pinch in',()=>gesture(points(108),points(120),24),
      r=>r.touches===2&&r.switches===1&&r.last.dist<=2150&&r.last.live.length>0&&r.last.live.length<36);
    await view(x,where==='join'?-6450:z,0,1600);
    await check(where+' orbit',()=>ev(`new Promise(resolve=>{
      let turn=0;
      const start=performance.now();
      function step(t){
        const next=Math.min(360,Math.max(0,(t-start)*.03));
        __studyCity.rotate(next-turn);turn=next;
        if(turn<360)requestAnimationFrame(step);else resolve(true);
      }
      requestAnimationFrame(step);
    })`),r=>Math.abs(Math.abs(r.turn)-360)<2&&r.refresh>0&&!r.moves&&
      Math.hypot(r.last.x-r.initial.x,r.last.z-r.initial.z)<1);
  }
  await view(1000,-6400,180,1600);
  await until("strip.ledger.held.has('near/r16')&&!__studyCity.pendingTarget()");
  for(const [start,end] of [[-6400,-7900],[-7900,-6000]]){
    await check('follow to '+end,async()=>{
      await ev(`window.done=false;
        window.simulatedFix={id:'study-train',tier:'scheduled',x:1000,z:${start},cars:[{x:1000,z:${start}}],hidden:null};
        if(!__studyCity.follow.active)__studyCity.follow.start({kind:'train',id:'study-train',tier:'scheduled'});
        (function travel(t){
          function step(){
            const u=Math.min(1,(performance.now()-t)/${Math.abs(end-start)*40});
            simulatedFix.z=simulatedFix.cars[0].z=${start}+u*(${end-start});
            if(u<1)requestAnimationFrame(step);else window.done=true;
          }
          step();
        })(performance.now());true`);
      await until('window.done',100000);
      await until(`Math.abs(__studyCity.target().z - ${end})<1`,10000);
    },r=>r.moves>0&&r.last.follow==='drawn'&&(end===-6000?r.last.near:r.last.live.length));
  }
  await ev("__studyCity.follow.stop();true");
  await view(200,-9300,180,1600);
  await check('inside drag',()=>gesture([[192,570]],[[192,69.4]],45),
    r=>r.touches===1&&r.moves>0&&r.last.z<r.initial.z-400&&r.last.live.length);
  assert.deepEqual(failures,[]);
  assert.ok(await ev(`strip.peak.every(([,c])=>c.bytes<=${tier==='low'?98:208}*1024**2&&c.draws<=220)`));
}finally{await b.close();}
