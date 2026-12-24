// Cold opening gate for the flagged comparison build. Serve it on 5525.
// Keep the phone runner's nine identical samples and S11 publication test.
import {open,sleep} from './cdp.mjs';

async function opening(arm,rate){
  const b=await open();
  try{
    await b.send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
    await b.send('Emulation.setCPUThrottlingRate',{rate});
    await b.send('Network.enable');
    await b.send('Network.setCacheDisabled',{cacheDisabled:true});
    await b.send('Network.setBypassServiceWorker',{bypass:true});
    const url=new URL('http://127.0.0.1:5525/');
    url.search=new URLSearchParams({view:'city',clean:'1',east:'1',speed:'0',q:'low',
      t:'2026-11-20T13:20:00-05:00',cam:'1795,1170,-90,53,430'});
    if(arm!=='current')url.searchParams.set('tiles',arm);
    await b.send('Page.navigate',{url:url.href});
    let prior,ready,samples=0;
    const start=Date.now();
    while(Date.now()-start<30000){
      await sleep(250);
      const state=await b.evaluate(`(()=>{
        const d=window.__cityDev,s=window.strip;
        if(s?.failures.length)throw Error(s.failures.join(' / '));
        if(!d?.areas()||!d.eastFar)return;
        return {ms:performance.now(),near:[...d.areas().keys()].sort(),
          far:Array.from({length:11},(_,i)=>'east-s'+(i+1)).filter(k=>d.eastFar.shows(k)),
          geometry:d.renderer.info.memory.geometries,sharp:[...(s?.live??[])],
          packets:window.tileLog??[],camera:d.camera.position.toArray().map(Math.round),
          screen:[innerWidth,innerHeight,devicePixelRatio]};
      })()`);
      if(!state||state.near.length<10||
        (!state.far.includes('east-s11')&&!state.near.includes('east-s11'))||
        (arm!=='current'&&!state.packets.some(p=>p.row==='east-s11'))){
        samples=0;
        continue;
      }
      if(state.screen.join()!=='384,692,2.8125')throw Error('Wrong viewport '+state.screen);
      ready??=state.ms;
      const {ms,...key}=state, next=JSON.stringify(key);
      samples=prior===next?samples+1:1;
      prior=next;
      if(samples>=9&&ms>=12000&&ms<=30000){
        console.log(JSON.stringify({arm,rate,ready,settled:ms,...key}));
        return;
      }
    }
    const rejected=await b.evaluate('window.tileAudit?.rejected');
    throw Error(arm+' at '+rate+'x missed 30 s. Refusals '+JSON.stringify(rejected));
  }finally{await b.close();}
}
for(const rate of [1,4])for(const arm of ['current','candidate','equal'])await opening(arm,rate);
