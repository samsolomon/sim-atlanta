/** Real City cuts, with no forced uploads. Use the Studio timed lock. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {open,sleep} from './cdp.mjs';
const [dir,base]=process.argv.slice(2);
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local only');
mkdirSync(dir,{recursive:true});
let failed=false;
for(const tier of ['low','high']){
  const control=new Map();
  for(const [arm,width] of [['current',1],['candidate',1],['candidate',2]]){
    const b=await open(),id=[tier,arm,width].join('-');
    try{
      await b.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
      await b.send('Page.navigate',{url:base+'/?view=city&clean&perf=1&speed=0&t=2026-11-20T13:20:00-05:00&east=1&q='+tier+'&tiles='+arm+'&workers='+width+'&cam=1795,1170,-90,53,430'});
      for(const [name,cam] of [['cherokee',null],['3km',[-90,53,3000,1795,1170]],['10km',[0,25,10000,1250,-2500]]]){
        if(cam)await b.evaluate('__setView('+cam+')');
        const start=Date.now();
        let last='',stable=0,frame;
        while(Date.now()-start<90000){
          await sleep(250);
          frame=await b.evaluate(`(()=>{
            const d=window.__cityDev;
            if(!d?.eastFar||!d.areas())return;
            const a=window.tileAudit;
            return {areas:[...d.areas().keys()].sort(),geometry:d.renderer.info.memory.geometries,
              camera:d.camera.position.toArray(),programs:d.renderer.info.programs.length,
              far:Array.from({length:11},(_,i)=>'east-s'+(i+1)).filter(id=>d.eastFar.shows(id)),
              tilePrograms:window.tilePrograms??0,generation:a?.generation,packets:window.tileLog?.length,held:a?.selected,queued:a?.pending};
          })()`);
          if(!frame||frame.areas.length<10||frame.queued||(!cam&&!frame.far.includes('east-s11'))){stable=0;continue;}
          const key=JSON.stringify(frame);
          stable=key===last?stable+1:1;
          last=key;
          if(stable>=9&&Date.now()-start>(cam?6000:12000))break;
        }
        if(stable<9)throw Error('Unsettled '+id+' '+name);
        const stats=await b.evaluate('window.__perf.captureDraws({limit:0})');
        if(!stats?.total.tri)throw Error('Missing draw telemetry');
        const audit=await b.evaluate('window.tileAudit??null');
        const key=id+'-'+name;
        const result={frame,stats,audit};
        writeFileSync(dir+'/'+key+'.json',JSON.stringify(result));
        writeFileSync(dir+'/'+key+'.png',Buffer.from((await b.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
        if(arm==='current')control.set(name,result);
        const ref=control.get(name);
        const delta=Math.abs(stats.total.tri/ref.stats.total.tri-1);
        const errors=[];
        if(frame.programs>ref.frame.programs)errors.push('programs');
        if(delta>.2)errors.push('triangles');
        if(JSON.stringify(frame.areas)!==JSON.stringify(ref.frame.areas)||JSON.stringify(frame.far)!==JSON.stringify(ref.frame.far))errors.push('coverage');
        if(frame.camera.some((v,i)=>Math.abs(v-ref.frame.camera[i])>.05))errors.push('camera');
        if(arm!=='current'&&(!frame.packets||!audit?.firstColour||audit.firstColour>8000))errors.push('opening');
        if(audit&&frame.far.some(row=>!frame.held.includes(row)))errors.push('coarse visible row');
        if(frame.tilePrograms>ref.frame.tilePrograms||audit?.rejected.some(r=>r.reason==='compile'))errors.push('late compile');
        failed||=!!errors.length;
        console.log(key,stats.total.tri,stats.total.calls,frame.programs,audit?.firstColour,audit?.skippedTriangles,audit?.rejected,errors);
      }
    }finally{
      try{writeFileSync(dir+'/'+id+'.log',b.logs.join('\n'));}finally{await b.close();}
    }
  }
}
if(failed)process.exitCode=1;
