// Camera-test only. Run after join-budget --paint-trial on the same verified
// bake 3 pin with both Highway 13 decks. No geometry is modified here.
import { preview } from 'vite';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { open, sleep } from './cdp.mjs';
import assert from 'node:assert/strict';

const [app,dir,expected] = process.argv.slice(2);
const outDir = resolve(app);
const pin = JSON.parse(readFileSync(resolve(app,'road-pin.json'),'utf8'));
assert.equal(pin.strip.hash,expected);
const strip = JSON.parse(readFileSync(resolve(app,'strip/v1',expected+'.json'),'utf8'));
assert(strip.lowRoad && strip.lowRoad.hash!==strip.road.hash,'Missing Low road split');
mkdirSync(dir,{recursive:true});
const server = await preview({configFile:false,build:{outDir},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{ await browser?.close(); await server.close(); process.exit(124); });

function snapshot() {
  const r = stripTest.bridge.runtime;
  const road = r.atlas.road;
  return {programs:stripTest.renderer.info.programs.length,target:stripTest.cityView.target(),road:road.mesh.geometry.drawRange.count/3,
    visible:road.mesh.visible, squares:[...r.railAreas.keys()], total:r.selection.total(),
    warning:document.body.innerText.includes('ground colours')};
}

try {
  browser = await open();
  const {send,evaluate} = browser;
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:750,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:server.resolvedUrls.local[0]+
    '?view=city&clean&perf=silent&weather=clear&speed=0.001&q=low&stripTrace=1&east=1'+
    '&t=2027-06-15T14:04:00-04:00&cam=2900,-7535,180,68,300'});
  const end = Date.now()+50000;
  while (!await evaluate('!!window.stripTest?.bridge.runtime.detail')) {
    if (Date.now()>end) throw Error('Low detail unavailable');
    await sleep(120);
  }
  assert.equal(await evaluate('stripTest.bridge.runtime.pin.strip.hash'),expected);
  const proof = await evaluate('stripTest.bridge.runtime.atlas.road.paint');
  assert(proof?.hash===strip.lowRoad.hash && proof.bytes>0,'Inactive lane paint trial');
  const states = [];
  // Crossing the 25 m bands as the orbit pulls back exposes changes that
  // a stationary target would miss. The two directions exercise hysteresis.
  for (const [name,x0,z0,x1,z1,bearing] of [
    ['ga400',2860,-7475,2940,-7625,180],
    ['lindbergh',3018,-7498,2930,-7348,32],
    ['north',2940,-8380,2920,-8230,180],
    ['drive',2950,-7570,2895,-8420,0],
  ]) {
    const drive = name==='drive';
    const steps = drive ? 170 : 62;
    for (let i=0;i<=steps;i++) {
      const x=x0+(x1-x0)*i/steps, z=z0+(z1-z0)*i/steps, distanceM=drive ? 540 : 300+i*5;
      await evaluate('stripTest.cityView.lookAt('+x+','+z+','+JSON.stringify({bearing,tilt:68,distanceM})+');true');
      if (!i) await sleep(3000);
      await evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
      const state = await evaluate('('+snapshot+')()');
      assert(Math.hypot(x-state.target.x,z-state.target.z)<1);
      assert(!state.warning && state.visible && state.road>0);
      assert(state.total.triangles<=1_497_840,'Low peak grew to '+state.total.triangles);
      states.push({name,x,z,bearing,distanceM,...state});
      const shot = await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(resolve(dir,name+'-'+String(i).padStart(3,'0')+'.png'),Buffer.from(shot.data,'base64'));
      writeFileSync(resolve(dir,'poses.json'),JSON.stringify({pin:expected,proof,states},null,2));
    }
  }
} finally { await browser?.close(); await server.close(); }
