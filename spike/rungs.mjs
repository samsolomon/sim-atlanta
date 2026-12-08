// Tile spike: one page load, then each rung in turn (300 m, 1 km, 3 km, 10 km, whole square).
// Per rung: settle (pending 0), then sample `hold` s: fps/frame p95/max (perf's 10 s window), draws,
// triangles, programs, geometry/texture (perf inventory), live heap peak (GC each second) and after
// GC, Worker heap, longest task, bytes fetched, spike stats. Appends one JSON line per rung.
// node spike/rungs.mjs --out f.jsonl [--low] [--cpu 6] [--hold 12] [--label x] [--shots dir] URL
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { open, sleep, A16 } from './cdp.mjs';

const args = process.argv.slice(2);
let out = 'rungs.jsonl', low = false, cpu = 1, hold = 12, label = '', shots = '', url = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i];
  else if (args[i] === '--low') low = true;
  else if (args[i] === '--cpu') cpu = Number(args[++i]);
  else if (args[i] === '--hold') hold = Number(args[++i]);
  else if (args[i] === '--label') label = args[++i];
  else if (args[i] === '--shots') shots = args[++i];
  else url = args[i];
}
// [name, bearing, tilt, dist, x, z]: the rungs over Midtown (inside today's board), the square at its centre.
const RUNGS = [
  ['300m', 0, 60, 300, 400, -2300],
  ['1km', 0, 60, 1000, 400, -2300],
  ['3km', 0, 60, 3000, 400, -2300],
  ['10km', 0, 60, 10000, 400, -2300],
  ['square', 15, 35, 400000, -200, -1700],
];
if (shots) mkdirSync(shots, { recursive: true });
const b = await open(low ? { viewport: A16, cpu } : { desktop: true, cpu });
const t0 = Date.now();
const workers = new Set();
b.ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'worker') workers.add(m.params.sessionId);
  if (m.method === 'Target.detachedFromTarget') workers.delete(m.params.sessionId);
});
const wsend = (sid, method) => new Promise((res, rej) => {
  const id = Math.floor(Math.random() * 1e9);
  const h = ev => { const m = JSON.parse(ev.data); if (m.id === id) { b.ws.removeEventListener('message', h); m.error ? rej(m.error) : res(m.result); } };
  b.ws.addEventListener('message', h);
  b.ws.send(JSON.stringify({ id, sessionId: sid, method }));
  setTimeout(() => rej(new Error('timeout')), 5000);
});
try {
  await b.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await b.send('HeapProfiler.enable');
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch{}` });
  await b.send('Page.navigate', { url });
  // Board build, harvest and strip, then the first coloured tile frame.
  let started = 0;
  while (Date.now() - t0 < 900000) {
    await sleep(1000);
    const s = await b.evaluate('window.__tileSpikeStats ? JSON.stringify(__tileSpikeStats()) : null').catch(() => null);
    if (s && JSON.parse(s).firstColourMs) { started = Date.now(); break; }
  }
  const boot = JSON.parse(await b.evaluate(`JSON.stringify({ phases: __perf.phases, stats: __tileSpikeStats(), nav: performance.timing.navigationStart, now: performance.now() })`));
  appendFileSync(out, JSON.stringify({ label, kind: 'boot', wallS: Math.round((Date.now() - t0) / 1000), ...boot }) + '\n');
  console.log(label, 'boot', Math.round((Date.now() - t0) / 1000), 's', JSON.stringify(boot.stats).slice(0, 300));
  for (const [name, ...v] of RUNGS) {
    const before = JSON.parse(await b.evaluate('JSON.stringify(__tileSpikeStats())'));
    await b.evaluate(`__spikeView(${v.join(',')})`);
    const r0 = Date.now();
    await sleep(2000);
    let heapPeak = 0, workerPeak = 0;
    const gcHeap = async () => {
      await b.send('HeapProfiler.collectGarbage');
      const h = await b.evaluate('Math.round(performance.memory.usedJSHeapSize / 1048576)');
      heapPeak = Math.max(heapPeak, h);
      for (const sid of workers) { try { const r = await wsend(sid, 'Runtime.getHeapUsage'); workerPeak = Math.max(workerPeak, Math.round(r.usedSize / 1048576)); } catch { /* gone */ } }
      return h;
    };
    while (Date.now() - r0 < 120000) { await gcHeap(); if (await b.evaluate('__tileSpikePending()') === 0) break; await sleep(1000); }
    const settleMs = Date.now() - r0;
    await b.evaluate('window.__lt.length = 0');
    const s0 = Date.now();
    while (Date.now() - s0 < hold * 1000) { await gcHeap(); await sleep(1000); }
    const heapAfterGc = await gcHeap();
    const rep = JSON.parse(await b.evaluate(`JSON.stringify((r => ({ fps: r.fps10s, renderer: (({calls, triangles, programs}) => ({calls, triangles, programs}))(r.renderer), heap: r.heap,
      inv: r.memory && { total: r.memory.total, cats: Object.fromEntries(Object.entries(r.memory.categories).map(([k, c]) => [k, { geo: c.geometryMB, tex: c.textureMB, tri: c.triangles }])) } }))(__perf.report(true)))`));
    const lt = JSON.parse(await b.evaluate('JSON.stringify(window.__lt)'));
    const st = JSON.parse(await b.evaluate('JSON.stringify(__tileSpikeStats())'));
    const row = { label, kind: 'rung', rung: name, settleMs, heapPeak, heapAfterGc, workerPeak, longestTask: lt.reduce((m, [, d]) => Math.max(m, d), 0), longTasks: lt.length,
      wireMB: Math.round((st.wireMB - before.wireMB) * 10) / 10, ...rep, spike: st };
    appendFileSync(out, JSON.stringify(row) + '\n');
    console.log(label, name, `settle ${settleMs} ms heap ${heapPeak}/${heapAfterGc} worker ${workerPeak} geo ${rep.inv?.total?.geometryMB} tex ${rep.inv?.total?.textureMB} calls ${rep.renderer.calls} tris ${rep.renderer.triangles} progs ${rep.renderer.programs} fps ${rep.fps.fps} max ${rep.fps.max} lt ${row.longestTask} wire ${row.wireMB} sel ${JSON.stringify(st.selectedCost)} drawn ${JSON.stringify(st.drawnByLevel)}`);
    if (shots) { const shot = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(`${shots}/${label}-${name}.jpg`, Buffer.from(shot.data, 'base64')); }
  }
  console.log('logs:', [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 300)))].slice(0, 6).join('\n'));
} finally { await b.close(); }
