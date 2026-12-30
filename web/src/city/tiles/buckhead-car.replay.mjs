// node web/src/city/tiles/buckhead-car.replay.mjs CAMERA_TEST_BUILD REPORT_DIR
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from '../../../scripts/tiles/cdp.mjs';

const outDir = resolve(process.argv[2]), report = resolve(process.argv[3]);
mkdirSync(report, {recursive:true});
const clock = readdirSync(resolve(outDir, 'assets')).find(file=>/^clock-.*\.js$/.test(file));
const server = await preview({configFile:false,build:{outDir},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});

try {
  for (const tier of ['low','high']) for (const night of [false,true]) {
    const browser = await open();
    const {send,evaluate,logs} = browser;
    const label = tier + (night ? '-night' : '-day');
    const until = async expr => {
      const end = Date.now()+60000;
      while (Date.now()<end) {
        if (await evaluate(expr)) return;
        await sleep(100);
      }
      throw Error(expr+' '+logs.slice(-5).join(' '));
    };
    try {
      await send('Emulation.setDeviceMetricsOverride',{width:1200,height:750,deviceScaleFactor:1,mobile:false});
      const url = server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear'+
        '&speed=0.001&q='+tier+'&t=2026-12-29T'+(night?'20:49:46':'14:05:46')+'-05:00&cam=2930,-9372,0,55,400';
      await send('Page.navigate',{url});
      await until('window.stripTest?.bridge?.ready && stripTest.bridge.runtime.detail && stripTest.northCars()?.length && !stripTest.cityView.pendingTarget()');
      await evaluate("import('/assets/"+clock+"').then(m=>{window.replayClock=Object.values(m).find(v=>v?.now);return true})");
      for (const [pi,pathId,start,stops] of [
        [11,'155198',night?73200:48960,[[1710,'hood'],[1723,'bore'],[1731.5,'north-hood'],
          [1786,'seam'],[1818.4,'southwest'],[1860,'lenox'],[1910.4,'northeast'],[1922,'gold-edge'],[1950,'exit']]],
        [26,'155235',night?73800:48600,[[1920,'buckhead'],[2003.8,'red-edge'],[2060,'exit']]],
      ]) {
        const id = 'marta:trip:'+pi+'-'+start+'-20261229';
        const vehicle = {kind:'train',id,pathId:'marta:path:'+pathId,tier:'scheduled'};
        if (pi === 11) {
          // Pick an actual Gold roof at the join. Let the panel supply
          // identity and tier, then rewind along that same trip.
          const point = await evaluate(`(()=>{
            const car=stripTest.northCars().find(c=>c.userData.trainId==='${id}' && c.userData.consistIndex===2);
            const p=car.position.clone(); p.y+=3.4; p.project(stripTest.camera);
            return {x:600*(1+p.x),y:375*(1-p.y)};
          })()`);
          for (const type of ['mousePressed','mouseReleased'])
            await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
          await until("!document.querySelector('#card').hidden && !document.querySelector('#train-follow').hidden");
          await evaluate("document.querySelector('[data-follow]').click()");
          await until('stripTest.follow.vehicle?.id==='+JSON.stringify(id));
        }
        for (const [offset,name] of stops) {
          const ms = Date.parse('2026-12-29T00:00:00-05:00') + (start+offset)*1000;
          await evaluate('replayClock.baseSim='+ms+';replayClock.baseReal=performance.now();true');
          await sleep(300);
          if (pi !== 11 && offset===stops[0][0]) {
            await evaluate('stripTest.follow.start('+JSON.stringify(vehicle)+');true');
          }
          await sleep(1100);
          await until('!stripTest.cityView.pendingTarget()');
          const sample = await evaluate(`(()=>{
            const {follow,cityView,northCars,bridge}=stripTest;
            const cars=northCars().filter(c=>c.userData.trainId==='${id}');
            return {phase:follow.phase,id:follow.vehicle?.id,target:cityView.target(),
              cars:cars.map(c=>[c.userData.consistIndex,...c.position.toArray()]),
              cost:bridge.runtime.selection.total()};
          })()`);
          console.log(label,name,JSON.stringify(sample));
          if (name === 'exit') {
            assert.equal(sample.phase,'outside');
            if (pi === 11) {
              await until("document.querySelector('#train-follow').innerText.includes('left the board')");
              await evaluate("document.querySelector('#card .close').click()");
            }
            continue;
          }
          assert.equal(sample.id,id);
          if (name.endsWith('-edge')) assert.deepEqual(sample.cars.map(c=>c[0]),[5]);
          else assert.equal(sample.cars.length,6);
          assert.equal(sample.phase,name==='lenox'||name==='bore'?'underground':'drawn');
          if (pi === 11) {
            await until("document.querySelector('#train-follow').innerText.includes('Stop following')");
            assert.match(await evaluate("document.querySelector('#card-content').innerText"),/scheduled/i);
          }
          const shot = await send('Page.captureScreenshot',{format:'jpeg',quality:91});
          writeFileSync(resolve(report,label+'-'+name+'.jpg'),Buffer.from(shot.data,'base64'));
        }
      }
      assert.deepEqual(logs.filter(l=>l.startsWith('EXCEPTION') || l.includes('Strip road needs')),[]);
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
