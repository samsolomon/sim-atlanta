// Checks for the bare-tree rules (docs/trees-winter.md). Not part of the build, tests or releases.
// Every script takes the checkout to measure, so main and a branch are read the same way.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { rm, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { launchChrome } from '../chrome-cdp.mjs';

export const DATES = { jan: '2027-01-04T14:00:00-05:00', nov: '2026-11-25T14:00:00-05:00', mar: '2027-03-25T14:00:00-04:00',
  'nov-night': '2026-11-25T22:00:00-05:00', 'mar-night': '2027-03-25T22:30:00-04:00', dec: '2026-12-14T14:00:00-05:00', 'dec-night': '2026-12-14T21:00:00-05:00' };
// The share pictures' own cameras (web/src/ui/share-cameras.json), and closer ones on the same places.
export const CAMS = {
  sherwood: [911, -5151, -170, 48, 640], ansley: [1128, -4347, -162, 48, 640], loring: [-702, -4889, 159, 48, 640],
  'sherwood-close': [896, -5032, -170, 64, 150], 'ansley-close': [1122, -4364, -162, 64, 150], 'loring-close': [-702, -4889, 159, 64, 150],
  walk: [1735, -4180, -170, 58, 170],
};
export async function serve(root) {
  const web = join(resolve(root), 'web'), cache = `node_modules/.vite-winter-trees-${process.pid}`;
  process.chdir(web); // vite.config.ts names its pages relative to the working directory
  const { createServer } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
  const server = await createServer({ root: web, server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent', cacheDir: cache });
  await server.listen();
  return { url: server.resolvedUrls.local[0], async close() { await server.close(); await rm(join(web, cache), { recursive: true, force: true }); } };
}
export async function page({ width = 1200, height = 630 } = {}) {
  const browser = await launchChrome('winter-trees-', ['--headless=new', '--ignore-gpu-blocklist']);
  const ws = new WebSocket(browser.wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  const pending = new Map(), logs = [];
  let seq = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    const p = pending.get(m.id); if (!p) return; pending.delete(m.id);
    if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { pending.set(++seq, { resolve: ok, reject: no }); ws.send(JSON.stringify({ id: seq, method, params })); });
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, mobile: false, deviceScaleFactor: 1 });
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, evaluate, logs, async close() { try { ws.close(); } catch {} await browser.close(); } };
}
/** Opens City and waits for every loaded area to stop changing. */
export async function openCity(p, base, { q, date, cam, extra = '' }) {
  await p.send('Page.navigate', { url: `${base}?view=city&clean&perf=1&hide=vehicles&stream=0&slice=0&speed=0&q=${q}&t=${DATES[date]}&cam=${cam.join(',')}${extra}` });
  const deadline = Date.now() + 60000;
  let last = '', since = Date.now();
  for (;;) {
    await wait(500);
    let now = '';
    try {
      now = await p.evaluate(`(() => { const d = window.__cityDev; if (!d?.areas()?.size || !window.__perf?.phases.some(x => x.name === 'city:prewarmed')) return '';
        return [...d.areas().keys()].join() + '/' + d.renderer.info.memory.geometries + '/' + d.renderer.info.programs.length; })()`);
    } catch { /* navigating */ }
    if (now !== last) { last = now; since = Date.now(); } else if (now && Date.now() - since > 3000) return now;
    if (Date.now() > deadline) throw Error('City did not settle: ' + last + '\n' + p.logs.slice(-3).join('\n'));
  }
}
export async function view(p, [x, z, bearing, tilt, dist], settle = 2000) {
  await p.evaluate(`window.__setView(${bearing},${tilt},${dist},${x},${z})`);
  await wait(settle);
}
/** PNG of the canvas, everything else hidden. */
export async function shot(p, file) {
  await p.evaluate(`(() => { if (document.getElementById('wt-clean')) return true; const s = document.createElement('style'); s.id = 'wt-clean';
    s.textContent = 'body > *:not(#view3d), #view3d > *:not(#view3d-canvas), #view3d-canvas > *:not(canvas) { display: none !important }'; document.head.append(s); return false; })()`) || await wait(1500);
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(file, Buffer.from(data, 'base64'));
}
