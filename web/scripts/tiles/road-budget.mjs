// Run under the Studio lock. The test uses Chrome's A16 viewport, never a device.
import {preview} from 'vite';
import {resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const [app,dir] = process.argv.slice(2);
const server = await preview({configFile:false,build:{outDir:resolve(app)},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
try {
  const route = server.resolvedUrls.local[0]+'?view=city&clean&perf=run&stripTrace=1&east=1&weather=clear'+
    '&speed=0.001&q=low&t=2027-03-30T18:02:22Z&cam=2730,-7130,325,55,240&motion=route:ga400&peak=1';
  // Use a fresh browser for each static corner as well as the moving pass.
  const targets = [[1985,-11150],[1397,-8098],[2197,-10498]];
  const urls = [route,...targets.slice(1).map(([x,z])=>{
    const url = new URL(route);
    url.searchParams.delete('motion');
    url.searchParams.set('cam',[x,z,60,60,240].join(','));
    return url.href;
  })];
  const limits = {geometryMB:210,geometryPeakMB:210,heapAfterGcMB:370,heapPeakMB:400,trianglesMax:1500000,calls:220};
  const probe = `({target:stripTest.cityView.target(),road:stripTest.bridge.runtime.atlas.road.mesh.geometry.drawRange.count/3,
    warning:document.body.innerText.includes('ground colours'),misses:stripTrace.filter(e=>e[1]==='detail-miss').length})`;
  const {stdout} = await promisify(execFile)(process.execPath,['scripts/perf-run.mjs','--out',dir,'--peak',
    '--viewport','384x692@1','--ceilings',JSON.stringify(limits),'--eval',probe,...urls],{timeout:490000,maxBuffer:8*1024**2});
  console.log(stdout);
  const results = JSON.parse(readFileSync(resolve(dir,'results.json')));
  assert.equal(results.length,targets.length);
  for (const [i,r] of results.entries()) {
    const [x,z] = targets[i];
    console.log(JSON.stringify({summary:r.summary,probe:r.eval}));
    assert(!r.error && r.summary.settled && r.eval.road>0 && !r.eval.warning);
    assert(Math.hypot(r.eval.target.x-x,r.eval.target.z-z)<1,'Camera did not arrive');
    for(const [k,v] of Object.entries(limits))assert(typeof r.summary[k]==='number' && r.summary[k]<=v,k);
  }
} finally { await server.close(); }
