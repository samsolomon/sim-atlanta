// Capture both station comparison sheets. Starts and stops its own Vite
// and Chrome. From web: node scripts/rail-kit/station-sheets.mjs <outdir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchChrome } from '../../../scripts/chrome-cdp.mjs';

const out = process.argv[2], only = process.argv[3], W = 900, H = 500;
mkdirSync(out, { recursive: true });
const plan = 'Plan view, north at left. Compare: Esri World Imagery (link in the handoff)';
const sheets = {
  buckhead: { title: 'Buckhead · approved Lab model (left) and proposed survey layout (right)', rows: [
    { note: plan, eye: [0, 330, 46], at: [0, 0, 46], up: [1, 0, 0], fov: 34 },
    { note: 'From the northeast. Compare: Buckhead CID, May 2014 bridge photo', eye: [125, 80, -185], at: [0, 2, -78], fov: 42 },
    { note: 'On the platform, looking south. Compare: MARTA, summer 2018, Flickr 53027174812', eye: [3.1, 3, -47], at: [-1, 3.2, 30], fov: 55 },
    { note: 'Night, above the platform. Compare: S. Steinman, undated long exposure', eye: [0, 9.5, -62], at: [0, 1, 20], fov: 58, night: true },
  ] },
  lenox: { title: 'Lenox · approved Lab model (left) and proposed survey layout (right)', rows: [
    { note: plan.replace('north', 'northeast'), eye: [0, 400, 25], at: [0, 0, 25], up: [1, 0, 0], fov: 34 },
    { note: 'From the south. Compare: Esri World Imagery', eye: [120, 105, 215], at: [0, 8, 45], fov: 42 },
    { note: 'Street entrance. Compare: nabobswims, April 2015, Flickr 16595316244', eye: [-68, 14.5, 104], at: [0, 18, 112], before: { eye: [-60, 9, -20], at: [8, 11, -12] }, fov: 48 },
    { note: 'Night, same camera. No reliable night photo of the finished entrance was found', eye: [-68, 14.5, 104], at: [0, 18, 112], before: { eye: [-60, 9, -20], at: [8, 11, -12] }, fov: 48, night: true },
  ] },
  'buckhead-lindbergh-night': { site: 'buckhead', left: 'lindbergh', title: 'Night light · Lindbergh platform from City (left) and Buckhead survey layout (right)', rows: [
    { note: 'On the platform, same camera and night light', eye: [3.1, 3, -47], at: [-1, 3.2, 30], fov: 55, night: true },
    { note: 'Above the open platform', eye: [0, 11, -58], at: [0, 1, -14], fov: 58, night: true },
    { note: 'From 150 m, the closest City orbit', eye: [75, 95, -110], at: [0, 1, -20], fov: 30, night: true },
  ] },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const vite = spawn('node_modules/.bin/vite', ['--config', 'scripts/rail-kit/config.ts', '--host', '127.0.0.1', '--port', '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  const base = await new Promise((ok, no) => {
    let text = '';
    vite.stdout.on('data', d => { text += d.toString().replace(/\u001b\[[0-9;]*m/g, ''); const m = text.match(/http:\/\/127\.0\.0\.1:\d+/); if (m) ok(m[0]); });
    setTimeout(() => no(Error('Vite did not start: ' + text)), 20000);
  });
  browser = await launchChrome('station-sheets-', ['--headless=new', '--ignore-gpu-blocklist', `--window-size=${W},${H}`]);
  const ws = new WebSocket(browser.wsUrl), pending = new Map();
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let n = 0;
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown') console.error(m.params.exceptionDetails.exception?.description);
    pending.get(m.id)?.(m); pending.delete(m.id);
  });
  const root = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = ++n; pending.set(id, m => m.error ? no(Error(m.error.message)) : ok(m.result));
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  let cdp, targetId;
  const run = async expression => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  };
  // A fresh tab per page, so no lab state or canvas carries over.
  async function open(url) {
    if (targetId) await root('Target.closeTarget', { targetId });
    ({ targetId } = await root('Target.createTarget', { url: 'about:blank' }));
    const { sessionId } = await root('Target.attachToTarget', { targetId, flatten: true });
    cdp = (m, p) => root(m, p, sessionId);
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    if (url) await cdp('Page.navigate', { url });
  }
  for (const [name, { title, rows, site = name, left }] of Object.entries(sheets)) {
    if (only && !only.split(',').includes(name)) continue;
    const shots = [];
    for (const before of [true, false]) for (const night of [false, true]) {
      await open(`${base}/?view=models&dev&clean&whole&q=${process.env.Q ?? 'high'}&kit=stations&site=${before && left ? left : site}${before && !left ? '&before' : ''}${night ? '&night=1' : ''}`);
      for (let i = 0; ; i++) {
        await sleep(200);
        const names = await run('(window.__lab?.scene?.children ?? []).filter(o => o.isMesh && o.visible).map(o => o.name).join()').catch(e => e.message);
        if (/survey|Buckhead|Lenox/.test(names)) break;
        if (i > 100) throw Error('Fixture did not load: ' + names);
      }
      await run(`document.fonts.ready.then(() => new Promise(r => setTimeout(r, 700))).then(() => {
        const l = window.__lab, canvas = l.controls.domElement.tagName === 'CANVAS' ? l.controls.domElement : document.querySelector('canvas');
        // Same event as a drag: the lab stops fitting the camera.
        l.controls.dispatchEvent({ type: 'start' });
        l.controls.update = () => false;
        for (const e of document.querySelectorAll('body *')) if (!e.contains(canvas)) e.style.setProperty('visibility', 'hidden', 'important');
      })`);
      for (const [i, row] of rows.entries()) if (!!row.night === night) {
        const c = before && row.before ? row.before : row;
        await run(`(async () => { const l = window.__lab, c = l.camera;
          c.up.set(...${JSON.stringify(row.up ?? [0, 1, 0])}); c.fov = ${row.fov}; c.near = .5; c.far = 4000; c.clearViewOffset(); c.position.set(...${JSON.stringify(c.eye)}); c.lookAt(...${JSON.stringify(c.at)}); c.updateProjectionMatrix();
          for (let k = 0; k < 6; k++) { l.render(); await new Promise(requestAnimationFrame); }
          if (c.position.distanceTo({ x: ${c.eye[0]}, y: ${c.eye[1]}, z: ${c.eye[2]} }) > .01) throw Error('Camera moved'); })()`);
        const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
        (shots[i] ??= [])[before ? 0 : 1] = data;
      }
    }
    const body = rows.map((r, i) => `<p>${r.note}</p><div>${shots[i].map(d => `<img src="data:image/png;base64,${d}">`).join('')}</div>`).join('');
    const html = `<body style="margin:0;padding:16px;width:1816px;background:#f4f2ec;font:20px system-ui;color:#222"><style>p{margin:12px 0 6px}img{width:900px;margin-right:8px;vertical-align:top}</style><h2 style="margin:0">${title}</h2>${body}</body>`;
    await open();
    await run(`document.documentElement.innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map(i => i.decode())).then(() => 1)`);
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 86, captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1848, height: 60 + rows.length * 546, scale: 1 } });
    writeFileSync(`${out}/${left ? name : name + '-sheet'}.jpg`, Buffer.from(data, 'base64'));
    console.log(name, Buffer.byteLength(data, 'base64'));
  }
  ws.close();
} finally {
  await browser?.close();
  vite.kill();
}
