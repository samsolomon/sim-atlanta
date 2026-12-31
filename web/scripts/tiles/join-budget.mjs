// Run against the camera-test build, including the pinned /strip/v1 files.
// node web/scripts/tiles/join-budget.mjs PATH_TO_BUILD > combined.jsonl
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkReturn } from './join-return.mjs';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';

const outDir = resolve(process.argv[2]);
// Optional trial takes the verified bake 3 strip hash. Never give the
// ordinary road or a mismatched camera build credit for Low lane paint.
const trial = process.argv[3]==='--paint-trial';
let expectedRoad;
if (trial) {
  const pin = JSON.parse(readFileSync(resolve(outDir,'road-pin.json'),'utf8'));
  assert.equal(pin.strip.hash,process.argv[4]);
  const strip = JSON.parse(readFileSync(resolve(outDir,'strip/v1',pin.strip.hash+'.json'),'utf8'));
  assert(strip.lowRoad && strip.lowRoad.hash!==strip.road.hash,'Missing Low road split');
  expectedRoad = strip.lowRoad.hash;
}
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
      events.push({id,value,total:ledger.total(),frameTriangles:bridge.frameCost().triangles,s2:mosaic.areas.has('east-s2')});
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
    const leg = this.leg = {eventStart:events.length,validationStart:actual.length,mounted:false};
    const sample = async () => {
      await step();
      if (mosaic.areas.has('east-s1') && ledger.charged('near/east-s1') &&
          actual.slice(leg.validationStart).some(a=>a.id==='east-s1')) leg.mounted = true;
    };
    for (let z=-5300;z>=-6900;z-=10) { move(2000,z); await sample(); }
    for (let i=0;i<1200;i++) {
      await sample();
      if (leg.mounted && !c.pendingTarget() && Math.abs(c.target().z+6900)<1) break;
    }
    leg.target = {x:c.target().x,z:c.target().z};
    leg.pending = !!c.pendingTarget();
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
    // Sample through the cold load and both legs. Heap figures describe
    // Chrome allocations, separately from the selection ledger.
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.joinSample = {frameTriangles:0,heapPeak:0,programs:0,upgrades:0,bytes:0,triangles:0,draws:0};
      function sampleJoin() {
        const s = window.joinSample, t = window.stripTest, r = t?.bridge?.runtime;
        // On the west return the way is ready before Brookwood. Observe real
        // projection and publication across City's detached-row boundary.
        const way = t?.bridge?.way;
        if (${west} && way && !s.connection) {
          const events = s.connection = [];
          for (const key of ['shortTurns', 'setR16']) {
            const original = way[key];
            way[key] = function (...args) {
              const value = key === 'setR16' ? args[0] : args[0].paths[0]?.routeId;
              events.push([key, t.mosaic.patches.has('brookwood-station'), value]);
              return original.apply(this, args);
            };
          }
        }
        s.heapPeak = Math.max(s.heapPeak,performance.memory.usedJSHeapSize);
        if (t) s.programs = Math.max(s.programs,t.renderer.info.programs.length);
        if (r) {
          s.upgrades = Math.max(s.upgrades,r.trees?.world?.trees.length ?? 0);
          const total = r.selection.total();
          s.frameTriangles = Math.max(s.frameTriangles,t.bridge.frameCost().triangles);
          for (const k of ['bytes','triangles','draws']) s[k] = Math.max(s[k],total[k]);
        }
        requestAnimationFrame(sampleJoin);
      }
      requestAnimationFrame(sampleJoin);
    `});
    await send('Page.navigate',{url});
    await sleep(550);
    await until('window.stripTest?.bridge?.ready && window.__perf?.report(false)?.phases?.some(p=>p.name==="ready")',50000);
    const heapReady = await evaluate('performance.memory.usedJSHeapSize');
    await until('!!stripTest.bridge.runtime.detail && !stripTest.cityView.pendingTarget()',40000);
    if (trial) {
      assert.equal(await evaluate('stripTest.bridge.runtime.pin.strip.hash'),process.argv[4]);
      const proof = await evaluate('stripTest.bridge.runtime.atlas.road.paint');
      assert(proof?.hash===expectedRoad && proof.bytes>0,'Lane paint trial is not active on this Low packet');
    }
    await evaluate('('+instrument+')()');
    if (west) {
      await evaluate('route.move(1000,-6400);true');
      await until('stripTest.mosaic.areas.has("r16") && !stripTest.cityView.pendingTarget() && '+
        'Math.abs(stripTest.cityView.target().z+6400)<1 && Math.abs(stripTest.cityView.target().x-1000)<1',35000);
    } else {
      await evaluate('route.reverse().catch(e=>route.error=String(e));true');
      await until('route.done || route.error',75000);
    }
    const {events,actual,leg,error} = await evaluate('({events:route.events,actual:route.actual,leg:route.leg,error:route.error})');
    assert.ifError(error);
    const ids = west ? ['r16'] : ['east-s1','east-s2'];
    for (const id of ids) assert(actual.some(a=>a.id===id),tier+' missing validation for '+id);
    if (!west) checkReturn(tier,events,actual,leg);
    const charges = events.filter(e=>ids.some(id=>e.id==='near/'+id));
    // Include lazy shaders that finish after R16 publishes. Keep sampling
    // from navigation so this never discards a cold allocation peak.
    await sleep(3600);
    const sample = await evaluate('joinSample');
    // Project both branches while detached. Brookwood initially has no R16
    // track, then the validated row joins it on this return.
    if (west) assert.deepEqual(sample.connection?.slice(0,4), [
      ['shortTurns', false, 'marta:route:RED'],
      ['shortTurns', false, 'marta:route:GOLD'],
      ['setR16', true, false],
      ['setR16', true, true],
    ], 'project both routes before Brookwood publishes and enable R16 on arrival');
    await send('HeapProfiler.enable');
    await send('HeapProfiler.collectGarbage');
    const heapAfterGc = await evaluate('performance.memory.usedJSHeapSize');
    const peak = {};
    const limit = tier==='low' ? [98*2**20,1500000,220] : [208*2**20,5500000,220];
    for (const [i,key] of ['bytes','triangles','draws'].entries()) {
      peak[key] = Math.max(sample[key],...charges.map(e=>e.total[key]));
      assert(peak[key]>0 && peak[key]<=limit[i],key+' outside budget');
    }
    if (trial) assert(peak.triangles<=1_497_840,'Low host peak grew to '+peak.triangles);
    const frameTriangles = Math.max(sample.frameTriangles,...charges.map(e=>e.frameTriangles));
    assert(frameTriangles>0 && frameTriangles<=peak.triangles);
    return {tier,time,frameTriangles,route:west?'R16':'S1/S2',peak,programs:sample.programs,heapReady,heapAfterGc,heapPeak:sample.heapPeak,upgrades:sample.upgrades,actual,charges,leg};
  } finally { await browser.close(); browser = undefined; }
}

try {
  for (const tier of trial ? ['low'] : ['low','high']) for (const time of ['2027-03-30T18:02:22Z','2026-12-25T01:03:23Z'])
    for (const west of [true,false]) console.log(JSON.stringify(await run(tier,time,west)));
} finally { await server.close(); }
