// node web/scripts/tiles/distant-masses.mjs PATH_TO_CAMERA_TEST_BUILD [PICTURE_DIRECTORY]
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { open, sleep } from './cdp.mjs';
import assert from 'node:assert/strict';

const server = await preview({configFile:false, build:{outDir:resolve(process.argv[2])}, logLevel:'error',
  preview:{host:'127.0.0.1',port:0,open:false}});
let browser;
process.once('SIGTERM',async()=>{ await browser?.close(); await server.close(); process.exit(124); });

function inspect() {
  const {bridge, camera, placeholder, cityView} = window.stripTest;
  const {distant} = bridge;
  const sun = placeholder.group.parent.children.find(o => o.isDirectionalLight && o.castShadow);
  const light = sun.shadow.camera.clone();
  const restored = new Set(), cast = new Set();
  let frames = 0, max = 0;
  const update = distant.update.bind(distant);
  // Check the actual passes independently of the row-box decision. A single
  // projected vertex inside either clip volume requires the original row.
  const p = camera.position.clone();
  function inside(mesh, view) {
    const pos = mesh.geometry.attributes.position;
    for (let i=0; i<pos.count; i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrix).project(view);
      if (Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z)) <= 1) return true;
    }
    return false;
  }
  window.turn = async (x,z,bearing,distanceM) => {
    cityView.lookAt(x,z,{bearing,tilt:53,distanceM});
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    // A cached sun map can still describe the previous target during a pan.
    light.copy(sun.shadow.camera);
    light.position.copy(sun.position);
    light.lookAt(sun.target.position);
    light.updateMatrixWorld();
    frames++;
    max = Math.max(max,distant.omitted);
    for (const [id,{entry}] of distant.rows) {
      if (!entry.visible) continue;
      const m = entry.mesh;
      const seen = inside(m,camera);
      const shadow = inside(m,light);
      if (seen) restored.add(id);
      if (shadow && !seen) cast.add(id);
      if ((seen || shadow) && !m.visible) throw Error('lost '+id+' at '+[x,z,bearing,distanceM,seen,shadow]);
    }
    return {frames,max,restored:[...restored],cast:[...cast],omitted:distant.omitted};
  };
  window.original = on => {
    distant.update = on ? () => {
      for (const {entry} of distant.rows.values()) entry.mesh.visible = entry.visible;
    } : update;
  };
}

async function run(tier) {
  browser = await open();
  const {send,evaluate} = browser;
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:server.resolvedUrls.local[0]+'?view=city&clean&perf=silent&stripTrace=1&east=1&weather=clear&speed=0.001&q='+tier+'&t=2027-03-30T18:02:22Z&cam=1000,-6900,0,53,540'});
  const end = Date.now()+60000;
  while (!await evaluate('!!window.stripTest?.bridge?.runtime.detail && stripTest.bridge.distant.rows.size===8')) {
    if (Date.now()>end) throw Error('missing detail or rows');
    await sleep(120);
  }
  await evaluate('('+inspect+')()');
  let result;
  for (const distance of [540,8000,540]) {
    for (let i=0;i<=360;i+=15) result = await evaluate('turn(1000,-6900,'+(distance===8000?-i:i)+','+distance+')');
  }
  assert.equal(result.omitted,72696);
  for (const z of [-3100,-2100,-1400,-800,0,900,1250,0,-3100,-6900]) {
    result = await evaluate('turn(1800,'+z+',0,2200)');
  }
  assert.equal(result.restored.length,8);
  assert(result.cast.length>0);
  console.log(tier,result);
  if (process.argv[3]) {
    await evaluate('turn(1000,-6900,180,8000)');
    await sleep(2000);
    for (const label of ['before','after']) {
      await evaluate('original('+(label==='before')+')');
      await sleep(300);
      const shot = await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(resolve(process.argv[3],tier+'-'+label+'.png'),Buffer.from(shot.data,'base64'));
    }
  }
}
try {
  for (const tier of ['low','high']) {
    try { await run(tier); } finally { await browser?.close(); browser=undefined; }
  }
} finally { await server.close(); }
