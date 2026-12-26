// Study-only harness for issue #1280. Not part of the build, tests or releases.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { rm, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { launchChrome } from '../chrome-cdp.mjs';
import { treeStudyPlugin } from './plugin.mjs';

export const web = fileURLToPath(new URL('../../web/', import.meta.url));
export const DATES = { jan: '2027-01-04T14:00:00-05:00', june: '2027-06-21T14:00:00-04:00', nov: '2027-11-28T14:00:00-05:00', mar: '2027-03-28T14:00:00-04:00' };
// The share pictures' own cameras (web/src/ui/share-cameras.json).
export const CAMS = {
  sherwood: [911, -5151, -170, 48, 640], ansley: [1128, -4347, -162, 48, 640], loring: [-702, -4889, 159, 48, 640],
};
export async function serve({ study = false } = {}) {
  process.chdir(web); // vite.config.ts names its pages relative to the working directory
  const { createServer } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
  const server = await createServer({ root: web, plugins: study ? [treeStudyPlugin()] : [], server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent', cacheDir: `node_modules/.vite-tree-study-${process.pid}` });
  await server.listen();
  return { url: server.resolvedUrls.local[0], async close() { await server.close(); await rm(join(web, `node_modules/.vite-tree-study-${process.pid}`), { recursive: true, force: true }); } };
}
export async function page({ width = 1200, height = 630 } = {}) {
  const browser = await launchChrome('tree-study-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-precise-memory-info']);
  const ws = new WebSocket(browser.wsUrl);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  const pending = new Map(); let seq = 0; const logs = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown') logs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push(m.params.args.map(a => a.description ?? a.value).join(' '));
    const p = pending.get(m.id); if (!p) return; pending.delete(m.id);
    if (m.error) p.reject(Error(m.error.message)); else p.resolve(m.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => { pending.set(++seq, { resolve, reject }); ws.send(JSON.stringify({ id: seq, method, params })); });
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
    if (!now && await p.evaluate(`document.body?.innerText.includes('City view couldn') ?? false`).catch(() => false)) throw Error('City failed: ' + p.logs.join('\n'));
    if (now !== last) { last = now; since = Date.now(); } else if (now && Date.now() - since > 3000) return now;
    if (Date.now() > deadline) throw Error('City did not settle: ' + last + '\n' + p.logs.slice(-3).join('\n'));
  }
}
export async function view(p, [x, z, bearing, tilt, dist], settle = 2500) {
  await p.evaluate(`window.__setView(${bearing},${tilt},${dist},${x},${z})`);
  await wait(settle);
}
/** PNG bytes of the canvas, everything else hidden. */
export async function shot(p, file) {
  await p.evaluate(`(() => { if (document.getElementById('ts-clean')) return true; const s = document.createElement('style'); s.id = 'ts-clean';
    s.textContent = 'body > *:not(#view3d), #view3d > *:not(#view3d-canvas), #view3d-canvas > *:not(canvas) { display: none !important }'; document.head.append(s); return false; })()`) || await wait(1500);
  await wait(200);
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(file, Buffer.from(data, 'base64'));
}
/** In-page: every generic tree as it is drawn, from the instance matrices. */
export const READ_TREES = `(() => {
  const d = window.__cityDev, out = [];
  const box = g => { g.computeBoundingBox(); const b = g.boundingBox; let r = 0; const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); return { lo: b.min.y, hi: b.max.y, r }; };
  const key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
  d.scene.traverse(o => {
    if (!o.isInstancedMesh || o.geometry.type !== 'CylinderGeometry' || o.geometry.parameters.radialSegments !== 5 || o.geometry.parameters.radiusBottom !== 0.24) return;
    const c = o.parent.children, i = c.indexOf(o), canopy = c[i - 2], pines = c[i - 1], branches = c[i + 1], veil = c[i + 2];
    const area = [...d.areas()].find(([, a]) => { let q = o; while (q) { if (q === a.board || q === a.group) return true; q = q.parent; } return false; })?.[0] ?? null;
    const trees = new Map();
    for (let k = 0; k < o.count; k++) { const a = o.instanceMatrix.array, j = k * 16;
      const t = { x: a[j + 12], y: a[j + 13], z: a[j + 14], s: a[j] / 0.8, trunk: a[j + 5], area, kind: 'leaf' }; trees.set(key(t.x, t.z), t); out.push(t); }
    for (let k = 0; k < pines.count; k++) { const a = pines.instanceMatrix.array, j = k * 16, t = trees.get(key(a[j + 12], a[j + 14])); if (t) { t.kind = 'pine'; t.top = Math.max(t.top ?? 0, a[j + 13] - t.y + 1.6 * a[j + 5]); } }
    const bb = box(branches.geometry), vb = box(veil.geometry);
    for (let k = 0; k < branches.count; k++) { const a = branches.instanceMatrix.array, j = k * 16, t = trees.get(key(a[j + 12], a[j + 14])); if (!t) continue;
      const sy = a[j + 5], sx = Math.hypot(a[j], a[j + 2]), y = a[j + 13] - t.y;
      t.bare = k < veil.count; t.limbBase = y; t.limbTop = y + bb.hi * sy; t.limbR = bb.r * sx; t.veilBase = y + vb.lo * sy; t.veilTop = y + vb.hi * sy; t.veilR = vb.r * sx; }
    const leafy = [...trees.values()].filter(t => t.kind !== 'pine');
    const n = canopy.count / leafy.length; // June: every broadleaf has all its clumps, in tree order.
    const g = canopy.geometry.attributes.position;
    if (Number.isInteger(n)) leafy.forEach((t, ti) => { t.leafBase = Infinity; t.leafTop = -Infinity; t.leafR = 0;
      const a = canopy.instanceMatrix.array;
      for (let k = ti * n; k < (ti + 1) * n; k++) for (let v = 0, j = k * 16; v < g.count; v++) { const X = g.getX(v), Y = g.getY(v), Z = g.getZ(v);
        const wx = a[j] * X + a[j + 4] * Y + a[j + 8] * Z + a[j + 12], wy = a[j + 1] * X + a[j + 5] * Y + a[j + 9] * Z + a[j + 13], wz = a[j + 2] * X + a[j + 6] * Y + a[j + 10] * Z + a[j + 14];
        t.leafBase = Math.min(t.leafBase, wy - t.y); t.leafTop = Math.max(t.leafTop, wy - t.y); t.leafR = Math.max(t.leafR, Math.hypot(wx - t.x, wz - t.z)); } });
  });
  return out;
})()`;
