// From repo root: node web/scripts/tiles/follow-gap.mjs CAMERA_TEST_BUILD REPORT_DIRECTORY
// December 29 feed, 1x. On A16 use --probe and evaluate its output in the
// camera-test page after selecting the same trip and setting window.replayClock.
// Invoke measureGap(tripId, startEpochMs, durationS), read samples on finished.
// Car centres in the frustum are a proxy. This does not test occlusion.
// Stage the starting board before throttling. Neither backing nor publication is intercepted.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
if(process.argv[2]==='--probe'){
  console.log('window.measureGap = '+measureGap.toString());
  process.exit(0);
}
const {preview} = await import(resolve('web/node_modules/vite/dist/node/index.js'));
const {open,sleep} = await import(resolve('web/scripts/tiles/cdp.mjs'));
const outDir=resolve(process.argv[2]), dest=resolve(process.argv[3]);
mkdirSync(dest,{recursive:true});
const clock=readdirSync(resolve(outDir,'assets')).find(f=>/^clock-.*\.js$/.test(f));
const server=await preview({configFile:false,build:{outDir},logLevel:'error',preview:{host:'127.0.0.1',port:0,open:false}});

function measureGap(id,start,end) {
  const s=window.stripTest, c=window.replayClock, rows=window.samples=[];
  window.finished=false;
  c.baseSim=start; c.baseReal=performance.now(); c.speed=1;
  function sample(){
    const t=(+c.now()-start)/1000, target=s.cityView.target();
    const cars=(s.northCars()??[]).filter(o=>o.visible && o.userData.trainId===id);
    const visible=cars.some(o=>{
      const p=o.getWorldPosition(s.camera.position.clone()).project(s.camera);
      return Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1;
    });
    rows.push({t,z:target.z,active:s.follow.vehicle?.id===id,phase:s.follow.phase,visible,cars:cars.length,
      ready:s.bridge.ready,far:s.eastFar.shows('r16'),detail:s.mosaic.areas.has('r16')});
    if(t<end)requestAnimationFrame(sample);else window.finished=true;
  }
  requestAnimationFrame(sample);
}

function longest(rows,key){
  let from, max=0;
  for(const r of rows){
    if(from!==undefined)max=Math.max(max,r.t-from);
    if(!r.active || r[key])from=undefined;
    else from??=r.t;
  }
  return max;
}
async function run({send,evaluate},south,slow){
  const label=(south?'south':'north')+'-'+(slow?'4g':'normal');
  const until=async expr=>{
    const limit=Date.now()+135000;
    while(Date.now()<limit){ if(await evaluate(expr))return; await sleep(160); }
    throw Error(label+' waiting for '+expr);
  };
  const cam=south?'2930,-9372,0,55,400':'490,-3025,0,55,360';
  const [trip,pathId,start,from,end]=south?['13-48180',155204,48180,850,76]:['11-48960',155198,48960,1500,85];
  const id='marta:trip:'+trip+'-20261229';
  const base=Date.parse('2026-12-29T00:00:00-05:00')+1000*start;
  await send('Emulation.setDeviceMetricsOverride',{width:1200,height:750,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=0.001&t=2026-12-29T14:05:46-05:00&q=low&cam='+cam});
  await until(south?'window.stripTest?.bridge?.ready && stripTest.northCars()?.length && !stripTest.cityView.pendingTarget()':'window.stripTest?.bridge && !stripTest.bridge.ready');
  await evaluate(`import('/assets/${clock}').then(m=>{window.replayClock=Object.values(m).find(v=>v?.now);return true})`);
  if(!south)await until('stripTest.mosaic.patches.has("midtown-central")');
  if(slow){
    await send('Emulation.setCPUThrottlingRate',{rate:4});
    await send('Network.enable');
    await send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750,connectionType:'cellular4g'});
  }
  await evaluate(`replayClock.baseSim=${base+(south?850:1305)*1000};replayClock.baseReal=performance.now();replayClock.speed=0;true`);
  await sleep(240);
  await evaluate(`stripTest.follow.start(${JSON.stringify({kind:'train',id,pathId:'marta:path:'+pathId,tier:'scheduled'})});true`);
  if(!south)await until('stripTest.mosaic.patches.has("midtown-central") && !stripTest.follow.framingRequested');
  await evaluate(`stripTest.follow.recenter();(${measureGap.toString()})('${id}',${base+from*1000},${end});true`);
  await until('window.finished');
  const rows=await evaluate('window.samples');
  const first=rows.findIndex(r=>r.visible && r.active), traced=rows.slice(Math.max(0,first));
  const summary={label,first:first<0?null:rows[first].t,noMesh:longest(traced,'cars'),noCentre:longest(traced,'visible'),
    start:traced[0].z,finish:traced.at(-1).z,ended:traced.some(r=>!r.active),published:rows.at(-1).ready};
  writeFileSync(resolve(dest,label+'.json'),JSON.stringify({summary,rows}));
  console.log(summary);
  const crossed=south ? summary.start < -6500 && summary.finish > -5700 : summary.start > -5700 && summary.finish < -6500;
  if(first<0 || !crossed || summary.ended || !summary.published ||
      (slow ? summary.noCentre>=5 : summary.noCentre>0)) process.exitCode=1;
}
try{
  for(const south of [false,true])for(const slow of [false,true]){
    const b=await open();
    try{await run(b,south,slow);}catch(e){console.error(e);process.exitCode=1;}finally{await b.close();}
  }
}finally{await server.close();}
