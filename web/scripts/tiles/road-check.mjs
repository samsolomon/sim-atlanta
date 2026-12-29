// node web/scripts/tiles/road-check.mjs BUILD DIRECTORY low-day high-night ...
import {preview} from 'vite';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {open,sleep} from './cdp.mjs';

const [app,dir,...runs]=process.argv.slice(2);
mkdirSync(dir,{recursive:true});
const server=await preview({configFile:false,build:{outDir:resolve(app)},logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{await browser?.close();await server.close();process.exit(124)});

async function check(run) {
  const [tier,time]=run.split('-');
  const {send,evaluate}=browser;
  const junctions=process.env.ROAD_JUNCTIONS==='1';
  const cam=junctions ? [2385,-10385,143,62,640] : [2197,-10498,60,60,240];
  const snap=async name=>{
    const stats=await evaluate(`(()=>{
      const t=stripTest,b=t.bridge,r=b.runtime,l=r.atlas.road;
      return {target:t.cityView.target(),sharp:[...r.railAreas.keys()],road:l?.mesh.geometry.drawRange.count/3,
        visible:l?.mesh.visible, warning:document.body.innerText.includes('ground colours'),ledger:r.selection.total(),
        triangles:t.renderer.info.render.triangles,draws:t.renderer.info.render.calls}
    })()`);
    console.log(JSON.stringify({run,name,...stats}));
    if((!process.env.ROAD_CONTROL && (!stats.visible||!stats.road))||stats.warning)throw Error('Road or ground missing');
    writeFileSync(resolve(dir,run+'-'+name+'.jpg'),Buffer.from(
      (await send('Page.captureScreenshot',{format:'jpeg',quality:90})).data,'base64'));
  };
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=0.001&q='+tier+
    '&t='+(time==='summer'?'2027-07-08T14:04:00-04:00':'2027-01-08T'+(time==='day'?'14:04':'21:11')+':00-05:00')+'&cam='+cam});
  const wait=async(expr,ms)=>{
    const end=Date.now()+ms;
    do { await sleep(100); if(await evaluate(expr))return; } while(Date.now()<end);
    throw Error('Timeout '+expr+JSON.stringify(await evaluate('window.stripTrace?.filter(e=>e[1]=="refusal").slice(-4)')));
  };
  await wait('!!window.stripTest?.bridge.runtime.detail',45000);
  await sleep(1600);
  const move=async([x,z,bearing,tilt,distanceM])=>evaluate(
    'stripTest.cityView.lookAt('+x+','+z+','+JSON.stringify({bearing,tilt,distanceM})+');true');
  if (junctions) {
    const cameras=[cam,[2197,-10498,60,60,600],[2997,-9698,60,60,600],
      [2997,-8898,60,60,600],[2997,-8098,60,60,600],[2997,-7298,60,60,600]];
    for (const [i,view] of cameras.entries()) {
      if (i) {
        await move(view);
        await wait('!!stripTest.bridge.runtime.detail',12000);
        await sleep(1200);
      }
      const name=i ? 'junction-'+i : 'lenox';
      await snap(name+'-sharp');
      await evaluate('stripTest.bridge.reclaim();true');
      await sleep(420);
      if (await evaluate('stripTest.bridge.runtime.railAreas.size')) throw Error('Detail still mounted');
      await snap(name+'-base');
    }
    return;
  }
  if (process.env.ROAD_WALK==='1') {
    // One camera step per captured frame. Also follow every intervening
    // render so a dropped base or empty selection cannot hide between shots.
    await evaluate(`(()=>{
      const t=stripTest,r=t.bridge.runtime,road=r.atlas.road;
      window.walk={frames:0,missing:0,gaps:0,switches:[],last:'',reindexes:0,version:road.mesh.geometry.index.version};
      function sample(){
        const w=window.walk;
        w.frames++;
        if (w.version!==road.mesh.geometry.index.version) {
          w.version=road.mesh.geometry.index.version;
          w.reindexes++;
        }
        if (!road.mesh.visible || !road.mesh.parent || !road.mesh.geometry.drawRange.count ||
            r.atlas?.road!==road) w.missing++;
        const p=t.cityView.target(),key=[...r.railAreas.keys()].sort().join(',');
        if (!key)w.gaps++;
        if (w.last!==key) {
          w.switches.push([w.frames,p.x,p.z,key,road.mesh.geometry.drawRange.count/3]);
          w.last=key;
        }
        requestAnimationFrame(sample)
      }
      sample()
    })()`);
    // One 3.9 km pass, then four slower one-metre seam approaches.
    // Approximate centres read from the packet asphalt at 100 m intervals.
    const centres=[2854,2904,2967,3000,2997,2980,2950,2929,2902,2886,
      2882,2882,2895,2915,2925,2950,2956,2970,2973,2956,2980,2951,2943,2919,
      2880,2833,2757,2639,2470,2360,2291,2200,2186,2120,2082,2055,2028,2007,2011,2002];
    for (let i=0;i<=2*(centres.length-1);i++) {
      const x=(centres[Math.floor(i/2)]+centres[Math.ceil(i/2)])/2;
      await move([x,-7300-50*i,325,55,240]);
      await sleep(i ? 150 : 900);
      await snap('approach-'+String(i).padStart(3,'0'));
    }
    // Cross the corner diagonally in 1 m increments. Stop on both sides
    // of the other three seams where a mainline changes quadrants.
    let frame=0;
    for (const [x,z,dx,dz,bearing] of [[2998,-8100,-.3,-1,325],[2960,-8900,.2,-1,325],
        [2860,-9700,-.7,-1,325],[2200,-10500,-1,-1,325]]) {
      for(let i=-12;i<=12;i++) {
        await move([x+dx*i,z+dz*i,bearing,58,240]);
        if(i===-12)await sleep(900);
        await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
        await snap('step-'+String(frame++).padStart(3,'0'));
      }
    }
    await sleep(700);
    console.log(JSON.stringify({run,walk:await evaluate('walk')}));
    return;
  }
  for(const dist of [240,150,400]){
    await move([...cam.slice(0,4),dist]);
    await evaluate('stripTest.bridge.move(2197,-10498,false);true');
    await wait('!!stripTest.bridge.runtime.detail',10000);
    await sleep(800);
    await snap(dist+'-sharp');
    // Remove the children without changing the camera. An actual handoff
    // keeps road detail. Also force its distant form for close inspection.
    await evaluate('stripTest.bridge.reclaim();true');
    await sleep(300);
    await snap(dist+'-base');
    await evaluate('window.road=stripTest.bridge.runtime.atlas.road;window.tick=road.update;road.update=()=>tick.call(road,0,0,3000);true');
    await sleep(300);
    await snap(dist+'-far');
    await evaluate('road.update=tick;true');
  }
  for(const [name,view] of Object.entries({deck:[2998,-8097,190,65,600],cross:[3002,-7900,270,53,360],curve:[2860,-9700,330,60,320]})){
    await move(view);
    await sleep(1300);
    await snap(name);
  }
}

try {
  for(const run of runs) {
    browser=await open();
    try {await check(run)}finally{await browser.close();browser=undefined}
  }
}finally{await server.close()}
