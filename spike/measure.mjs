// Tile spike: run ?perf=run URLs (fresh Chrome each), with the live-heap peak (GC every second while
// sampling), the Worker's own heap (CDP auto-attach), and the renderer process's footprint.
// node spike/measure.mjs --out results.jsonl [--low] [--cpu 6] [--label x] URL...
import { appendFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { open, sleep, A16 } from './cdp.mjs';

const args = process.argv.slice(2);
let out = 'measure.jsonl', low = false, cpu = 1, label = '';
const urls = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i];
  else if (args[i] === '--low') low = true;
  else if (args[i] === '--cpu') cpu = Number(args[++i]);
  else if (args[i] === '--label') label = args[++i];
  else urls.push(args[i]);
}
for (const [n, u] of urls.entries()) {
  const nonce = Math.random().toString(36).slice(2, 8);
  const url = u + '&perfnonce=' + nonce;
  const b = await open(low ? { viewport: A16, cpu } : { desktop: true, cpu });
  const t0 = Date.now();
  let heapPeak = 0, workerPeak = 0, rssPeak = 0;
  const workers = new Set();
  try {
    b.ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.method === 'Target.attachedToTarget' && m.params.targetInfo.type === 'worker') workers.add(m.params.sessionId);
    });
    await b.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    await b.send('HeapProfiler.enable');
    await b.send('Page.navigate', { url });
    let done = false;
    while (Date.now() - t0 < 600000) {
      await sleep(1000);
      try {
        if (await b.evaluate('window.__perfSampling === true')) {
          await b.send('HeapProfiler.collectGarbage');
          heapPeak = Math.max(heapPeak, await b.evaluate('Math.round(performance.memory.usedJSHeapSize / 1048576)'));
          for (const sid of workers) {
            try {
              const id = Math.floor(Math.random() * 1e9);
              const r = await new Promise((res, rej) => {
                const h = ev => { const m = JSON.parse(ev.data); if (m.id === id) { b.ws.removeEventListener('message', h); m.error ? rej(m.error) : res(m.result); } };
                b.ws.addEventListener('message', h);
                b.ws.send(JSON.stringify({ id, sessionId: sid, method: 'Runtime.getHeapUsage' }));
              });
              workerPeak = Math.max(workerPeak, Math.round(r.usedSize / 1048576));
            } catch { /* gone */ }
          }
          // The renderer process footprint (all Chrome helpers named Renderer, own profile only).
          try {
            const prof = b.profile;
            const ps = execSync(`ps -axo rss=,command= | grep -F -- "${prof}" | grep -F -- "--type=renderer" | grep -v grep || true`).toString();
            const rss = ps.split('\n').filter(Boolean).reduce((s, l) => s + Number(l.trim().split(/\s+/)[0]) / 1024, 0);
            rssPeak = Math.max(rssPeak, Math.round(rss));
          } catch { /* ps */ }
        }
        if (await b.evaluate('document.title') === 'PERF_DONE') { done = true; break; }
      } catch { /* navigating */ }
    }
    let r = done ? await b.evaluate('JSON.parse(localStorage.getItem("perf-result"))') : null;
    if (!r) r = { error: done ? 'no result' : 'timeout', logs: b.logs.slice(-8) };
    if (r.summary) {
      await b.send('HeapProfiler.collectGarbage');
      r.summary.heapAfterGcMB = await b.evaluate('Math.round(performance.memory.usedJSHeapSize / 1048576)');
      r.summary.heapPeakMB = heapPeak || null;
      r.summary.workerHeapPeakMB = workerPeak || null;
      r.summary.rendererRssPeakMB = rssPeak || null;
      if (!String(r.url ?? '').includes(nonce)) r.error = 'invalid: another page';
      if (r.summary.settled === false) r.error = 'invalid: not settled';
    }
    const s = r.summary ?? {};
    const rec = { label, url: u, low, cpu, at: new Date().toISOString(), wallS: Math.round((Date.now() - t0) / 1000), error: r.error ?? null, summary: s, longTasksAll: r.longTasks ?? null, phases: r.phases?.map(p => [p.name, p.ms]) ?? null, fps10s: r.fps10s ?? null, memory: r.memory?.total ?? null, renderer: r.renderer ?? null, logs: [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 200)))].slice(0, 5) };
    appendFileSync(out, JSON.stringify(rec) + '\n');
    const sp = s.spike ?? {};
    console.log(`#${n + 1} ${label} ${r.error ?? 'ok'} | fps ${s.fps} p95 ${s.p95} max ${s.max} | calls ${s.calls} tris ${s.triangles} progs ${s.programs} | geo ${s.geometryMB} tex ${s.textureMB} | heap peak ${s.heapPeakMB} gc ${s.heapAfterGcMB} worker ${s.workerHeapPeakMB} rss ${s.rendererRssPeakMB} | longest ${s.longestTaskMs} load ${s.loadLongestTaskMs} | spike gpu ${sp.gpuMB} sel ${sp.selected} lvls ${JSON.stringify(sp.drawnByLevel)} first ${sp.firstColourMs} c2f ${sp.coarseToFineMsP95} miss ${sp.kitMissing} | ${Math.round((Date.now() - t0) / 1000)} s`);
  } finally { await b.close(); }
}
