/** Run a comparison against the private preview. One owned CDP target per invocation. */
import {stopDelay} from './route-delay.mjs';
import {open,sleep} from './cdp.mjs';
import {mkdirSync,writeFileSync as write} from 'node:fs';
const F=process.env.I285_EVIDENCE;
if(!F)throw Error('Set I285_EVIDENCE to a directory outside the site');
mkdirSync(F,{recursive:true});
const [, ,tier='low',mode='route',arm='candidate',clock='day']=process.argv
if(!['high','low'].includes(tier)||!['photo','route','quick'].includes(mode)||
   !['current','equal','candidate'].includes(arm)||!['day','night'].includes(clock))throw Error('Invalid route');
const id=[tier,mode,arm,clock].join('-')
const b=await open(),ev=b.evaluate
try{
 await b.send('Emulation.setDeviceMetricsOverride',mode==='photo'?{width:1440,height:900,deviceScaleFactor:1,mobile:false}:{width:384,height:692,deviceScaleFactor:2.8125,mobile:true})
 await b.send('Page.addScriptToEvaluateOnNewDocument',{source:'window.timings=[];function frame(t){timings.push(t);requestAnimationFrame(frame)}requestAnimationFrame(frame)'})
 await b.send('Page.navigate',{url:'http://127.0.0.1:5525/?view=city&clean&east=1&q='+tier+'&tiles='+arm+'&speed=0&t=2026-11-20T'+(clock==='day'?'13':'22')+':20:00-05:00&cam=2650,-6100,-90,53,540'})
 for(let k=0;k<120;k++){
 await sleep(400)
 if(await ev('!!(window.strip?.ready&&window.__cityDev&&window.__setView)'))break
 if(k%15===14)console.log('boot',await ev('[!!window.strip,window.strip?.failures,!!window.__cityDev,window.tileAudit?.selected]'))
 }
 console.log('ready',await ev('[strip.ready,window.tileAudit?.firstColour,strip.failures,strip.parents.size,strip.ledger.total()]'))
 if(!await ev('!!strip.ready'))throw Error("missing base")
 // Match the original cost study's extended trace. Slot four was a
 // separate diagnostic. Include pending tickets across reservation events.
 await ev(`(()=>{
   const l=strip.ledger,reserve=l.reserve.bind(l);
   l.reserve=spec=>{
     const token=reserve(spec);
     if(token)strip.peak.at(-1).push(null,strip.current,Array.from(l.pending,t=>t.id));
     return token;
   };
 })()`)
 const route=[[2650,-6100],[2650,-6450],[2650,-6550],[2600,-7700],[1000,-7700],[2600,-10100],[2600,-10500],[2600,-10900]]
 const back=route.slice(0,-1).reverse()
 const photos={"lenox":[2570,-10450,-33,51,1400],"station":[2104,-10460,27,48,810],"village":[1050,-9570,-22,52,840],"corner":[2200,-10500,0,32,960],"south":[2650,-6450,0,35,580],"north":[2650,-6550,0,35,580],"board":[1250,-4900,0,12,34000,0.79]}
 const walk=[...route,...back,[900,-6000],[900,-6450],[900,-6550],[1000,-7700],[900,-6550],[900,-6450],[900,-6000],[900,-6550],[1400,-7300],[2200,-8100],[3000,-8900],[3200,-10500],['fast'],[2200,-10500],[1250,-4900,0,20,22000]]
 const views=mode==='photo'?Object.entries(photos):mode==='quick'?[route[0],route[4],[2200,-10500],[900,-6550],[900,-6450]]:walk
 const list=[]
 for(let item of views){
 let name=list.length
 if(mode==='photo')[name,item]=item
 if(item[0]==='fast'){
 for(const [x,z] of [[-600,-10900],[3250,-7650],[1000,-7700],[2600,-10900],[1000,-7700],[2650,-6450]]){
 await ev('__setView(-90,53,540,'+x+','+z+')');await sleep(55)
 }
 item=[2600,-10100]
 }
 const [x,z,az=-90,tilt=53,dist=540,zoom=1]=item
 const requested=await ev('strip.current='+JSON.stringify(name)+';__setView('+[az,tilt,dist,x,z,zoom]+');performance.now()')
 let stable=0,last='',a
 for(let k=0;k<155;k++){
 await sleep(150)
 a=await ev(`(()=>{const s=strip,d=__cityDev,l=s.ledger,i=d.renderer.info;return {names:s.wanted,live:[...s.live],pending:l.pending.size,held:[...l.held.keys()],target:d.controls.target.toArray(),areas:[...d.areas().keys()],programs:i.programs.length,draws:i.render.calls,tris:i.render.triangles,geo:i.memory.geometries,gen:l.generation,cost:l.total(),failed:s.failures,stopped:s.stopped,finished:s.finished,refusals:s.refusals??0,cover:[...s.parents].filter(([key,p])=>Number(p.visible)+Number(s.live.has(key))+Number(!!s.standby.get(key)?.published)!==1).length}})()`)
 a.delay=stopDelay(requested,a.stopped,a.finished)
 const key=JSON.stringify([a.held,a.areas,a.gen,a.live,a.geo,a.programs])
 stable=last===key&&!a.pending&&a.delay!==null?stable+1:0;last=key
 if(stable>=9)break
 }

 list.push({name,x,z,stable,...a})
 console.log(name,x,z,stable,a.target.map(Math.round),a.delay,a.live,a.cover,a.programs,(a.cost.bytes/1048576).toFixed(2),a.failed)
 write(F+'/'+id+'.json',JSON.stringify({list,...await ev('({retired:[...strip.covers?.retired??[]],ready:strip.ready,first:window.tileAudit?.firstColour,peak:strip.peak,rejected:strip.ledger.rejected,timings})')}))
 if(mode!=='route')write(F+'/'+id+'-'+name+'.png',Buffer.from((await b.send('Page.captureScreenshot',{format:'png'})).data,'base64'))
 if(a.failed.length||stable<9||a.cover)throw Error('failed stop')
 }
 if(b.logs.some(v=>v.startsWith('EXCEPTION')))throw Error('Page exception')
}catch(e){console.error(b.logs.slice(-5));throw e}finally{await b.close()}
