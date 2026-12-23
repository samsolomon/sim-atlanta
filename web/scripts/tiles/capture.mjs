/** Run under the Studio performance lock against an isolated comparison build. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, sleep } from './cdp.mjs';

const [root, base, ...arms] = process.argv.slice(2);
if(!['127.0.0.1','localhost'].includes(new URL(base).hostname)) throw Error('Local test origin required');
mkdirSync(root, { recursive: true });
const homes=process.argv.includes('--homes');
if(homes) arms.splice(arms.indexOf('--homes'),1);
const views = homes ? {residential:[3000,400,170,55,560]} : {
  cherokee: [1795,1170,-90,53,430], east: [1990,1170,-90,53,430], back: [1795,1170,-90,53,430],
  houses: [2480,-1800,75,57,540], bofa: [328,-2322,-40,67,1287], ansley: [610,-3703,-135,70,1287],
  centennial: [286,-335,143,70,1287], brookwood: [-320,-5236,167,48,640],
  south: [765,666,259,62,360], gulch: [-260,-120,30,57,810],
  towers: [643,-2875,165,65,1170], board: [1250,-2500,0,9,13200],
};
for (const tier of ['high', 'low']) for (const time of ['day','night']) for (const arm of arms) {
  const browser = await open();
  const {send,evaluate} = browser;
  const id = [tier,time,arm].join('-') + (homes?'-homes':'');
  try {
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const t = '2026-11-20T'+(time==='day'?'13:20':'22:20')+':00-05:00';
    await send('Page.navigate',{url:base+'/?view=city&clean&east=1&speed=0&q='+tier+'&t='+t+'&cam='+Object.values(views)[0]+'&tiles='+arm});
    for(const [name,[x,z,bearing,tilt,distance]] of Object.entries(views)) {
      if(name==='board') await evaluate(`[...document.querySelectorAll('#city-info button')].find(b=>/full board/i.test(b.textContent)).click()`);
      else if(!homes && name!=='cherokee') await evaluate('__setView('+[bearing,tilt,distance,x,z]+')');
      const start=Date.now();
      let stable=0,last='',state;
      while(Date.now()-start<120000){
        await sleep(250);
        state=await evaluate(`(() => {
          const d=window.__cityDev;
          if(!d?.areas() || !d.eastFar) return;
          const info=d.renderer.info;
          return {areas:[...d.areas().keys()].sort(),geo:info.memory.geometries,
            far:Array.from({length:11},(_,i)=>'east-s'+(i+1)).filter(k=>d.eastFar.shows(k)),
            calls:info.render.calls, triangles:info.render.triangles, programs:info.programs.length,
            camera:d.camera.position.toArray(), packets:window.tileLog??[]};
        })()`);
        if(!state || state.areas.length<10 || (homes && !state.areas.includes('east-s10'))){stable=0;continue;}
        if(name==='cherokee' && !(state.far.includes('east-s11') || state.areas.includes('east-s11'))){stable=0;continue;}
        const key=JSON.stringify([state.areas,state.geo,state.far,state.packets.length,state.camera.map(Math.round)]);
        stable=key===last?stable+1:1;
        last=key;
        if(stable>=9 && Date.now()-start>(name==='cherokee'||homes?12000:3000)) break;
      }
      if(stable<9) throw Error('Unsettled '+name+' '+JSON.stringify(state));
      if(name==='cherokee' && arm!=='current'){
        if(!state.packets.some(p=>p.row==='east-s11'))throw Error('Missing S11 packet');
        state.upper=await evaluate('window.tileCoverage.then(levels=>levels.map(p=>[p.relief.length,p.skyline.idx.length]))');
        if(state.upper.length!==2)throw Error('Missing upper levels');
      }
      console.log(id,name,state.calls,state.triangles,state.programs,state.far,state.packets.length);
      const out=root+'/'+[tier,time,arm,name].join('-');
      writeFileSync(out+'.json',JSON.stringify(state));
      for(const suffix of arm==='current'?['','-repeat']:['']){
        if(suffix)await sleep(400);
        const shot=await send('Page.captureScreenshot',{format:'png'});
        writeFileSync(out+suffix+'.png',Buffer.from(shot.data,'base64'));
      }
    }
  } finally {
    try { writeFileSync(root+'/'+id+'.log',browser.logs.join('\n')); }
    finally { await browser.close(); }
  }
}
