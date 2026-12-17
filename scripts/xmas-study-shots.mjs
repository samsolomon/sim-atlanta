// Lab only: stills for the Christmas style study. node scripts/xmas-study-shots.mjs jobs.json outdir
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { launchChrome } from './chrome-cdp.mjs';

// WEB=<another checkout's web/> renders that code without the lab (PORT sets the port).
const web = process.env.WEB ?? resolve(import.meta.dirname, '../web');
process.chdir(web);
const { createServer } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
const [jobsFile, out] = process.argv.slice(2);
const jobs = JSON.parse(await readFile(jobsFile, 'utf8'));
await mkdir(out, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const server = await createServer({ root: web, server: { host: '127.0.0.1', port: Number(process.env.PORT ?? 5420), strictPort: true }, logLevel: 'error' });
await server.listen();
const results = await readFile(join(out, 'results.json'), 'utf8').then(JSON.parse, () => ({}));
try {
  const browser = await launchChrome('xmas-study-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
  try {
    const ws = new WebSocket(browser.wsUrl);
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    const pending = new Map(); let seq = 0, errors = [];
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (!pending.has(m.id)) return;
      const p = pending.get(m.id); pending.delete(m.id);
      if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const id = ++seq, timer = setTimeout(() => rej(Error(method + ' timed out')), 120000);
      pending.set(id, { resolve: v => { clearTimeout(timer); res(v); }, reject: e => { clearTimeout(timer); rej(e); } });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Runtime.enable'); await send('Page.enable');
    for (const job of jobs) {
      const started = Date.now();
      errors = [];
      // job.viewport [width, height, dpr] is a phone; job.cam omitted is City's own opening view.
      const [width, height, dpr] = job.viewport ?? [1400, 880, 1];
      await send('Emulation.setDeviceMetricsOverride', { width, height, mobile: !!job.viewport, deviceScaleFactor: dpr });
      const url = `http://127.0.0.1:${process.env.PORT ?? 5420}/?view=city&clean&dev&mindist=60&perf=1&slice=0&xmas=study&speed=0.001&t=2026-12-15T14:00:00-05:00&q=${job.tier}${job.cam ? `&cam=${job.cam}` : ''}&${job.params ?? ''}`;
      await send('Page.navigate', { url });
      const until = async (expression, what) => {
        const deadline = Date.now() + 240000;
        while (!await evaluate(expression)) {
          if (Date.now() > deadline) throw Error(`${job.id}: failed to ${what}; ${errors.join(' | ')}`);
          await wait(500);
        }
      };
      await wait(1000);
      await until(`!!window.__cityDev?.areas()?.size && !!window.__perf?.phases.some(p=>p.name==="ready") && (${!!process.env.WEB} || !!window.__xmas)`, 'open');
      await until('!!window.__perf.phases.some(p=>p.name==="city:prewarmed")', 'prewarm');
      // Wait for streamed rows and near house tiles: the triangle count holds still.
      let last = -1, same = 0;
      for (let i = 0; i < 80 && same < 4; i++) {
        const n = await evaluate('window.__cityDev.renderer.info.memory.geometries');
        same = n === last ? same + 1 : 0; last = n; await wait(600);
      }
      // Stills without the perf panel, the place card or the toolbar.
      await evaluate(`document.head.insertAdjacentHTML('beforeend','<style>body>*:not(#view3d),#view3d>*:not(#view3d-canvas),#view3d-canvas>*:not(canvas){display:none!important}</style>')`);
      const r = results[`${job.id}|${job.tier}`] = { job };
      if (job.eval) console.log('EVAL', await evaluate(job.eval));
      for (const time of job.times ?? ['day', 'night']) {
        await evaluate(`__scene({offsetMin:${time === 'night' ? 480 : 0}})`);
        await wait(1500);
        if (job.trees) r.trees = await evaluate(`window.__xmas.trees(${JSON.stringify({ low: job.tier === 'low', ...job.trees, day: time === 'day' })})`);
        // The far sketch: points over lit houses, night only.
        if (job.far && time === 'night') r.far = await evaluate(`window.__xmas.farPoints(${job.far})`);
        await wait(1200);
        r[time] = await evaluate(`(()=>{const R=window.__cityDev.renderer,i=R.info;return {programs:i.programs.length,geometries:i.memory.geometries,textures:i.memory.textures}})()`);
        if (job.centre) r.tally = await evaluate(`window.__xmas.tally(${job.centre.join(',')})`);
        r[time].frame = await evaluate(`new Promise(done=>{const i=window.__cityDev.renderer.info;const auto=i.autoReset;i.autoReset=false;requestAnimationFrame(()=>{i.reset();requestAnimationFrame(()=>{const o={calls:i.render.calls,triangles:i.render.triangles};i.autoReset=auto;done(o)})})})`);
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
        await writeFile(join(out, `${job.id}-${job.tier}-${time}.jpg`), Buffer.from(data, 'base64'));
      }
      // Bytes per vertex of a near house tile's one mesh (what every added light vertex costs).
      r.bytesPerVertex = await evaluate(`(()=>{let n=0;window.__cityDev.scene.traverse(m=>{let h=false;for(let o=m;o;o=o.parent)if(o.name==='houses')h=true;const g=m.geometry;if(!n&&h&&m.isMesh&&g?.getAttribute('aStyle')&&m.visible){n=Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0)/g.getAttribute('position').count}});return n})()`);
      if (job.after) console.log('AFTER', job.id, await evaluate(job.after));
      r.errors = errors;
      console.log(job.id, job.tier, JSON.stringify({ s: Math.round((Date.now() - started) / 1000), day: r.day, night: r.night, tally: r.tally, trees: r.trees, far: r.far, errors: errors.slice(0, 2) }));
      await writeFile(join(out, 'results.json'), JSON.stringify(results, null, 1));
    }
    ws.close();
  } finally { await browser.close(); }
} finally { await server.close(); }
