// Run under the Studio timed lock on a staged camera-test build.
// node web/scripts/tiles/lab-spare.mjs BUILD > samples.jsonl
import { resolve } from 'node:path';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';

const host=process.argv.includes('--host');
const views = host ? {
  deck: [[-341,-4465,-154,82,150],[-287,-4425,-138,79,700],[-397,-4438,-175,80,620],[-345,-4318,-138,67,1287]],
  yards: [[-219,-4094,-67,68,410],[-219,-4094,113,60,220],[-327,-4075,8,74,180]],
  bridge: [[-172,-4146,-95,78,230],[-29,-4183,100,65,410],[110,-4225,-80,60,300]],
} : {
  village: [[1082,-9509,30,50,220],[1100,-9547,205,60,210],[1250,-9300,0,53,540],[1100,-9730,180,53,400]],
  piedmont: [[1869,-9988,32,52,215],[1869,-9988,212,55,540],[2085,-9451,32,52,205],[1600,-9700,30,52,800]],
  tower: [[1720,-10659,160,60,230],[1950,-10450,0,53,540],[2050,-10250,245,60,300],[2090,-10600,180,53,800]],
  lenox: [[2611,-10468,209,72,170],[2684,-10281,150,52,900],[2920,-10055,238,65,150],[2500,-10510,40,53,540]],
  south: [[318,-8180,250,60,150],[578,-8800,307,60,150],[578,-8800,300,53,540],[318,-8180,6,53,540]],
  phipps: [[2600,-11070,122,72,300],[2690,-10990,215,52,800],[2600,-10900,0,53,540],[2770,-10800,180,60,160]],
};
const server = await preview({configFile:false,build:{outDir:resolve(process.argv[2])},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{await browser?.close();await server.close();process.exit(124)});

function instrument(host) {
  const {bridge:b,renderer:r,cityView:v}=window.stripTest, l=b.runtime.selection;
  let peak={triangles:0,bytes:0,draws:0,programs:0};
  function record() {
    const cost=l.total();
    for(const k of Object.keys(cost)) peak[k]=Math.max(peak[k],cost[k]);
    peak.programs=Math.max(peak.programs,r.info.programs.length);
  }
  for(const fn of ['replace','charge']) {
    const call=l[fn].bind(l);
    l[fn]=(...args)=>{const result=call(...args);record();return result;};
  }
  window.visit=async ([x,z,bearing,tilt,distanceM])=>{
    peak={triangles:0,bytes:0,draws:0,programs:0};
    v.lookAt(x,z,{bearing,tilt,distanceM});
    const start=performance.now();
    let stable=0;
    while(performance.now()-start<18500){
      await new Promise(requestAnimationFrame);
      record();
      const target=v.target();
      if(!v.pendingTarget() && Math.hypot(target.x-x,target.z-z)<2 && (host || b.runtime.detail) && !l.jobs.size) stable++;
      else stable=0;
      if(stable>=25 && performance.now()-start>1100) break;
    }
    const calls=[],triangles=[];
    if(host)for(let i=0;i<31;i++) {
      await new Promise(requestAnimationFrame);
      record();
      calls.push(r.info.render.calls);
      triangles.push(r.info.render.triangles);
    }
    const median=a=>a.sort((x,y)=>x-y)[15];
    const render=host?{calls:median(calls),triangles:median(triangles),geometryMiB:window.__perf.report(true).memory.total.geometryMB}:undefined;
    return {render,target:v.target(),stable,peak,final:l.total(),programs:r.info.programs.length,areas:[...b.runtime.railAreas.keys()],
      tickets:[...l.external.keys()],pending:!!v.pendingTarget(),missed:b.missed};
  };
}

try {
  for(const tier of ['low','high']) for(const [season,time] of [['spring','2027-03-30T18:02:22Z'],['winter','2026-12-25T01:03:23Z']]) {
    browser=await open();
    try {
      const {evaluate,send}=browser;
      const route=Object.entries(views).flatMap(([area,cams])=>cams.map(cam=>({area,cam})));
      if(season==='winter')route.reverse();
      await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
      await send('Page.navigate',{url:server.resolvedUrls.local[0]+'?view=city&east=1&clean&perf=silent&weather=clear&speed=0.001&q='+tier+'&t='+time+'&cam='+route[0].cam});
      await sleep(600);
      for(let i=0;i<240;i++){
        if(await evaluate('!!window.stripTest?.bridge?.ready && !stripTest.cityView.pendingTarget() && '+
            (host?'window.__perf.report(false).phases.some(p=>p.name==="city:prewarmed")':'!!stripTest.bridge.runtime.detail')))break;
        await sleep(250);
      }
      await sleep(3500);
      await evaluate('('+instrument+')('+host+');true');
      for(const {area,cam} of route){
        const sample=await evaluate('visit('+JSON.stringify(cam)+')');
        console.log(JSON.stringify({tier,season,area,cam,...sample}));
      }
    } finally {await browser.close();browser=undefined;}
  }
} finally {await server.close();}
