// node overlap.mjs FROZEN_KIT PACKETS OUTPUT TIER
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {open,sleep} from '../cdp.mjs';
import {installOverlap} from './overlap-page.mjs';

const [kit,pack,out,tier]=process.argv.slice(2);
const control=process.argv[6]==='control';
const root=resolve(kit,'serve'),packet=JSON.parse(readFileSync(join(pack,tier+'.json')));
packet.control=control;
packet.covers=JSON.parse(readFileSync(join(pack,'covers.json')));
const build=JSON.parse(readFileSync(join(kit,'BUILD.json')));
if(build.mode!=='camera-test'||!['low','high'].includes(tier))throw Error('Expected camera kit and tier');
mkdirSync(out);
const server=createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+'/'))return res.writeHead(403).end();
  try{
    const body=readFileSync(name==='/ga400.bin'?join(pack,tier+'.bin'):Object.values(packet.covers).some(v=>'/'+v.file===name)?join(pack,name.slice(1)):file);
    const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm'};
    res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]??'application/octet-stream',
      'Content-Length':body.length,'Cache-Control':'no-store'});
    res.end(body);
  }catch{res.writeHead(404).end();}
});
let browser;
try{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  browser=await open();
  const {send,evaluate:ev}=browser;
  await send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
  const url='http://127.0.0.1:'+server.address().port+'/?view=city&clean=1&east=1&tiles=candidate&speed=0&q='+tier+
    '&t=2026-11-20T13:20:00-05:00&cam=2650,-6100,-90,53,540';
  await send('Page.navigate',{url});
  async function until(expr,ms){
    const stop=Date.now()+ms;
    while(Date.now()<stop){if(await ev(expr))return true;await sleep(100);}
    return false;
  }
  if(!await until('window.strip?.ready && window.__cityDev?.areas().size>=10 && __cityDev.areas().has("east-s1") && strip.ledger.held.has("near/east-s1") && !strip.ledger.pending.size',75000))
    throw Error('S1 opening '+browser.logs.slice(-4));
  await ev('('+installOverlap+')('+JSON.stringify(packet)+',"'+tier+'")');
  await send('HeapProfiler.enable');
  async function phase(name,action,ready='true',reverse=false){
    await ev('probe.begin("'+name+'")');
    const collections=[];
    let done=false;
    const sample=async()=>{
      while(!done){
        await sleep(1000);
        if(done)return;
        const t=await ev('performance.now()');
        await send('HeapProfiler.collectGarbage');
        collections.push(await ev('({t:'+t+',end:performance.now(),bytes:performance.memory.usedJSHeapSize,geometry:strip.priceBytes(strip.scene,true)})'));
      }
    };
    const sampling=sample();
    const result=await ev(action);
    const arrived=await until(ready,reverse?10000:45000);
    if(arrived){
      await sleep(400);
      await until('strip.finished!=null&&!strip.ledger.pending.size',8000);
      await ev('Promise.resolve(strip.filling).then(()=>true)');
      await sleep(550);
    }
    const data=await ev('probe.finish()');
    done=true;await sampling;
    const shot=await send('Page.captureScreenshot',{format:'png'});
    writeFileSync(join(out,name+'.png'),Buffer.from(shot.data,'base64'));
    await send('HeapProfiler.collectGarbage');
    const afterGC=await ev("performance.memory.usedJSHeapSize");
    const heap=await send('Runtime.getHeapUsage');
    writeFileSync(join(out,name+'.json'),JSON.stringify({...data,collections,build:build.head,arrived,result,afterGC,heap}));
    const f=data.frames.at(-1);
    console.log(name,arrived,result,data.target,data.total,data.held,data.s1,data.peakBare,
      f&&[f.programs,f.textures,f.decoded,f.uploaded],data.fullR16Extra);
    if(!arrived||!result||data.failures.length||data.pending||data.armed.length||!f)throw Error('Unsettled '+name);
    if(reverse&&data.bad)throw Error('Reverse coverage stop '+name+' '+data.peakBare);
    if(data.frames.some(f=>f.free.some(n=>n<0)))throw Error('Selection miss');
    return data;
  }
  const at=(x,z)=>'!__studyCity.pendingTarget() && Math.hypot(__studyCity.target().x-'+x+',__studyCity.target().z-('+z+'))<1';
  const near=' && strip.ledger.held.has("near/r16") && __cityDev.areas().has("r16")';
  const north=' && !strip.ledger.held.has("near/r16") && strip.live.size>0';
  // The west core keeps compiling while S1 is visible. Compare the
  // injection only after both its textures and programs have settled.
  let prev='',stable=0;
  for(let i=0;i<90&&stable<6;i++){
    await sleep(350);
    const now=await ev('JSON.stringify([__cityDev.renderer.info.memory.textures,__cityDev.renderer.info.programs.length,__cityDev.areas().size,strip.ledger.pending.size])');
    stable=now===prev?stable+1:0;prev=now;
  }
  if(stable<6)throw Error('Unstable opening');
  const start=await phase('s1','true');
  const detail=await phase('s1-detail','probe.mount(false)');
  if(detail.frames.at(-1).programs>start.frames.at(-1).programs||detail.frames.at(-1).textures>start.frames.at(-1).textures)
    throw Error('Inspect additional material or texture');
  await phase('construct','probe.move(1000,-6400)',at(1000,-6400)+near);
  for(const dist of [540,800,1600,2200])
    await phase('north-'+dist,'probe.move(1000,-6450,0,'+dist+')',at(1000,-6450)+near);
  await phase('junction','probe.move(3110,-7655,35,540)',at(3110,-7655)+north);
  await phase('junction-detail','probe.mount(false)');
  await phase('junction-batch','probe.release();probe.mount(true)');
  await phase('inside','probe.move(200,-9300,0)',at(200,-9300)+north);
  await phase('inside-detail','probe.mount(true)');
  if(!control){
    await phase('back','probe.move(1000,-6400)',at(1000,-6400)+near,true);
    await phase('reverse','probe.move(200,-9300,0)',at(200,-9300)+north,true);
    await phase('readmit','probe.mount(true)','true',true);
  }
}finally{
  try{await browser?.close();}finally{server.close();}
}
