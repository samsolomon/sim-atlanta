// Run against a City camera-test build with the current strip pin.
// node web/tests/armour-yard.mjs BUILD PROOF_DIRECTORY
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from '../scripts/tiles/cdp.mjs';

const outDir=resolve(process.argv[2]), proof=resolve(process.argv[3]);
mkdirSync(proof,{recursive:true});
const server=await preview({configFile:false,build:{outDir},logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{await browser?.close();await server.close();process.exit(124);});

const parked='illustrative:yard:armour-storage-2', moving='illustrative:yard:armour-shunt';
const camera='2000,-6693,10,46,900';
const card="document.querySelector('#card-content')";

try {
  for (const q of ['low','high']) for (const hour of ['14:04','22:00']) {
    browser=await open();
    const {evaluate,send}=browser;
    const when=hour==='14:04'?'day':'night';
    const screenshot=async name=>{
      const {data}=await send('Page.captureScreenshot',{format:'webp',quality:91});
      writeFileSync(join(proof,q+'-'+when+'-'+name+'.webp'),Buffer.from(data,'base64'));
    };
    const until=async expression=>{
      const end=Date.now()+40000;
      while (Date.now()<end) {
        if (await evaluate(expression)) return;
        await sleep(100);
      }
      throw Error('Timed out: '+expression);
    };
    async function tap(id) {
      const {x,y}=await evaluate(`(()=>{
        const {bridge,camera,renderer}=stripTest;
        const set=bridge.way.yardSets.find(v=>v.id===${JSON.stringify(id)});
        const p=camera.position.clone().set(0,3.3,0).applyMatrix4(set.matrices[0]).project(camera);
        const r=renderer.domElement.getBoundingClientRect();
        return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};
      })()`);
      await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
    }
    try {
      const query=new URLSearchParams({view:'city',q,clean:'1',perf:'silent',east:'1',weather:'clear',speed:'0',cam:camera,
        t:'2027-01-08T'+hour+':00-05:00'});
      await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
      await send('Page.navigate',{url:server.resolvedUrls.local[0]+'?'+query});
      await until("window.stripTest?.bridge?.way?.yardSets.length>=2 && document.querySelector('#city-loading').hidden && !stripTest.cityView.pendingTarget() && window.__perf?.report(false)?.phases?.some(p=>p.name==='ready')");
      await sleep(3500); // Let the coloured City finish its reveal before a still.
      await screenshot('fan');
      const counts=await evaluate("(()=>{const s=stripTest;return {sets:s.bridge.way.yardSets.length,programs:s.renderer.info.programs.length,textures:s.renderer.info.memory.textures,calls:s.renderer.info.render.calls}})()");
      if (when==='day') {
        const parkedId=await evaluate(`stripTest.bridge.way.yardSets.some(set=>set.id===${JSON.stringify(parked)})`)
          ? parked : 'illustrative:yard:armour-storage-1';
        await tap(parkedId);
        await until(`${card}.textContent.includes('Parked in the yard')`);
        assert.equal(await evaluate(`${card}.querySelectorAll('.chip.illustrative').length`),3);
        await sleep(450);
        await screenshot('parked-card');
        await evaluate("document.querySelector('[data-follow]').click()");
        await until(`stripTest.follow?.vehicle?.id===${JSON.stringify(parkedId)}`);
        await evaluate("document.querySelector('[data-follow]').click()");
        // A temporary clock offset moves the pair in the same scene. Choose
        // the slow outbound leg, four minutes after its cycle opens.
        await evaluate("__scene({offsetMin:-180}); true");
        await until(`stripTest.bridge.way.armourMoving(${JSON.stringify(moving)})`);
        await evaluate(`(()=>{
          const set=stripTest.bridge.way.yardSets.find(v=>v.id===${JSON.stringify(moving)});
          const m=set.matrices[0].elements;
          stripTest.cityView.lookAt(m[12],m[14],{bearing:50,tilt:50,distanceM:220});
          return true;
        })()`);
        await until("!stripTest.cityView.pendingTarget()");
        await sleep(500);
        await tap(moving);
        await until(`${card}.textContent.includes('Shunting in the yard')`);
        assert.equal(await evaluate(`${card}.querySelectorAll('.chip.illustrative').length`),3);
        await sleep(450);
        await screenshot('shunting-card');
        await evaluate("document.querySelector('[data-follow]').click()");
        await until(`stripTest.follow?.vehicle?.id===${JSON.stringify(moving)}`);
        if (q==='high') {
          await evaluate("document.querySelector('[data-gfx=low]').click()");
          await until(`window.stripTest?.cityView.quality==='low' && stripTest.follow?.vehicle?.id===${JSON.stringify(moving)}`);
          await evaluate("document.querySelector('.a2-three-d').click()");
          await until("!window.stripTest?.follow?.active && document.querySelector('#card').hidden");
        }
      }
      console.log(JSON.stringify({q,when,...counts}));
    } finally {
      await browser.close();
      browser=undefined;
    }
  }
} finally { await server.close(); }
