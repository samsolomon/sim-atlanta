// Run against the camera-test build, including the pinned /strip/v1 files.
// node web/scripts/tiles/join-budget.mjs PATH_TO_BUILD > combined.jsonl
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';

const outDir = resolve(process.argv[2]);
const server = await preview({ configFile:false, build:{outDir}, logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false} });
let browser;
process.once('SIGTERM',async()=>{ await browser?.close(); await server.close(); process.exit(124); });

// Record the peak, its validation and its eventual replacement independently.
// High can yield S2 before S1. Low has to admit S1 with S2 still on screen.
function instrument() {
  const { bridge, cityView:c, mosaic } = window.stripTest;
  const ledger = bridge.runtime.selection, driver = bridge.driver;
  const events = [], actual = [];
  const charge = ledger.charge.bind(ledger), validate = driver.validate.bind(driver);
  ledger.charge = (id,value) => {
    const ok = charge(id,value);
    if (ok && ['near/r16','near/east-s1','near/east-s2'].includes(id)) {
      events.push({id,value,total:ledger.total(),s2:mosaic.areas.has('east-s2')});
    }
    return ok;
  };
  driver.validate = (built,error) => {
    validate(built,error);
    for (const id of built.keys()) {
      const ticket = driver.active.get(id);
      if (ticket) actual.push({id,cost:ticket.actual});
    }
  };
  const move = (x,z) => c.lookAt(x,z,{bearing:0,tilt:53,distanceM:540});
  const step = () => new Promise(requestAnimationFrame);
  window.route = {events,actual,move,async reverse() {
    for (let z=-6900;z<=-5300;z+=10) { move(2000,z); await step(); }
    for (let i=0;i<1200 && !mosaic.areas.has('east-s2');i++) await step();
    if (!mosaic.areas.has('east-s2')) throw Error('S2 failed to mount');
    for (let i=0;i<20;i++) await step();
    this.flip = events.length;
    for (let z=-5300;z>=-6900;z-=10) { move(2000,z); await step(); }
    for (let i=0;i<100;i++) await step();
    this.done = true;
  }};
}

async function run(tier,time,west) {
  browser = await open();
  const {send,evaluate} = browser;
  async function until(expr,ms) {
    const end = Date.now()+ms;
    while (Date.now()<end) {
      if (await evaluate(expr)) return;
      await sleep(90);
    }
    throw Error(tier+' '+time+' failed '+expr+' '+JSON.stringify(await evaluate(
      'window.stripTest?.bridge?.runtime.selection.total()')));
  }
  try {
    await send('Network.enable');
    await send('Network.setCacheDisabled',{cacheDisabled:true});
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    const x = west ? 1000 : 2000;
    const url = server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear'+
      '&speed=0.001&q='+tier+'&t='+time+'&cam='+x+',-6900,0,53,540';
    await send('Page.navigate',{url});
    await sleep(550);
    await until('window.stripTest?.bridge?.ready && window.__perf?.report(false)?.phases?.some(p=>p.name==="ready")',50000);
    await until('!!stripTest.bridge.runtime.detail && !stripTest.cityView.pendingTarget()',40000);
    await evaluate('('+instrument+')()');
    if (west) {
      await evaluate('route.move(1000,-6400);true');
      await until('stripTest.mosaic.areas.has("r16") && !stripTest.cityView.pendingTarget()',35000);
    } else {
      await evaluate('route.reverse().catch(e=>route.error=String(e));true');
      await until('route.done || route.error',75000);
    }
    const {events,actual,flip,error} = await evaluate('({events:route.events,actual:route.actual,flip:route.flip,error:route.error})');
    assert.ifError(error);
    const ids = west ? ['r16'] : ['east-s1','east-s2'];
    for (const id of ids) assert(actual.some(a=>a.id===id),tier+' missing validation for '+id);
    if (!west) {
      const s1 = events.slice(flip).find(e=>e.id==='near/east-s1');
      assert(s1 && (tier==='high' || s1.s2),'S1 admission on reverse');
    }
    const charges = events.filter(e=>ids.some(id=>e.id==='near/'+id));
    const peak = {};
    const limit = tier==='low' ? [98*2**20,1500000,220] : [208*2**20,5500000,220];
    for (const [i,key] of ['bytes','triangles','draws'].entries()) {
      peak[key] = Math.max(...charges.map(e=>e.total[key]));
      assert(peak[key]>0 && peak[key]<=limit[i],key+' outside budget');
    }
    return {tier,time,route:west?'R16':'S1/S2',peak,actual,charges};
  } finally { await browser.close(); browser = undefined; }
}

try {
  for (const tier of ['low','high']) for (const time of ['2027-03-30T18:02:22Z','2026-12-25T01:03:23Z'])
    for (const west of [true,false]) console.log(JSON.stringify(await run(tier,time,west)));
} finally { await server.close(); }
