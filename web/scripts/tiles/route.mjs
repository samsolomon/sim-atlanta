/** A complete jump, pan, seam pair and return in one disposable local tab. */
import {mkdirSync,writeFileSync} from 'node:fs';
import {open,sleep} from './cdp.mjs';
const [root,base,...arms]=process.argv.slice(2);
if(!['localhost','127.0.0.1'].includes(new URL(base).hostname))throw Error('Local only');
mkdirSync(root,{recursive:true});
const rows=[-6100,-5300,-4500,-3700,-2900,-2215,-1615,-910,-120,690,1300];
const views=[
  ['start',1795,1170,430],['cross',1990,1170,430],['back',1795,1170,430],
  ...rows.map((z,i)=>['s'+(i+1),2650,z,540]),
  ['seam',2650,-3300,540],['seam2',2650,-1300,540],['r16',800,-6030,650],
  ['station-edge',1000,-5700,300],['s2-edge',1800,-5300,300],['south',700,1300,500],['return',2650,-6100,540],['board',1250,-2500,10000],
];
let failures=0;
for(const tier of ['low','high'])for(const arm of arms){
  const id=tier+'-'+arm;
  const b=await open();
  try{
    await b.send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`{
      const log=console.error;
      console.error=(...args)=>{
        if(String(args[0]).includes('Computed radius is NaN')){
          const g=args[1],a=g?.attributes?.position?.array;
          console.warn('Invalid bounds',g?.name,g?.type,a?.length,a?.findIndex(x=>!Number.isFinite(x)),new Error().stack);
        }
        log.apply(console,args);
      };
    }`});
    await b.send('Page.navigate',{url:base+'/?view=city&clean&east=1&q='+tier+'&tileAudit=1&tiles='+arm+'&speed=0&t=2026-11-20T13:20:00-05:00&cam=1795,1170,-90,53,430'});
    let cursor=0;
    for(const [name,x,z,dist] of views){
      if(name!=='start'){
        await b.evaluate('__setView('+[name==='board'?0:-90,name==='board'?25:53,dist,x,z]+')');
      }
      const start=Date.now();
      let stable=0,last='',s;
      while(Date.now()-start<45000){
        await sleep(250);
        s=await b.evaluate(`(()=>{
          const d=window.__cityDev,a=window.tileAudit;
          if(!d?.eastFar||!d.areas())return;
          const info=d.renderer.info;
          let coarse=0,white=0;
          d.scene.traverseVisible(o=>{if(o.isMesh&&o.userData.placeholder){
            coarse++; if(!o.geometry.attributes.color||!o.material.vertexColors)white++;
          }});
          return {areas:[...d.areas().keys()].sort(),far:d.eastFar.rows.filter(id=>d.eastFar.shows(id)).sort(),
            camera:d.camera.position.toArray(),target:d.controls.target.toArray(),geo:info.memory.geometries,
            programs:info.programs.length,calls:info.render.calls,triangles:info.render.triangles,
            pending:a?.pending,generation:a?.generation,selection:a?.selected,cost:a?.cost,first:a?.firstColour,
            rejects:a?.rejected.slice(-5),eventCount:window.tileHistory?.length,events:window.tileHistory?.slice(${cursor}),white,coarse};
        })()`);
        if(!s||s.pending||s.areas.length<3){stable=0;continue;}
        const key=JSON.stringify([s.areas,s.far,s.geo,s.camera.map(Math.round),s.generation,s.selection]);
        stable=key===last?stable+1:1;
        last=key;
        if(stable>=9&&Date.now()-start>(name==='start'?12000:4500))break;
      }
      if(!s)throw Error('Missing scene '+name);
      const errors=[];
      if(stable<9)errors.push('unsettled');
      if(/^s\d+$/.test(name)&&!s.areas.includes('east-'+name))errors.push('missing near');
      if(name==='return'&&!s.areas.includes('east-s1'))errors.push('missing S1');
      if(name==='r16'&&!s.areas.includes('r16'))errors.push('missing R16');
      if(name==='south'&&!s.areas.includes('summerhill-north'))errors.push('missing summerhill');
      if(arm!=='current'&&name==='seam'&&!['east-s4','east-s5'].every(k=>s.areas.includes(k)))errors.push('pair');
      if(arm!=='current'&&name==='seam2'&&!['east-s7','east-s8'].every(k=>s.areas.includes(k)))errors.push('pair');
      if(arm!=='current'){
        cursor=s.eventCount;
        if(s.white)errors.push('white');
        if(s.events.some(e=>e.match===false))errors.push('fingerprint');
        if(!s.first||s.first>8000)errors.push('colour');
        if(s.programs>(tier==='high'?97:83))errors.push('program');
      }
      if(errors.length)failures++;
      console.log(id,name,s.programs,s.calls,s.areas.filter(k=>k.startsWith('east-')),s.coarse,s.white,errors);
      const path=root+'/'+id+'-'+name;
      writeFileSync(path+'.json',JSON.stringify({...s,errors}));
      writeFileSync(path+'.png',Buffer.from((await b.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    if(arm==='current')continue;
    if(b.logs.some(line=>line.includes('Invalid bounds')))failures++;
    await b.evaluate('__setView(-90,53,540,2650,-4500); setTileDate("2026-12-24T13:20:00-05:00")');
    await sleep(8000);
    const history=await b.evaluate('window.tileHistory');
    writeFileSync(root+'/'+id+'-history.json',JSON.stringify(history));
    if(!history.some(e=>e.event==='mount'&&e.day===358)||history.some(e=>e.match===false))failures++;
    const recovered=await b.evaluate(`new Promise(resolve=>{
      const d=window.__cityDev,gl=d.renderer.getContext(),ext=gl.getExtension('WEBGL_lose_context');
      if(!ext){resolve(false);return;}
      const timer=setTimeout(()=>resolve(false),15000);
      gl.canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve(true)},{once:true});
      ext.loseContext();setTimeout(()=>ext.restoreContext(),400);
    })`);
    await sleep(4500);
    const draws=await b.evaluate('window.__cityDev.renderer.info.render.calls');
    if(!recovered||!draws)failures++;
    console.log(id,'context restored',recovered,draws,'holiday',history.at(-1));
    writeFileSync(root+'/'+id+'-restore.png',Buffer.from((await b.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
  }finally{
    try{writeFileSync(root+'/'+id+'.log',b.logs.join('\n'));}finally{await b.close();}
  }
}
console.log('route failures',failures);
if(failures)process.exitCode=1;
