// Run against a local strip.config.ts --mode camera-test preview. No scripted __setView.
import assert from 'node:assert/strict';
import { open, sleep } from './cdp.mjs';

const origin = new URL(process.argv[2]);
const tier = process.argv[3];
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
assert.ok(['low','high'].includes(tier));
const browser = await open(), ev = browser.evaluate;
async function until(condition) {
  for (let i = 0; i < 600; i++) {
    await sleep(100);
    if (await ev(condition)) return;
  }
  throw Error('Timeout '+condition+' '+JSON.stringify(await ev('window.__studyCity?.target()')));
}
try {
  await browser.send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
  await browser.send('Page.navigate',{url:origin.origin+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&q='+tier+
    '&t=2026-11-20T13:20:00-05:00&cam=900,-6000,180,53,1600'});
  await until("window.__studyCity?.follow && window.strip?.ready && strip.ledger.held.has('near/r16')");
  await ev(`const c=__studyCity,f=c.follow,s=strip,point=s.point;
    c.lookAt(1000,-6400,{bearing:180,tilt:53,distanceM:1600});true`);
  // Mask readiness while dragging into the join. Mounted R16 still supports the old edge.
  await ev('s.point=()=>undefined;c.pan(0,180);true');
  await sleep(300);
  const edge=await ev('c.target()');
  assert.ok(Math.abs(edge.z+6500)<1);
  await ev('s.point=point;true');
  await sleep(300);
  assert.ok(Math.abs((await ev('c.target()')).z-edge.z)<1);
  await ev('c.pan(0,10);true');
  const entered=await ev('c.target()');
  assert.ok(entered.z<edge.z && entered.z>edge.z-30);
  // A search glide supersedes an older link. Mask readiness for one task only.
  const glide=await ev(`(async()=>{
    const t=s.ready;
    try {
      s.ready=0;
      c.lookAt(1100,-7800,{bearing:180,tilt:53,distanceM:800});
      c.glide(1000,-6400);
    } finally { s.ready=t; }
    await new Promise(requestAnimationFrame);
    return c.target();
  })()`);
  assert.ok(glide.z>=-6500,JSON.stringify(glide));
  await until('Math.abs(c.target().z+6400)<1');
  const start=`window.simulatedFix={id:'study-train',tier:'scheduled',x:1100,z:-7700,cars:[{x:1100,z:-7700}],hidden:null};
    f.start({kind:'train',id:'study-train',tier:'scheduled'});true`;
  for (const reason of ['manual','lost']) {
    await ev(start);
    await until('f.active && Math.abs(c.target().z+7700)<1 && s.finished && s.live.size');
    const before=await ev('c.target()');
    if (reason==='manual') await ev('c.pan(50,0);true');
    else await ev('window.simulatedFix=null;true');
    await until('!f.active');
    const handback=await ev('c.target()');
    if (reason==='lost') {
      assert.equal(await ev('f.phase'),'lost');
      assert.ok(Math.hypot(handback.x-before.x,handback.z-before.z)<1);
      await ev('c.pan(50,0);true');
    }
    await sleep(500);
    const after=await ev('c.target()');
    assert.ok(Math.hypot(after.x-before.x,after.z-before.z)>1 && after.z<-6500);
    console.log({tier,reason,edge,entered,before,after});
  }
  assert.deepEqual(await ev('s.failures'),[]);
  assert.ok(await ev('Math.max(...s.peak.map(p=>p[1].draws))<=220'));
  assert.ok(await ev('Math.max(...s.peak.map(p=>p[1].bytes))') <= (tier==='low'?98:208)*1024**2);
} finally {
  await browser.close();
}
