import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launchChrome } from '../chrome-cdp.mjs';
import { readFrame } from './read-frame.mjs';

const [tag, port, ...variants] = process.argv.slice(2);
const locations = { toe: '-662,48,6,39,150', ansley: '866.5,-4718.5,0,56,150' };
const location = process.env.TOE_LOCATION ?? 'toe';
if (!locations[location]) throw Error('Unknown study camera ' + location);
if (!['r72', 'r73'].includes(tag) || !variants.length) throw Error('Pass a release tag, port and variant');
const stem = location === 'toe' ? tag : tag + '-' + location;
const root = process.env.TOE_OUT ?? '.toe/out';
const worktree = tag === 'r72' ? '.r72/' : '';
const base = 'http://127.0.0.1:' + port;
const web = resolve(worktree + 'web');
const executable = join(web, 'node_modules/.bin/vite');
const config = `.low-firs-toe-${process.pid}.config.ts`;
const probeImport = tag === 'r72' ? '../../scripts/low-firs-toe/probe.mjs' : '../scripts/low-firs-toe/probe.mjs';
if (!/^549[0-9]$/.test(port) || spawnSync('lsof', ['-nP','-tiTCP:' + port,'-sTCP:LISTEN']).status === 0) throw Error('Invalid or occupied port ' + port);
mkdirSync(root, { recursive: true });
writeFileSync(join(web, config), `
import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';
import { toeProbe } from '${probeImport}';
export default defineConfig(env => mergeConfig(base(env), { plugins: [toeProbe()] }));
`);
const server = spawn(executable, ['--host', '127.0.0.1', '--port', port, '--strictPort', '--config', config],
  { cwd: web, stdio: 'inherit' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const jobs = variants.flatMap(variant => {
  if (variant === 'controls') return [
    ['ansley', '22:00:00', 'cam=866.5,-4718.5,0,56,150', true, 'stock'],
    ['midtown', '22:00:00', 'cam=640,-3150,250,68,220', true, 'stock'],
  ];
  return [['phone', true], ['desktop', false]].flatMap(([size, mobile]) =>
    [['day','13:00:00'], ['night','22:00:00']].map(([label,time]) => [size + '-' + label,time,'cam=' + locations[location],mobile,variant]));
}).filter(([view]) => !process.env.TOE_ONLY || new RegExp(process.env.TOE_ONLY).test(view));
const out = [];
let browser;
try {
  let listening = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error('Strict-port server exited');
    try { if ((await fetch(base)).ok && spawnSync('lsof', ['-nP','-a','-p',String(server.pid),'-iTCP:'+port,'-sTCP:LISTEN','-t']).status === 0) { listening = true; break; } } catch {}
    await sleep(200);
  }
  if (!listening) throw Error('Our server did not bind ' + port);
  for (const [view, time, query, mobile, variant] of jobs) {
    browser = await launchChrome('low-firs-toe-', ['--headless=new','--disable-accelerated-2d-canvas','--enable-precise-memory-info','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']);
    const ws = new WebSocket(browser.wsUrl);
    await new Promise(resolve => ws.addEventListener('open',resolve,{once:true}));
    let id = 0;
    const pending = new Map(), errors = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
    const send = (method, params = {}) => new Promise((resolve,reject) => {
      pending.set(++id,m => m.error ? reject(Error(m.error.message)) : resolve(m.result));
      ws.send(JSON.stringify({ id, method, params }));
    });
    const ev = async expression => {
      const r = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description);
      return r.result.value;
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Network.enable');
    await send('Network.setBlockedURLs', { urls: ['*/api/marta/rail', '*/api/weather'] });
    {
      // GTAO simplex noise uses Math.random. Give its constructor an independent seed
      // so asynchronous UUID allocation cannot shift the stills.
      await send('Page.addScriptToEvaluateOnNewDocument',{source:`
        const gradePrograms = new WeakSet(), timePrograms = new WeakMap();
        const gl = WebGL2RenderingContext.prototype;
        const getLocation = gl.getUniformLocation, setUniform = gl.uniform1f;
        gl.getUniformLocation = function (program, name) {
          const location = getLocation.call(this, program, name);
          if (name === 'uGrain' && location) gradePrograms.add(program);
          if (name === 'uTime' && location) timePrograms.set(location, program);
          return location;
        };
        gl.uniform1f = function (location, value) {
          return setUniform.call(this, location, gradePrograms.has(timePrograms.get(location)) ? 1 : value);
        };
        let comparisonSeed = 71541, gtaoSeed = 90769;
        const stepComparison = n => (Math.imul(n, 1664525) + 1013904223) >>> 0;
        Math.random = () => {
          const caller = (new Error().stack ?? '').split('\\n', 3).at(-1);
          if (caller.includes('new ') && (caller.includes('/tiltshift-') || caller.includes('/GTAOPass'))) {
            return (gtaoSeed = stepComparison(gtaoSeed)) / 4294967296;
          }
          return (comparisonSeed = stepComparison(comparisonSeed)) / 4294967296;
        };`});
    }
    await send('Emulation.setDeviceMetricsOverride',{width:mobile?384:1440,height:mobile?692:900,deviceScaleFactor:1,mobile});
    await send('Emulation.setTouchEmulationEnabled',{enabled:mobile,...(mobile?{maxTouchPoints:5}:{})});
    await send('Page.navigate',{url:base+'/?view=city&clean&perf=counts&speed=0.001&q=low&t=2026-12-14T'+time+'-05:00&'+query+'&toeVariant='+variant});
    let settled = false;
    for (let i = 0; i < 180; i++) {
      await sleep(400);
      try {
        settled = await ev(`location.port === '${port}' && !!window.__perf && __perf.phases.some(p=>p.name==='ready')
          && __perf.phases.some(p=>p.name==='city:prewarmed') && __perf.building===0 && __perf.prewarmPending===0
          && performance.now()-__perf.phases.at(-1).ms>900`);
        if (settled) break;
      } catch {}
    }
    if (!settled) throw Error('Scene unsettled: '+view);
    const metrics = await ev('(' + readFrame.toString() + ')()');
    if (metrics.quality !== 'low' || !metrics.areas.length || !metrics.bake.adopted)
      throw Error('Invalid staged scene: ' + JSON.stringify({...metrics,rows:undefined}));
    if (errors.length) throw Error(errors.join('\n'));
    {
      // Crop to the actual Three canvas to exclude the toolbar clock and rotating UI previews.
      const clip = await ev(`(()=>{const c=document.querySelector('#view3d-canvas canvas');
        const r=c.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1}})()`);
      await ev(`(()=>{const c=document.querySelector('#view3d-canvas canvas'); for(const el of document.body.querySelectorAll('*')) if(el!==c && !el.contains(c) && el instanceof HTMLElement) el.style.visibility='hidden';})()`);
      await sleep(100);
      const canvas = await send('Page.captureScreenshot',{format:'png',clip});
      writeFileSync(join(root, stem + '-' + variant + '-' + view + '.png'),Buffer.from(canvas.data,'base64'));
    }
    out.push({variant,view,...metrics});
    writeFileSync(join(root, stem + '-' + variants.join('-') + '.json'),JSON.stringify(out,null,2));
    console.log(tag,variant,view,JSON.stringify({...metrics,rows:metrics.rows.length}));
    ws.close();
    await browser.close(); browser = null;
  }
} finally {
  await browser?.close();
  const closed = new Promise(resolve => server.once('exit', resolve));
  server.kill();
  if (server.exitCode === null && server.signalCode === null) await closed;
  unlinkSync(join(web, config));
}
