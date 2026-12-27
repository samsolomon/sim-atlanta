import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {connectCdp,withOwnedTarget} from '../device-gate/a16-cdp.mjs';
import {exercise,ObservationMiss} from './actions.mjs';
import {schedule,judge} from './gate.mjs';

const [device,row,out,rootArg] = process.argv.slice(2);
const studio = device==='studio';
if (!out || (!studio && (rootArg || !/^[1-9]\d{3,4}$/.test(device)))) {
  throw Error('run.mjs CDP_PORT ROW NEW_OUTPUT or run.mjs studio ROW NEW_OUTPUT SERVE');
}
const plan=schedule(row,studio);
const base=resolve(import.meta.dirname,'../..');
const root=resolve(rootArg??base+'/serve');
const build=studio?'Studio smoke':JSON.parse(readFileSync(base+'/BUILD.json')).head;
readFileSync(root+'/index.html');
mkdirSync(out);
const save=(name,value)=>writeFileSync(out+'/'+name+'.json',JSON.stringify(value,null,2)+'\n',{flag:'wx'});
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',wasm:'application/wasm',
  png:'image/png',svg:'image/svg+xml',webp:'image/webp',jpg:'image/jpeg'};
const server=createServer((req,res)=>{
  let data,file;
  try {
    const path=new URL(req.url,'http://localhost').pathname;
    file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if (!file.startsWith(root+'/')) return res.writeHead(403).end();
    data=readFileSync(file);
  } catch { return res.writeHead(404).end(); }
  res.writeHead(200,{'Content-Type':types[file.split('.').pop()]??'application/octet-stream',
    'Content-Length':data.length,'Cache-Control':'no-store'});
  res.end(data);
});

let cdp,chrome;
const summary=[];
try {
  server.listen(studio?0:5589,'127.0.0.1');
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  if (studio) {
    const {launchChrome}=await import('../../scripts/chrome-cdp.mjs');
    chrome=await launchChrome('strip-camera-kit-',['--headless=new','--enable-precise-memory-info',
      '--ignore-gpu-blocklist','--enable-unsafe-swiftshader']);
  }
  cdp=await connectCdp(chrome?.port??Number(device));
  for (const [index,mode] of plan.entries()) {
    const result={build,row,mode,index,phases:[]};
    console.log(new Date().toISOString(),row,index,mode);
    try {
      await withOwnedTarget(cdp,origin,async session=>{
        const end=Date.now()+300000;
        function send(method,params={}) {
          const remaining=end-Date.now();
          if (remaining<=0) throw Error('300 s load deadline');
          return cdp.send(method,params,session,Math.min(30000,remaining));
        }
        async function ev(expression) {
          const reply=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
          if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description??reply.exceptionDetails.text);
          return reply.result.value;
        }
        if (studio) await send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
        let timer;
        try {
          await Promise.race([exercise(send,ev,origin,result),new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(Error('300 s load deadline')),300000);
          })]);
        } catch (error) {
          try { result.diagnostic=await ev(`({pose:window.q?.pose(),info:window.q?.report(),ready:window.strip?.ready,
            requests:window.attempts,areas:[...(window.__cityDev?.areas()?.keys()??[])],
            held:[...(window.strip?.ledger.held.keys()??[])],pending:[...(window.strip?.ledger.pending??[])].map(v=>v.id)})`); }
          catch {}
          if (!(error instanceof ObservationMiss) || !result.diagnostic?.requests) throw error;
          result.timeout=error.message;
          if (result.active) result.phases.push(await ev('q.finish()'));
        } finally { clearTimeout(timer); }
      },next=>{cdp=next;});
      result.verdict=judge(result);
      summary.push(result.verdict);
      console.log(JSON.stringify(result.verdict));
      if (result.verdict.misses.length) process.exitCode=2;
    } catch (error) {
      result.error=error.message;
      process.exitCode=1;
      throw error;
    } finally { save(index+'-'+mode,result); }
  }
  save('summary',{build,row,studio,summary});
} finally {
  cdp?.close();
  server.close();
  server.closeAllConnections();
  await chrome?.close();
}
