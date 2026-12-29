// Capture Buckhead and Lenox by day and night. Starts and stops its own Vite
// and Chrome. From web: node scripts/rail-kit/station-sheets.mjs <outdir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchChrome } from '../../../scripts/chrome-cdp.mjs';

const out = process.argv[2], only = process.argv[3], W = 900, H = 500;
mkdirSync(out, { recursive: true });
// Each row pairs two pages with one camera: day and night by default.
const night = [{}, { night: true }];
const sheets = {
  'buckhead-final': { title: 'Buckhead · the Lab and City model, by day (left) and at night (right)', pair: night, rows: [
    { note: 'Whole station from the northeast', eye: [120, 90, -190], at: [0, 2, -15], fov: 36 },
    { note: 'North hall and both walks from 150 m', eye: [80, 75, -205], at: [0, 6, -100], fov: 34 },
    { note: 'Peachtree pavilion and concourse from the southwest', eye: [-85, 70, 235], at: [0, 10, 130], fov: 36 },
    { note: 'On the platform, looking south', eye: [3.1, 3, -47], at: [-1, 3.2, 30], fov: 55 },
    { note: 'Under the pyramid bays', eye: [2.4, 2.9, -14], at: [-1, 4.2, 20], fov: 60 },
  ] },
  'lenox-final': { title: 'Lenox · the Lab and City model, by day (left) and at night (right)', pair: night, rows: [
    { note: 'Whole station from the south', eye: [120, 105, 215], at: [0, 8, 45], fov: 42 },
    { note: 'Street hall and portico from East Paces Ferry Road', eye: [-68, 14.5, 104], at: [0, 18, 112], fov: 48 },
    { note: 'Plaza from 150 m', eye: [85, 85, 110], at: [0, 12, 20], fov: 36 },
    { note: 'Covered walk and northeast vault', eye: [70, 55, -190], at: [-2, 14, -85], fov: 36 },
    { note: 'Southwest portal and its approach', eye: [45, 48, 375], at: [12, 2, 285], fov: 40 },
  ] },
  'station-night': { title: 'Night light from 150 m · Lindbergh in City (left) and each new station (right)', pair: [{ kit: 'lindbergh-city', night: true }, { night: true }], rows: [
    { note: 'Buckhead, north hall and vault', kit: 'buckhead', eye: [70, 75, -185], at: [0, 5, -85], fov: 34, left: { eye: [75, 95, -110], at: [0, 1, -20] } },
    { note: 'Lenox, plaza', kit: 'lenox', eye: [-85, 95, 110], at: [0, 12, 20], fov: 34, left: { eye: [75, 95, -110], at: [0, 1, -20] } },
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
  for (const [name, { title, rows, pair }] of Object.entries(sheets)) {
    if (only && !only.split(',').includes(name)) continue;
    const shots = rows.map(() => []);
    let page;
    for (const [side, view] of pair.entries()) for (const [i, row] of rows.entries()) {
      const url = `${base}/?view=models&dev&clean&whole&q=${process.env.Q ?? 'high'}&kit=${view.kit ?? row.kit ?? name.split('-')[0]}${view.night ? '&night=1' : ''}`;
      if (url !== page) {
        await open(page = url);
        for (let n = 0; ; n++) {
          await sleep(200);
          const names = await run('(window.__lab?.scene?.children ?? []).filter(o => o.isMesh && o.visible).map(o => o.name).join()').catch(e => e.message);
          if (/Buckhead|Lenox|Lindbergh/.test(names)) break;
          if (n > 100) throw Error('Fixture did not load: ' + names);
        }
        await run(`document.fonts.ready.then(() => new Promise(r => setTimeout(r, 700))).then(() => {
          const l = window.__lab, canvas = l.controls.domElement.tagName === 'CANVAS' ? l.controls.domElement : document.querySelector('canvas');
          // Same event as a drag: the lab stops fitting the camera.
          l.controls.dispatchEvent({ type: 'start' });
          l.controls.update = () => false;
          for (const e of document.querySelectorAll('body *')) if (!e.contains(canvas)) e.style.setProperty('visibility', 'hidden', 'important');
        })`);
      }
      const c = { ...row, ...side === 0 ? row.left : {} };
      await run(`(async () => { const l = window.__lab, c = l.camera;
          c.up.set(...${JSON.stringify(c.up ?? [0, 1, 0])}); c.fov = ${c.fov}; c.near = .5; c.far = 4000; c.clearViewOffset(); c.position.set(...${JSON.stringify(c.eye)}); c.lookAt(...${JSON.stringify(c.at)}); c.updateProjectionMatrix();
          for (let k = 0; k < 6; k++) { l.render(); await new Promise(requestAnimationFrame); }
          if (c.position.distanceTo({ x: ${c.eye[0]}, y: ${c.eye[1]}, z: ${c.eye[2]} }) > .01) throw Error('Camera moved'); })()`);
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
      shots[i][side] = data;
    }
    const body = rows.map((r, i) => `<p>${r.note}</p><div>${shots[i].map(d => `<img src="data:image/png;base64,${d}">`).join('')}</div>`).join('');
    const html = `<body style="margin:0;padding:16px;width:1816px;background:#f4f2ec;font:20px system-ui;color:#222"><style>p{margin:12px 0 6px}img{width:900px;margin-right:8px;vertical-align:top}</style><h2 style="margin:0">${title}</h2>${body}</body>`;
    await open();
    await run(`document.documentElement.innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map(i => i.decode())).then(() => 1)`);
    const { data } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 74, captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1848, height: 60 + rows.length * 546, scale: 1 } });
    writeFileSync(`${out}/${name}.jpg`, Buffer.from(data, 'base64'));
    console.log(name, Buffer.byteLength(data, 'base64'));
  }
  ws.close();
} finally {
  await browser?.close();
  vite.kill();
}
