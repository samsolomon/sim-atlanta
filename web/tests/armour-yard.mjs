// Run against a City camera-test build with the current strip pin.
// node web/tests/armour-yard.mjs BUILD PROOF_DIRECTORY
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from '../scripts/tiles/cdp.mjs';

const outDir=resolve(process.argv[2]), proof=resolve(process.argv[3]);
mkdirSync(proof,{recursive:true});
let holdCity = false;
let resumeCity;
function releaseCity() {
  holdCity = false;
  resumeCity?.();
  resumeCity = undefined;
}
async function waitForCityRequest() {
  const deadline = Date.now() + 10000;
  while (!resumeCity && Date.now() < deadline) await sleep(50);
  assert.ok(resumeCity, 'City rebuild must be waiting for its scene');
}
const server=await preview({
  configFile:false, build:{outDir}, logLevel:'error', preview:{host:'127.0.0.1',port:0,open:false},
  plugins:[{
    name:'delay-yard-graphics-rebuild',
    configurePreviewServer({middlewares}) {
      middlewares.use((req, _res, next) => {
        if (holdCity && req.url === '/data/scene/downtown/scene.json') resumeCity = next;
        else next();
      });
    },
  }],
});
let browser;
process.once('SIGTERM',async()=>{releaseCity();await browser?.close();await server.close();process.exit(124);});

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
    const until=async (expression, timeoutMs = 40000)=>{
      const end=Date.now()+timeoutMs;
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
      await send('Network.enable');
      await send('Network.setCacheDisabled',{cacheDisabled:true});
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
        assert.match(await evaluate(`${card}.textContent`), /6 CQ400 cars/);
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
        assert.match(await evaluate(`${card}.textContent`), /2 CQ400 cars/);
        assert.equal(await evaluate(`${card}.querySelectorAll('.chip.illustrative').length`),3);
        await sleep(450);
        await screenshot('shunting-card');
        await evaluate("document.querySelector('[data-follow]').click()");
        await until(`stripTest.follow?.vehicle?.id===${JSON.stringify(moving)}`);
        if (q==='high') {
          // Start at the east stop before the cycle wraps and play through both reversals at 30×.
          await evaluate("__scene({offsetMin:-184.5}); true");
          await sleep(1200);
          await evaluate(`(() => {
            const {way} = stripTest.bridge;
            const {camera, cityView} = stripTest;
            const id = ${JSON.stringify(moving)};
            let eastbound = way.armourEastbound(id);
            let previous = camera.position.clone();
            let target = cityView.target();
            const steps = [];
            const frame = () => {
              if (stripTest.follow?.vehicle?.id !== id) {
                window.yardReversalSteps = { error:'Lost yard Follow' };
                return;
              }
              const east = way.armourEastbound(id);
              const next = cityView.target();
              if (east !== eastbound) steps.push({
                reversal:east ? 'west stop' : 'cycle wrap',
                cameraM:camera.position.distanceTo(previous),
                targetM:Math.hypot(next.x-target.x,next.z-target.z),
              });
              if (steps.length === 2) {
                document.querySelector('[data-speed="0"]').click();
                window.yardReversalSteps = { steps };
              } else {
                eastbound = east;
                previous.copy(camera.position);
                target = next;
                requestAnimationFrame(frame);
              }
            };
            document.querySelector('[data-speed="30"]').click();
            requestAnimationFrame(frame);
          })()`);
          await until('window.yardReversalSteps', 55000);
          const { steps: reversals, error } = await evaluate('window.yardReversalSteps');
          assert.ok(reversals, error);
          console.log(JSON.stringify({reversals}));

          // Choose High while Low is still loading. Both rebuilds must carry the same Follow.
          holdCity = true;
          await evaluate("document.querySelector('[data-gfx=low]').click()");
          await waitForCityRequest();
          await evaluate("document.querySelector('[data-gfx=high]').click()");
          const resumeLow = resumeCity;
          resumeCity = undefined;
          resumeLow();
          await waitForCityRequest();
          releaseCity();
          await until(`window.stripTest?.cityView.quality==='high' && stripTest.follow?.vehicle?.id===${JSON.stringify(moving)}`);
          console.log(JSON.stringify({followAfterConsecutiveGraphicsChanges:moving}));

          await evaluate("document.querySelector('[data-gfx=low]').click()");
          await until(`window.stripTest?.cityView.quality==='low' && stripTest.follow?.vehicle?.id===${JSON.stringify(moving)}`);

          // Pick a regular place result with the yard Follow pending and City still rebuilding.
          holdCity = true;
          await evaluate("document.querySelector('[data-gfx=high]').click()");
          await waitForCityRequest();
          await evaluate(`(() => {
            const field = document.querySelector('input[aria-label="Search Atlanta"]');
            field.value = 'Lenox';
            field.dispatchEvent(new Event('input', {bubbles:true}));
            const place = document.querySelector('#a2-search-list [aria-labelledby="a2-search-h-Stations"] .a2-hit');
            if (!place) throw Error('Place search returned no match');
            place.click();
          })()`);
          releaseCity();
          await until("window.stripTest?.cityView.quality==='high' && document.querySelector('#city-loading').hidden && !stripTest.cityView.pendingTarget()");
          // Station search replaces the stock card as well as cancelling Follow.
          await until(`${card}.textContent.includes('Lenox') && stripTest.bridge.way?.yardSets.length >= 2`);
          await sleep(750); // The yard card refreshes on the 500 ms app tick.
          const reopened = await evaluate("({following:stripTest.follow.active,target:stripTest.cityView.target()})");
          console.log(JSON.stringify({afterPlaceSearch:reopened}));
          assert.equal(reopened.following, false, 'place search must cancel pending yard Follow');
          assert.ok(reopened.target.z < -9000, 'camera must stay at Lenox');
          for (const step of reversals)
            assert.ok(step.cameraM < 1 && step.targetM < 1, `Follow camera jerked at ${step.reversal}`);

          await evaluate("document.querySelector('.a2-three-d').click()");
          await until("!window.stripTest?.follow?.active && document.querySelector('#card').hidden");
        }
      }
      console.log(JSON.stringify({q,when,...counts}));
    } finally {
      releaseCity();
      await browser.close();
      browser=undefined;
    }
  }
} finally { await server.close(); }
