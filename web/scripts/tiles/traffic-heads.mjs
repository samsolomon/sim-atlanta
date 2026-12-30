// Run under the Studio lock with a High camera-test build and staged strip.
// node web/scripts/tiles/traffic-heads.mjs PATH_TO_BUILD [DIRECTORY_FOR_STILLS]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';

const server = await preview({configFile:false,build:{outDir:resolve(process.argv[2])},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{await browser?.close();await server.close();process.exit(124)});
const cases=[];
try {
  for(const [name,time] of [['day','12:09:05'],['night','21:00:00'],['missing','12:09:05']]){
    browser=await open();
    try {
      const {send,evaluate}=browser;
      await send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
      if(name==='missing') {
        await send('Network.enable');
        await send('Network.setBlockedURLs',{urls:['*traffic.json*']});
      }
      const url=server.resolvedUrls.local[0]+'?view=city&q=high&cam=2085,-9451,32,52,205&clean&perf=silent&weather=clear&speed=0.001&t=2026-12-29T'+time+'-05:00';
      await send('Page.navigate',{url});
      await sleep(600);
      for(let i=0;i<180;i++){
        if(await evaluate('!!window.stripTest?.bridge?.runtime.street && !stripTest.cityView.pendingTarget()'))break;
        await sleep(250);
      }
      await sleep(2200);
      const result=await evaluate(`(()=>{
        const {bridge:b,arterialTraffic:a,renderer:r,cityView:v}=stripTest;
        const s=b.runtime.street;
        const scene=s.heads.filter(h=>h.key==='2085,-9451'||h.key==='2077,-9456');
        return {target:v.target(),plan:!!b.streets.midtown,charged:b.runtime.selection.charged('street'),
          active:!!a?.streetLanes,scenery:scene.length,traffic:a?.heads.find(h=>h.street)?.signals.filter(h=>h.key==='2077,-9456').length??0,
          programs:r.info.programs.length,draws:r.info.render.calls};
      })()`);
      console.log(name,JSON.stringify(result));
      cases.push(result);
      if(process.argv[3])writeFileSync(resolve(process.argv[3],name+'.png'),
        Buffer.from((await send('Page.captureScreenshot',{format:'png',fromSurface:true})).data,'base64'));
    } finally {await browser.close();browser=undefined;}
  }
} finally {await server.close();}
const [day,night,missing]=cases;
assert.deepEqual([missing.plan,missing.active,!!missing.charged,missing.scenery,missing.traffic],[false,false,false,3,0]);
for(const r of [day,night])assert.deepEqual([r.plan,r.active,r.scenery,r.traffic],[true,true,1,2]);
