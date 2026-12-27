// Inject failures in this disposable page only, before the first S1 request.
import assert from 'node:assert/strict';
import {open,sleep} from './cdp.mjs';

const origin=new URL(process.argv[2]),tier=process.argv[3];
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
assert.ok(['low','high'].includes(tier));
function inject(mode){
  window.requests=[];
  const fetch=window.fetch;
  window.fetch=async(input,...rest)=>{
    const url=new URL(input.url??input,location.href);
    if(url.pathname.endsWith('/scene/placeholder/far/east-s1.bin.gz')){
      requests.push(performance.now());
      if(mode==='hang'&&requests.length===1){
        const signal=rest[0].signal;
        return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
      }
      if(mode==='reverse'&&requests.length===2)await new Promise(r=>setTimeout(r,1200));
      if(mode==='always'||(mode==='late'&&requests.length<=2)||mode==='reverse'||(mode==='once'&&requests.length===1))
        return new Response('',{status:503});
    }
    return fetch.call(window,input,...rest);
  };
  if(mode==='bytes'){
    // Make only the optional detail unaffordable. Let Admission reject it.
    Object.defineProperty(window,'strip',{configurable:true,set(api){
      const l=api.ledger,reserve=l.reserve.bind(l);
      l.reserve=spec=>reserve(spec.id==='east-s1'?{...spec,cost:{...spec.cost,bytes:l.cap.bytes+1}}:spec);
      Object.defineProperty(window,'strip',{value:api,configurable:true});
    }});
  }
}
for(const mode of ['hang','always','late','once','bytes','reverse']){
  // At x=1000 the eastern row leaves the phone frustum when R16
  // mounts. Repeat near the edge so colour recovery remains observable.
  const late=mode==='late',x=late?1700:1000;
  const b=await open(),ev=b.evaluate;
  async function until(condition){
    const start=Date.now();
    while(Date.now()-start<30000){
      await sleep(100);
      if(await ev(condition))return;
    }
    throw Error(condition+' '+JSON.stringify(await ev('window.state?.()')));
  }
  try{
    await b.send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
    await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`(${inject})(${JSON.stringify(mode)})`});
    await b.send('Page.navigate',{url:origin.origin+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&t=2026-11-20T13:20:00-05:00&q='+tier+'&cam=2650,-6100,-90,53,540'});
    await until('!!window.__studyCity&&requests.length&&window.__cityDev?.areas()?.size>=10&&strip.ledger.held.has("near/east-s1")&&!strip.ledger.pending.size');
    await ev(`const d=__cityDev,c=__studyCity,l=strip.ledger,id='east-s1',start=performance.now();
      let samples=0,gaps=0;
      function frame(){
        samples++;
        if(!d.areas().has(id)&&!d.eastFar.shows(id)&&!c.placeholderVisible(id))gaps++;
        requestAnimationFrame(frame);
      }
      frame();
      window.state=()=>({target:c.target(),visible:d.eastFarView().visible,requests,start,gaps,samples,pending:c.pendingTarget(),
        placeholder:c.placeholderVisible(id),far:d.eastFar.shows(id),held:[...l.held.keys()],
        refused:l.rejected.some(r=>r.id===id&&r.reason==='bytes'),programs:d.renderer.info.programs.length,
        peak:Math.max(...strip.peak.map(e=>e[1].bytes)),draws:Math.max(...strip.peak.map(e=>e[1].draws))});
      c.lookAt(${x},-6400,{bearing:180,tilt:53,distanceM:1600});true`);
    const reverse=mode==='reverse';
    if(reverse){
      await until('requests.length===2');
      await ev('c.lookAt(2650,-6100,{bearing:-90,tilt:53,distanceM:540});true');
      await sleep(6500);
    }else await until("d.areas().has('r16')&&l.held.has('near/r16')&&!c.pendingTarget()");
    await sleep(500);
    if(mode==='always'||mode==='late'){
      const early=await ev('state()');
      console.log(JSON.stringify({tier,mode,early}));
      assert.equal(early.requests.length,2,'release before the second retry');
      assert.ok(early.placeholder&&!early.pending&&early.held.includes('near/r16'));
      assert.equal(early.visible.includes('east-s1'),late);
      if(late)await until('d.eastFar.shows(id)');
      else await sleep(5000);
      await sleep(500);
    }
    const r=await ev('state()');
    console.log(JSON.stringify({tier,mode,...r}));
    // A reversal cancels the handover, but visible S1 can still retry.
    if(reverse)assert.ok(r.requests.length>=2&&r.requests.length<=4);
    else assert.equal(r.requests.length,{hang:2,always:2,late:3,once:2,bytes:1}[mode]);
    if(mode==='hang')assert.ok(r.requests[1]-r.requests[0]>=5900);
    if(r.requests.length>1)assert.ok(r.requests[1]-r.requests[0]>=900);
    if(late)assert.ok(r.requests[2]-r.requests[1]>=3900);
    if(mode==='bytes')assert.ok(r.refused);
    assert.ok(r.samples>0&&r.gaps===0);
    assert.equal(r.pending,null);
    assert.ok(Math.abs(r.target.x-(reverse?2650:x))<1&&Math.abs(r.target.z+(reverse?6100:6400))<1);
    assert.ok(r.held.includes(reverse?'near/east-s1':'near/r16'));
    if(!reverse)assert.ok(mode==='always'?r.placeholder:r.far);
    assert.ok(r.peak<=(tier==='low'?98:208)*1024**2&&r.draws<=220);
  }finally{await b.close();}
}
