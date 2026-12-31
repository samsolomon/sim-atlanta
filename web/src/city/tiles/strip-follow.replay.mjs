// Run separately on base and candidate camera-test builds with the same December 29 feed and pin.
// node web/src/city/tiles/strip-follow.replay.mjs CAMERA_TEST_BUILD REPORT_DIR
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from '../../../scripts/tiles/cdp.mjs';

const outDir = resolve(process.argv[2]), report = resolve(process.argv[3]);
mkdirSync(report, { recursive:true });
const clock = readdirSync(resolve(outDir, 'assets')).find(f => /^clock-.*\.js$/.test(f));
const server = await preview({ configFile:false, build:{outDir}, logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false} });

function measure(rows) {
  let step = 0, rolling = 0, sum = 0, first = 1;
  const moves = [0];
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i-1], b = rows[i];
    moves.push(Math.hypot(b.x-a.x,b.z-a.z));
    step = Math.max(step,moves[i]);
    sum += moves[i];
    while (rows[first].wall <= b.wall-1000) sum -= moves[first++];
    rolling = Math.max(rolling,sum);
  }
  return { step, rolling, frames:rows.length, ended:rows.some(r => !r.active),
    far:rows.some(r => r.far), detail:rows.some(r => r.detail), ready:rows.some(r => r.ready),
    from:rows[0]?.z, to:rows.at(-1)?.z };
}

async function run(browser,tier,south,edge,slow) {
  const { send,evaluate,logs } = browser;
  const label = [tier,south?'south':'north',edge,slow?'4g':'normal'].join('-');
  const until = async expr => {
    const end = Date.now()+90000;
    while (Date.now()<end) {
      if (await evaluate(expr)) return;
      await sleep(100);
    }
    throw Error(label+' timed out on '+expr+' '+logs.slice(-3).join(' '));
  };
  const [trip,pathId,start] = south ? ['13-48180',155204,48180] : ['11-48960',155198,48960];
  const vehicle = { kind:'train',id:'marta:trip:'+trip+'-20261229',pathId:'marta:path:'+pathId,tier:'scheduled' };
  const base = Date.parse('2026-12-29T00:00:00-05:00')+1000*start;
  const jump = t => evaluate(`replayClock.speed=0;replayClock.baseSim=${base+t*1000};replayClock.baseReal=performance.now();true`);
  const cam = south ? '2930,-9372,0,55,400' : '490,-3025,0,55,360';
  const block = edge===5700 ? '/r16/ground.i16' : south ? '/r16' : null;
  if (block) await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    const pending = new Promise(r=>window.releaseRow=r), originalFetch=window.fetch;
    window.fetch=async (...args)=>{
      if(String(args[0]?.url??args[0]).includes('${block}')) { window.blocked=true; await pending; }
      return originalFetch(...args);
    }`});
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:750,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:server.resolvedUrls.local[0]+
    '?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=0.001&t=2026-12-29T14:05:46-05:00&q='+tier+'&cam='+cam});
  if (south) await until('window.stripTest?.bridge?.ready && stripTest.northCars()?.length && !stripTest.cityView.pendingTarget()');
  else {
    await until('window.stripTest?.bridge && !stripTest.bridge.ready');
    await evaluate(`(()=>{const b=stripTest.bridge, prepare=b.prepare.bind(b);
      b.prepare=async()=>{await new Promise(r=>window.releaseStrip=r);await prepare()};return true})()`);
  }
  await evaluate(`import('/assets/${clock}').then(m=>{window.replayClock=Object.values(m).find(v=>v?.now);return true})`);
  await jump(south?850:1305);
  await evaluate(`stripTest.follow.start(${JSON.stringify(vehicle)});true`);
  await sleep(2000);
  if (!south) {
    await jump(1537);
    await until('!!window.releaseStrip && stripTest.mosaic.patches.has("brookwood-station")');
    if (edge===6500) {
      await jump(1555);
      await until('stripTest.mosaic.patches.has("r16")');
    }
  }
  const [from,release,end] = south ? (edge===6500?[850,887,916]:[899,918,934])
    : (edge===6500?[1575,1585,1615]:[1537,1559,1573]);
  await jump(from);
  await evaluate('stripTest.follow.recenter();true');
  await sleep(800);
  // Stage the initial scene before slowing the crossing. This is not a cold-load benchmark.
  if (slow) {
    await send('Emulation.setCPUThrottlingRate',{rate:4});
    await send('Network.enable');
    await send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,
      uploadThroughput:93750,connectionType:'cellular4g'});
  }
  await evaluate(`(()=>{
    const s=stripTest, clock=replayClock, rows=window.samples=[];
    clock.baseReal=performance.now();clock.speed=1;
    function frame(){
      const t=(+clock.now()-${base})/1000;
      const cars=s.northCars()?.filter(c=>c.userData.trainId==='${vehicle.id}')??[];
      const lead=cars.find(c=>c.userData.consistIndex===0);
      rows.push({wall:performance.now(),t,...s.cityView.target(),phase:s.follow.phase,active:s.follow.active,
        ready:s.bridge.ready,far:s.eastFar?.shows('r16'),detail:s.mosaic.patches.has('r16'),
        count:cars.length,lead:lead?.position.toArray(),blocked:!!window.blocked});
      if(t>=${release}&&!window.released){
        window.released=true;
        window.releaseRow?.();
        window.releaseStrip?.();
      }
      if(t<${end}) requestAnimationFrame(frame);else window.finished=true;
    }
    requestAnimationFrame(frame);return true;
  })()`);
  await until('window.finished');
  const rows = await evaluate('window.samples');
  const summary = measure(rows);
  const errors = logs.filter(l=>l.startsWith('EXCEPTION')||l.includes('Strip road needs'));
  if (!rows.at(-1)?.ready) errors.push('Strip did not publish');
  if (block && !rows.some(r=>r.blocked)) errors.push('R16 request never intercepted');
  writeFileSync(resolve(report,label+'.json'),JSON.stringify({label,summary,errors,rows}));
  console.log(label,summary,errors);
  if (errors.length) process.exitCode=1;
}

try {
  for (const tier of ['low','high']) for (const south of [false,true])
    for (const edge of [5700,6500]) for (const slow of [false,true]) {
      const browser = await open();
      try { await run(browser,tier,south,edge,slow); }
      catch (error) { console.error(error); process.exitCode=1; }
      finally { await browser.close(); }
    }
} finally { await server.close(); }
