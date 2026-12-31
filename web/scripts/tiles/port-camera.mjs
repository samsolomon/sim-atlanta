// Studio diagnostic for a local candidate.config.ts --mode camera-test build.
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, sleep } from './cdp.mjs';

const [source, dir, output, tier, mode = 'history'] = process.argv.slice(2);
const origin = new URL(source);
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
assert.ok(['low','high'].includes(tier));
assert.ok(['history','shots','once','always','reverse','share','follow','missing','summerhill','eastwalk'].includes(mode));
mkdirSync(output,{recursive:true});
const probe = readdirSync(join(dir,'assets')).find(name=>/^probe-.*\.js$/.test(name));
assert.ok(probe);
const b = await open(), {send,evaluate:ev} = b;
const until = async (condition, budget=40000) => {
  const end = Date.now()+budget;
  while (Date.now()<end) {
    await sleep(100);
    if (await ev(condition)) return;
  }
  throw Error(condition+' '+JSON.stringify(await ev('window.readPose?.()')));
};

async function sample(path) {
  const {prepareGround,visibleGround} = await import(path);
  const {bridge,camera,cityView:c,mosaic,eastFar,renderer} = stripTest;
  const rt = bridge.runtime;
  const parents = new Map();
  const index = {rows:bridge.rows, shared:{}};
  for (const [key,tile] of rt.atlas.tiles) {
    // Read positions directly from the packed draw, even for currently
    // masked triangles. Project only this leaf's original index range.
    const {mesh,offset,count,indices} = tile;
    const attr = mesh.geometry.attributes.position;
    const position = new attr.constructor(attr.array.subarray(offset*3,(offset+count)*3),3,true);
    parents.set(key,{tile,geometry:{attributes:{position},index:{array:indices}},
      updateWorldMatrix:()=>mesh.updateWorldMatrix(true,false),matrixWorld:mesh.matrixWorld});
    index.shared[key]={layout:{idx:[0,0,indices.length]}};
  }
  prepareGround(parents.values());
  window.c = c;
  window.readPose = () => ({...c.target(),bearing:c.camera().bearing,distance:c.distance(),pending:c.pendingTarget(),
    near:mosaic.areas.has('r16'),s1:mosaic.areas.has('east-s1'),far:eastFar.rows,
    price:rt.selection.total(),programs:renderer.info.programs.length,detail:rt.detail?.children.length});
  const stats = window.stats = {samples:0,programs:0,maxBare:0,bare:0,holes:0,lost:0,projected:0,peak:[0,0,0],touches:0};
  document.addEventListener('pointerdown',e=>{
    if (e.isTrusted && e.target.tagName==='CANVAS') stats.touches++;
  },true);
  let previous = new Set();
  function frame() {
    const shown = new Set();
    let bare = 0;
    for (const {row,share} of visibleGround(camera,index,parents,true)) {
      stats.projected++;
      const t = parents.get(row.key).tile, d = rt.detail?.getObjectByName(row.key);
      const live = m => !!(m?.visible && m.parent?.visible && m.parent.parent === bridge.root && bridge.root.visible &&
        bridge.root.parent?.isScene && m.geometry.drawRange.count>0 && m.material.map?.image.width);
      const active = t.mesh.geometry.index.array;
      const parent = live(t.mesh) && t.indices.every((v,i)=>active[t.start+i]===v+t.offset);
      const child = live(d);
      if (+parent + +child!==1 || (!parent && t.indices.some((_,i)=>active[t.start+i]!==0))) stats.holes++;
      if (parent) shown.add(row.key);
      if (!parent && !child) {
        bare+=100*share;
        if (previous.has(row.key)) stats.lost++;
      }
    }
    previous = shown;
    stats.bare = bare;
    stats.maxBare = Math.max(stats.maxBare,bare);
    stats.programs=Math.max(stats.programs,renderer.info.programs.length);
    stats.samples++;
    const {bytes,triangles,draws} = rt.selection.total();
    stats.peak = [bytes,triangles,draws].map((v,i)=>Math.max(v,stats.peak[i]));
    requestAnimationFrame(frame);
  }
  frame();
}
function inject(mode) {
  const original = window.fetch;
  window.hits = 0;
  window.fetch = async (input,...args) => {
    if (String(input.url??input).endsWith('/far/east-s1.bin.gz')) {
      hits++;
      if (mode==='reverse' && hits===2) await new Promise(r=>setTimeout(r,2000));
      if (mode!=='once' || hits===1) return new Response('',{status:503});
    }
    return original.call(window,input,...args);
  };
}
const report = {mode,tier,poses:[]};
const record = async label => {
  const pose = await ev('readPose()');
  report.poses.push({label,...pose});
  console.log(label,JSON.stringify(pose));
  return pose;
};
async function landed(x,z,requireNear=false) {
  await until('!c.pendingTarget() && Math.abs(c.target().x-('+x+'))<1 && Math.abs(c.target().z-('+z+'))<1'+
    (requireNear?' && readPose().near':''));
  await sleep(500);
  const pose = await record('landed');
  assert.ok(Math.abs(pose.x-x)<1 && Math.abs(pose.z-z)<1 && (!requireNear || pose.near));
}
const jump = (x,z,bearing=0,distanceM=1600) => ev('c.lookAt('+x+','+z+','+JSON.stringify({bearing,tilt:53,distanceM})+');true');
async function tap(selector) {
  const point = await ev('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await sleep(85);
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await sleep(1800);
}
async function back() {
  const h=await send('Page.getNavigationHistory');
  await send('Page.navigateToHistoryEntry',{entryId:h.entries[h.currentIndex-1].id});
  await sleep(1800);
}
async function run() {
  if (mode==='missing') {
    await send('Network.enable');
    await send('Network.setBlockedURLs',{urls:['*/strip/v1/*']});
  }
  const failure = ['once','always','reverse'].includes(mode);
  if (failure) await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+inject+')("'+mode+'")'});
  await send('Emulation.setDeviceMetricsOverride',{width:384,height:692,deviceScaleFactor:2.8125,mobile:true});
  const cam = mode==='eastwalk'?'2300,-7300,0,53,700':failure?'2650,-6100,-90,53,540':mode==='summerhill'?'0,1300,180,53,1600':
    ['share','missing'].includes(mode)?'200,-9300,0,53,1600':'1000,-6400,180,53,1600';
  await send('Page.navigate',{url:origin.origin+'/?view=city&stripTrace=1&clean=1&speed=0&q='+tier+
    '&t=2026-11-20T13:20:00-05:00&cam='+cam});
  if (mode==='missing') {
    await until("window.stripTest?.bridge && document.body.innerText.includes('Buckhead couldn’t load') && document.querySelector('.a2-notice-retry:not([hidden])')");
    report.paper=await ev("stripTest.cityView.target()");
    assert.ok(Math.hypot(report.paper.x-200,report.paper.z+9300)<1);
    // Cross before either the detailed row or its far form can arrive.
    const steps=await ev(`(()=>{
      const c=stripTest.cityView, result=[];
      c.lookAt(200,-6540);
      for(const sign of [1,-1]) for(let i=0;i<20;i++){
        c.pan(0,sign*50/c.camera().metresPerPixel/1.3);
        result.push(c.target());
      }
      c.lookAt(200,-9300);
      return result;
    })()`);
    for (const [i,p] of steps.entries())
      assert.ok(Math.hypot(p.x-200,p.z-(-6540+50*Math.min(i+1,39-i)))<1);
    await send('Network.setBlockedURLs',{urls:[]});
    await ev("document.querySelector('.a2-notice-retry').click()");
    await until('stripTest.bridge.ready');
    const landed=await ev("stripTest.cityView.target()");
    assert.ok(Math.hypot(landed.x-report.paper.x,landed.z-report.paper.z)<1);
    return;
  }
  await until('!!window.stripTest?.bridge');
  if (mode==='summerhill') await ev('stripTest.cityView.prepareStrip()');
  await until('stripTest.bridge.ready');
  await ev('('+sample+')("/assets/'+probe+'")');
  if (mode==='eastwalk') {
    assert.equal(tier,'high');
    await landed(2300,-7300);
    await until("readPose().detail && !readPose().near");
    await ev(`window.eastCheck={samples:0,gaps:0,changes:[]};
      let last='';
      (function check(){
        const {mosaic,placeholder,eastFar}=stripTest;
        const state=['east-s1','east-s2','east-s3'].map(id=>{
          const area=mosaic.areas.get(id);
          if(area?.group.visible && area.group.parent) return 'near';
          if(eastFar.shows(id)) return 'far';
          const row=placeholder.group.children.find(m=>m.name==='placeholder '+id);
          if(row?.visible && row.parent.visible && row.geometry.drawRange.count>0) return 'base';
          eastCheck.gaps++;
          return 'gap';
        }).join('/');
        if(last!==state) eastCheck.changes.push([performance.now(),c.target().z,state]);
        last=state;eastCheck.samples++;
        requestAnimationFrame(check);
      })();true`);
    let from=-7300;
    for(const [z,id,label] of [[-6450,null,'join'],[-6100,1,'s1'],[-5300,2,'s2'],[-4500,3,'s3'],
        [-5300,2,'back-s2'],[-6100,1,'back-s1'],[-6450,null,'back-join'],[-7300,null,'strip']]){
      const steps=Math.ceil(Math.abs(z-from)/30);
      for(let i=1;i<=steps;i++){
        await jump(2300,from+(z-from)*i/steps,0,700);
        await sleep(46);
      }
      from=z;
      await landed(2300,z);
      if(id) await until("stripTest.mosaic.areas.has('east-s"+id+"')");
      if(label==='strip') await until('readPose().detail');
      await sleep(500);
      await record(label);
      writeFileSync(join(output,label+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    }
    report.east=await ev('eastCheck');
    assert.ok(report.east.samples>0 && !report.east.gaps && !await ev('stats.maxBare'));
  } else if (mode==='summerhill') {
    await until("stripTest.mosaic.areas.has('summerhill-north') && !c.pendingTarget()");
    await sleep(1000);
    await ev(`window.cross=[];
      const row=stripTest.placeholder.group.children.find(m=>m.name==='placeholder summerhill-north');
      (function f(){
        const mounted=stripTest.mosaic.areas.has('summerhill-north');
        cross.push([mounted,row.visible,row.geometry.drawRange.count]);
        if (mounted && cross.length<900) requestAnimationFrame(f);
      })();
      c.glide(0,740);true`);
    await until('cross.some(a=>!a[0] && a[1])');
    const frames=await ev('cross');
    report.overlap=frames.filter(([mounted,visible,n])=>mounted && visible && n>0 && n<frames.at(-1)[2]).length;
    assert.ok(report.overlap>0);
    return;
  } else if (failure) {
    await until('readPose().s1 && hits && !c.pendingTarget()');
    await jump(1000,-6400,180);
    if (mode==='reverse') {
      await until('hits>=2');
      await jump(2650,-6100,-90,540);
      await sleep(4500);
      await landed(2650,-6100);
      assert.ok(await ev('readPose().s1'));
    } else {
      await landed(1000,-6400,true);
      assert.equal(await ev('readPose().far.includes("east-s1")'),mode==='once');
      assert.ok(await ev('hits>=2 && hits<=4'));
      await jump(2650,-6100,-90,540);
      await until('readPose().s1 && !readPose().near');
      await landed(2650,-6100);
    }
  } else {
    if (mode==='share') {
      await landed(200,-9300);
      assert.ok(await ev('c.onBoard(3500,-11300,true) && !c.onBoard(3501,-11300,true) && c.bounds.minZ===-11300'));
      await ev('Array.from(document.querySelectorAll("#city-info button")).find(b=>/full board/i.test(b.textContent)).click();true');
      await landed(1250,-4900);
      assert.ok(await ev('c.distance()>=37759 && stripTest.camera.far>c.distance()+4000-1'));
      await jump(1000,-6400,180);
    }
    await landed(1000,-6400,true);
    if (mode==='history') {
      await tap('[data-view=models]');
      await tap('[data-view=map]');
      const scale=3200*Math.tan(Math.PI*11/180)/692;
      for (let i=0;i<10;i++) {
        const {x,z}=await ev('c.target()');
        if (Math.hypot(x-200,z+9300)<1) break;
        const dx=Math.max(-208,Math.min(208,(200-x)/scale)),dy=Math.max(-490,Math.min(490,(-9300-z)/scale));
        const point=u=>[{x:192+dx*(u-.5),y:346+dy*(u-.5),id:1}];
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:point(0)});
        for (let j=1;j<=18;j++) {
          await sleep(38);
          await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:point(j/18)});
        }
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await sleep(2600);
      }
      await tap('.a2-compass');
      await landed(200,-9300);
      assert.ok(await ev('stats.touches>0 && !readPose().near && Math.abs(readPose().bearing)<1'));
      await back();
      await back();
      await landed(1000,-6400,true);
    }
    if (mode==='shots') for (const distance of [540,800,1600,2200]) {
      await jump(1000,-6450,0,distance);
      await landed(1000,-6450,true);
      assert.ok(await ev('Math.abs(c.distance()-'+distance+')<1 && stats.bare===0'));
      writeFileSync(join(output,tier+'-'+distance+'.jpg'),Buffer.from((await send('Page.captureScreenshot',
        {format:'jpeg',quality:85})).data,'base64'));
    }
    if (mode==='follow') {
      await ev("window.simulatedFix={id:'study-train',tier:'scheduled',x:1100,z:-7700,cars:[{x:1100,z:-7700}],hidden:null};stripTest.follow.start({kind:'train',id:'study-train',tier:'scheduled'});true");
      await landed(1100,-7700);
      await ev('c.pan(50,0);true');
      await until('!stripTest.follow.active && Math.abs(c.target().x-1100)>1');
      await ev("stripTest.follow.start({kind:'train',id:'study-train',tier:'scheduled'});true");
      await landed(1100,-7700);
      await ev('window.simulatedFix=null;true');
      await until('!stripTest.follow.active && stripTest.follow.phase==="lost"');
      await landed(1100,-7700);
      await jump(1000,-6400,180);
      await ev('c.glide(200,-9300);true');
      await sleep(5000);
      await landed(200,-9300);
    }
    await jump(200,-9300);
    await landed(200,-9300);
    await until('!readPose().near && readPose().detail');
    await jump(1000,-6400,180);
    await landed(1000,-6400,true);
    await jump(200,-9300);
    await landed(200,-9300);
  }
  report.stats=await ev('stats');
  const s=report.stats;
  assert.ok(s.samples && (s.projected || mode==='reverse') && s.maxBare<=5 && !s.bare && !s.holes && !s.lost);
  assert.ok(s.programs<=(tier==='low'?83:98));
  assert.ok(s.peak[0]<=(tier==='low'?98:208)*2**20 && s.peak[1]<=(tier==='low'?1500000:5500000) && s.peak[2]<=220);
  if (mode==='history') {
    const dispatches=await ev("stripTrace.filter(e=>e[1]==='dispatch' && Math.abs(e[2]-1000)<1 && Math.abs(e[3]+6400)<1).length");
    assert.ok(dispatches>=3);
  }
  console.log(s);
}
try {
  await run();
  assert.deepEqual(b.logs.filter(v=>v.startsWith('EXCEPTION')),[]);
} finally {
  try {
    report.trace=await ev('window.stripTrace').catch(()=>[]);
    writeFileSync(join(output,tier+'-'+mode+'.json'),JSON.stringify(report));
  } finally { await b.close(); }
}
