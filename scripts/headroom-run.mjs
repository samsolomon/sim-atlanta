#!/usr/bin/env node
/**
 * Desktop headroom runs (docs/handoffs/desktop-headroom.md): City's east tour on High at several
 * east-row caps, in a private Chrome at a 1440 × 900, DPR 2 desktop viewport.
 *
 *   node headroom-run.mjs --dist <built web/dist> --out <dir> [--caps today,4,6,all] [--times day]
 *        [--runs 3] [--first 1] [--mode time|peak] [--headed] [--uncapped] [--minutes 28]
 *
 * mode time: frame figures. Garbage is collected only between stops, outside the samples.
 * mode peak: garbage collected every second through the tour, so the heap peak is live objects, as
 *   test:perf measures it. Its frame figures are not usable.
 * A stop on R16 or row 1 whose board never comes is recorded in `missed` at today's cap (it is a
 * finding about today's rules); anywhere else, or at a lifted cap, it fails the run.
 * --uncapped: no vsync, so frame time shows what a frame costs instead of 16.7 ms.
 * --minutes: start no further run past this, so a lock ticket ends in time. A run whose result file
 *   exists is skipped, so the same command again finishes the set.
 * --serve [--port 4180]: no runs; serve --dist and print the URLs to open in a browser by hand.
 * Serves --dist itself; /api is absent, so City shows the timetable. Needs Node 22+ and Chrome;
 * process memory needs macOS (`footprint`).
 */
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { launchChrome } from './chrome-cdp.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const flag = name => process.argv.includes(`--${name}`);
const dist = resolve(arg('dist', existsSync('dist/index.html') ? 'dist' : 'web/dist'));
const out = resolve(arg('out', 'headroom-results'));
const caps = arg('caps', 'today,all,4,6').split(',');
const times = arg('times', 'day').split(',');
const runs = Number(arg('runs', '3'));
const first = Number(arg('first', '1'));
const mode = arg('mode', 'time');
const headed = flag('headed'), uncapped = flag('uncapped');
const minutes = Number(arg('minutes', '28'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (!existsSync(join(dist, 'index.html'))) { console.error(`no build at ${dist}`); process.exit(2); }
mkdirSync(out, { recursive: true });

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.geojson': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(dist, path === '/' ? 'index.html' : path);
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'content-length': statSync(file).size });
  createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(flag('serve') ? Number(arg('port', '4180')) : 0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const clock = { day: '14:00:00', night: '22:00:00' };
const urlFor = (cap, time) => `/?view=city&q=high&t=2026-11-20T${clock[time]}-05:00&speed=0.001&east=1`
  + `${cap === 'today' ? '' : `&eastcap=${cap}&eastfree=1`}&motion=tour:east`;

if (flag('serve')) {
  for (const time of Object.keys(clock)) for (const cap of ['today', '4', '6', 'all']) console.log(`${time.padEnd(6)}${cap.padEnd(6)}${origin}${urlFor(cap, time)}&perf=run`);
  console.log('Serving until Ctrl-C.');
  await new Promise(() => { });
}

const sys = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8' }).trim(); } catch { return null; } };
const machine = () => ({
  model: sys('sysctl', ['-n', 'hw.model']), chip: sys('sysctl', ['-n', 'machdep.cpu.brand_string']),
  memoryGB: Math.round(Number(sys('sysctl', ['-n', 'hw.memsize'])) / 2 ** 30), os: sys('sw_vers', ['-productVersion']),
  swap: sys('sysctl', ['-n', 'vm.swapusage']), pressure: sys('sysctl', ['-n', 'kern.memorystatus_vm_pressure_level']),
  load: sys('sysctl', ['-n', 'vm.loadavg']), power: sys('pmset', ['-g', 'batt']),
});

/** A process's memory as macOS counts it (Activity Monitor's "Memory"), with its graphics share, MB. */
function footprint(pid, scratch) {
  try {
    const file = join(scratch, `fp-${pid}.json`);
    execFileSync('footprint', ['-p', String(pid), '-f', 'bytes', '-j', file], { stdio: 'ignore' });
    const p = JSON.parse(readFileSync(file, 'utf8')).processes[0];
    const graphics = Object.entries(p.categories).filter(([k]) => /IOAccelerator|IOSurface|IOKit|owned physical|graphics/i.test(k))
      .reduce((a, [, c]) => a + c.dirty + c.swapped, 0);
    const largest = Object.entries(p.categories).map(([k, c]) => [k, Math.round((c.dirty + c.swapped) / 1048576)])
      .filter(([, mb]) => mb >= 50).sort((a, b) => b[1] - a[1]).slice(0, 6);
    return { MB: Math.round(p.footprint / 1048576), graphicsMB: Math.round(graphics / 1048576), peakMB: Math.round((p.auxiliary?.phys_footprint_peak ?? 0) / 1048576), largest: Object.fromEntries(largest) };
  } catch { return null; }
}

async function socket(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, bad) => { ws.addEventListener('open', ok, { once: true }); ws.addEventListener('error', bad, { once: true }); });
  let id = 0;
  const pending = new Map(), listeners = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) for (const f of listeners) f(m);
  });
  const send = (method, params = {}) => new Promise((ok, bad) => {
    const n = ++id;
    const timer = setTimeout(() => { pending.delete(n); bad(new Error(`${method}: no answer`)); }, 60000);
    pending.set(n, m => { clearTimeout(timer); m.error ? bad(new Error(`${method}: ${m.error.message}`)) : ok(m.result); });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  return { send, on: f => listeners.push(f), close: () => ws.close() };
}

async function one(cap, time) {
  const flags = ['--enable-precise-memory-info', '--ignore-gpu-blocklist', '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
    ...(headed ? ['--window-size=1500,1000', '--window-position=0,0'] : ['--headless=new']),
    ...(uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])];
  const browser = await launchChrome('headroom-chrome-', flags);
  const scratch = mkdtempSync(join(tmpdir(), 'headroom-'));
  let page, root;
  try {
    page = await socket(browser.wsUrl);
    root = await socket((await (await fetch(`http://127.0.0.1:${browser.port}/json/version`)).json()).webSocketDebuggerUrl);
    const logs = [];
    let crashed = false;
    page.on(m => {
      if (m.method === 'Inspector.targetCrashed') crashed = true;
      if (m.method === 'Runtime.consoleAPICalled') {
        const text = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
        if (/error|lost|unavailable|over budget|out of memory/i.test(text) && !text.startsWith('PERF_')) logs.push(text.slice(0, 300));
      }
      if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    });
    const evaluate = async expression => (await page.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    await page.send('Inspector.enable');
    await page.send('HeapProfiler.enable');
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__tourRunner = true' });
    const nonce = Math.random().toString(36).slice(2, 10);
    const url = `${origin}${urlFor(cap, time)}&perf=silent&perfnonce=${nonce}`;
    const memory = async () => {
      const processes = (await root.send('SystemInfo.getProcessInfo')).processInfo;
      // Chrome may keep a spare renderer: the page's is the one holding the most.
      const of = type => processes.filter(p => p.type.toLowerCase() === type).map(p => footprint(p.id, scratch))
        .filter(Boolean).sort((a, b) => b.MB - a.MB)[0] ?? null;
      return { renderer: of('renderer'), gpu: of('gpu') };
    };
    const heap = () => evaluate('Math.round(performance.memory.usedJSHeapSize / 1048576)');
    await page.send('Page.navigate', { url });
    const t0 = Date.now(), stops = {};
    let livePeak = 0, livePeakAt = null, lastStop = 'boot', done = false;
    // Live peak on the way to each stop and while there, keyed by the stop before it.
    const peaksAfter = {};
    while (Date.now() - t0 < 900000 && !crashed) {
      await sleep(mode === 'peak' ? 1000 : 500);
      try {
        const state = await evaluate('({ pause: window.__tourPause ?? null, sampling: window.__perfSampling === true, title: document.title })');
        if (mode === 'peak' && state.sampling) {
          await page.send('HeapProfiler.collectGarbage');
          const mb = await heap();
          peaksAfter[lastStop] = Math.max(peaksAfter[lastStop] ?? 0, mb);
          if (mb > livePeak) { livePeak = mb; livePeakAt = `after ${lastStop}`; }
        }
        if (state.pause) {
          await page.send('HeapProfiler.collectGarbage');
          stops[state.pause] = { heapAfterGcMB: await heap(), ...await memory() };
          lastStop = state.pause;
          await evaluate('window.__tourPause = null');
        }
        if (state.title === 'PERF_DONE') { done = true; break; }
      } catch (e) { if (!/context|navigat/i.test(String(e))) logs.push(`runner: ${e.message}`); }
    }
    const trace = await evaluate('window.__mountTrace ?? []').catch(() => []);
    let result = null;
    if (done) result = await evaluate('JSON.parse(localStorage.getItem("perf-result"))');
    const missed = (result?.tour?.stops ?? []).filter(s => !s.arrived).map(s => s.stop);
    const unexplained = missed.filter(s => cap !== 'today' || (s !== 'r16' && s !== 'row1'));
    let error = crashed ? `renderer crashed after ${lastStop}` : !done ? `timeout after ${lastStop}` : !result ? 'no stored result'
      : !result.url.includes(`perfnonce=${nonce}`) ? 'result came from another page'
      : !result.tour ? 'no tour in the result'
      : unexplained.length ? `a stop never got its board: ${unexplained.join(', ')}`
      : result.summary.eastRules?.cap !== (cap === 'today' ? 2 : cap === 'all' ? 'all' : Number(cap)) ? `ran at cap ${result.summary.eastRules?.cap}`
      : !(result.summary.calls > 0) ? 'nothing drawn' : null;
    for (const s of result?.tour?.stops ?? []) Object.assign(s, stops[s.stop]);
    return {
      cap, time, mode, headed, uncapped, error, url: url.replace(origin, ''), seconds: Math.round((Date.now() - t0) / 1000),
      machine: machine(), gpu: result?.renderer?.gpu ?? null, heapLimitMB: result?.heap?.limitMB ?? null,
      livePeakMB: mode === 'peak' ? livePeak : null, livePeakAt, peaksAfter: mode === 'peak' ? peaksAfter : null, missed,
      rawPeakMB: result?.tour?.heapRawPeakMB ?? null, geometryPeakMB: result?.tour?.geometryPeakMB ?? null,
      contextLost: result?.tour?.contextLost ?? null, readyMs: result?.summary?.readyMs ?? null, device: result?.device ?? null,
      bake: result ? { ground: result.summary.groundBake, downtown: result.summary.downtownBake } : null,
      eastRules: result?.summary?.eastRules ?? null, trace, stops: result?.tour?.stops ?? [], logs: logs.slice(0, 40),
    };
  } finally {
    page?.close();
    root?.close();
    await browser.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}

const began = Date.now();
let failed = 0, left = 0, longest = 7 * 60000;
// Round by round, so a drift in the machine's load falls on every cap alike.
for (let run = first; run < first + runs; run++) for (const time of times) for (const cap of caps) {
  const name = `${mode}${uncapped ? '-uncapped' : ''}${headed ? '-headed' : ''}-${time}-cap-${cap}-run${run}`;
  const file = join(out, `${name}.json`);
  if (existsSync(file) && !JSON.parse(readFileSync(file, 'utf8')).error) continue;
  if (Date.now() - began + longest > minutes * 60000) { left++; continue; }
  const started = Date.now();
  let r;
  try { r = await one(cap, time); } catch (e) { r = { cap, time, mode, error: e.message, stops: [] }; }
  longest = Math.max(Date.now() - started + 30000, 3 * 60000);
  writeFileSync(file, JSON.stringify(r, null, 1));
  if (r.error) failed++;
  const full = r.stops.find(s => s.stop === 'full-board');
  console.log(`${new Date().toTimeString().slice(0, 8)} ${name} ${r.error ? `FAILED: ${r.error}` : `${r.seconds}s live ${r.livePeakMB ?? '-'} raw ${r.rawPeakMB} geo ${r.geometryPeakMB} MB | full board ${full.hold.fps} fps ${full.hold.calls} calls ${full.east.length} rows`}`);
}
server.close();
console.log(`done: ${failed} failed, ${left} not started${left ? ' (run the same command again)' : ''}`);
process.exit(failed ? 1 : left ? 3 : 0);
