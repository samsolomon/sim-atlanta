// Check the scripted hook separately from the public camera. No warming move.
import assert from 'node:assert/strict';
import {open,sleep} from './cdp.mjs';

const origin=new URL(process.argv[2]);
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const tier=process.argv[3];
assert.ok(['low','high'].includes(tier));
const browser=await open();
const ev=browser.evaluate;
async function until(expr){
  const end=Date.now()+90000;
  while(Date.now()<end){
    if(await ev(expr))return;
    await sleep(100);
  }
  throw Error('Timeout '+expr+' '+JSON.stringify(await ev('window.report?.()')));
}
try{
  await browser.send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
  await browser.send('Network.enable');
  await browser.send('Network.setCacheDisabled',{cacheDisabled:true});
  // The Follow-only row needs --mode camera-test. Keep the ordinary strip preview usable.
  const modes=process.argv.includes('--follow')?['follow']:['scripted','drained','reverse','cold','jump'];
  for(const mode of modes){
    const cam=mode==='cold'?'1000,-6400,180,53,1600':'2650,-6100,-90,53,540';
    await browser.send('Page.navigate',{url:origin.origin+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&t=2026-11-20T13:20:00-05:00&q='+tier+'&cam='+cam});
    await until('!!window.__studyCity&&!!window.strip?.ready&&!!window.__cityDev?.eastFar&&!window.report');
    await ev(`const d=__cityDev,l=strip.ledger,c=__studyCity,frames=[];
      window.report=()=>({target:c.target(),pending:c.pendingTarget(),follow:c.follow?.phase,held:[...l.held.keys()],
        areas:[...d.areas().keys()],cost:l.total(),peak:Math.max(...strip.peak.map(e=>e[1].bytes)),
        programs:d.renderer.info.programs.length,failures:strip.failures,frames:frames.length,
        gaps:frames.filter(([near,far])=>!near&&!far).length});
      true`);
    const stable='!l.pending.size&&!c.pendingTarget()';
    if(mode!=='cold'){
      await until("d.areas().size>=10&&d.areas().has('east-s1')&&l.held.has('near/east-s1')&&"+stable);
      const request=mode==='drained'?'900,-6000,{bearing:-90,tilt:53,distanceM:540}':'1000,-6400,{bearing:180,tilt:53,distanceM:1600}';
      await ev(`(function frame(){frames.push([d.areas().has('east-s1'),d.eastFar.shows('east-s1')]);requestAnimationFrame(frame)})();
        true`);
      if(mode==='follow'){
        await ev(`window.simulatedFix={id:'study-train',tier:'scheduled',x:1000,z:-6400,cars:[{x:1000,z:-6400}],hidden:null};
          c.follow.start({kind:'train',id:'study-train',tier:'scheduled'});true`);
      }else if(mode==='scripted')await ev('__setView(180,53,1600,1000,-6400);true');
      else await ev(`c.lookAt(${request});${mode==='reverse'?'c.lookAt(2650,-6100,{bearing:-90,tilt:53,distanceM:540});':''}true`);
    }
    if(mode==='scripted'){
      // An unclamped destination must survive the first frame, even before
      // the slow row mounts. A previously mounted R16 needs no request.
      const state=await ev('report()');
      if(!state.areas.includes('r16'))assert.deepEqual(state.pending,{x:1000,z:-6400});
    }
    const [x,z,row]=mode==='reverse'?[2650,-6100,'east-s1']:mode==='drained'?[900,-6000,'r16']:[1000,-6400,'r16'];
    await until(`d.areas().has('${row}')&&l.held.has('near/${row}')&&Math.abs(c.target().x-${x})<1&&Math.abs(c.target().z - ${z})<1&&${stable}`);
    await sleep(1000);
    const result=await ev('report()');
    if(mode==='follow')assert.equal(result.follow,'drawn');
    console.log(JSON.stringify({tier,mode,...result}));
    assert.ok(result.held.includes('near/'+row)&&result.areas.includes(row));
    assert.ok(Math.abs(result.target.x-x)<1&&Math.abs(result.target.z-z)<1);
    assert.equal(result.pending,null);
    assert.equal(result.gaps,0);
    assert.deepEqual(result.failures,[]);
    assert.ok(result.peak<=((tier==='low'?100:210)-2)*1024**2);
    if(mode!=='cold')assert.ok(result.frames>0);
  }
}finally{await browser.close();}
