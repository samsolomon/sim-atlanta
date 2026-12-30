// node web/scripts/tiles/rail-far.mjs CAMERA_TEST_BUILD REPORT_DIR
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';

const outDir = resolve(process.argv[2]), report = resolve(process.argv[3]);
mkdirSync(report,{recursive:true});
const server = await preview({configFile:false,build:{outDir},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});

function walk() {
  const {bridge, cityView} = window.stripTest;
  const runtime = bridge.runtime, road = runtime.atlas.road, g = road.mesh.geometry;
  const blocks = new Set();
  let peak = 0, four = 0;
  return async () => {
    for (const dir of [1,-1]) for (let i=0;i<=100;i++) {
      const t = dir===1 ? i : 100-i;
      const z = -7900-32*t, x = 2200+80*Math.sin((z+8100)*Math.PI/800);
      cityView.lookAt(x,z,{bearing:0,tilt:53,distanceM:300});
      await new Promise(requestAnimationFrame);
      blocks.add([...runtime.railAreas.keys()].sort().join(','));
      if (!road.mesh.visible || !g.drawRange.count) throw Error('Missing road');
      peak = Math.max(peak,g.drawRange.count);
      if (road.runs.filter(r=>r.sharp).length===4) four++;
    }
    const bounds = road.runs.map(r=>r.bounds);
    const far = road.runs.flatMap(r=>Array.from(r.far));
    // Let the normal City frame hit the guard. Require an actual render
    // of the fallback, not just a non-empty CPU index buffer.
    let rendered = false;
    const original = road.mesh.onAfterRender;
    road.mesh.onAfterRender = function (...args) {
      if (g.drawRange.count===far.length) rendered = true;
      original.apply(this,args);
    };
    try {
      for (const run of road.runs) run.bounds = [-2000,-11300,3500,-6500];
      for (let i=0;i<12 && !rendered;i++) await new Promise(requestAnimationFrame);
    } finally {
      road.mesh.onAfterRender = original;
      road.runs.forEach((run,i)=>run.bounds=bounds[i]);
    }
    const fallback = road.mesh.visible && g.drawRange.count===far.length &&
      far.every((value,i)=>g.index.array[i]===value);
    return {blocks:[...blocks],peak,capacity:g.index.count,four,rendered,fallback,far:far.length};
  };
}

try {
  for (const tier of ['low','high']) for (const hour of [14,22]) {
    const browser = await open();
    const {send,evaluate,logs} = browser;
    async function until(expr) {
      const end = Date.now()+45000;
      while (Date.now()<end) {
        if (await evaluate(expr)) return;
        await sleep(100);
      }
      throw Error(expr+' '+logs.slice(-4).join(' '));
    }
    try {
      await send('Emulation.setDeviceMetricsOverride',{width:1200,height:750,deviceScaleFactor:1,mobile:false});
      const url = server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear'+
        '&speed=0.001&q='+tier+'&t=2026-12-29T'+hour+':00:00-05:00&cam=2200,-7900,0,53,300';
      await send('Page.navigate',{url});
      await until('window.stripTest?.bridge?.ready && stripTest.bridge.runtime.detail && !stripTest.cityView.pendingTarget()');
      for (const [name,x,z,d] of [['bores',2270,-8250,300],['split',2840,-9000,300],['seam',2930,-9372,400],
          ['crossing',2800,-9825,300],['north',2025,-11200,350],['east',3400,-10425,350],['r16',1400,-6500,250]]) {
        await evaluate('void stripTest.cityView.lookAt('+x+','+z+',{bearing:0,tilt:55,distanceM:'+d+'})');
        await sleep(650);
        await until('!stripTest.cityView.pendingTarget()');
        const target = await evaluate('stripTest.cityView.target()');
        console.log(tier,hour,name,target);
        const shot = await send('Page.captureScreenshot',{format:'jpeg',quality:86});
        writeFileSync(resolve(report,tier+'-'+hour+'-'+name+'.jpg'),Buffer.from(shot.data,'base64'));
      }
      if (tier==='low' && hour===14) {
        const result = await evaluate('('+walk.toString()+')()()');
        console.log(result);
        assert(result.blocks.length>1 && result.four>0 && result.peak<=result.capacity);
        assert(result.rendered);
        assert.equal(logs.filter(l=>l.includes('Strip road needs')).length,1);
        assert(result.fallback);
      }
      assert.deepEqual(logs.filter(l=>l.startsWith('EXCEPTION')),[]);
    } finally { await browser.close(); }
  }
} finally { await server.close(); }
