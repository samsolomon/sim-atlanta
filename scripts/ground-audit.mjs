#!/usr/bin/env node
// Headless ground-contact audit of the full City board at both terrain tiers.
//
//   pnpm dev &   # any running dev server
//   pnpm audit:ground [--url http://localhost:5173] [--out audit.json] [--q high,low] [--step 0.5]
//
// Drives the system Chrome over the DevTools protocol (no extra dependency), waits
// for every board to mount, and runs window.__groundAudit() (web/src/terrain/ground-audit.ts).
import { renameSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { launchChrome } from './chrome-cdp.mjs';
import { connectAuditCdp } from './ground-audit-cdp.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('url', 'http://localhost:5173');
const out = arg('out', null);
const tiers = arg('q', 'high,low').split(',');
const step = Number(arg('step', '0.5'));
const mode = arg('mode', 'swiftshader');
const solverMs = Number(arg('timeout-ms', '120000'));
if (!Number.isFinite(step) || step <= 0 || !Number.isFinite(solverMs) || solverMs < 1 ||
    solverMs > 600_000 || !['swiftshader', 'native'].includes(mode) ||
    tiers.some(q => !['low', 'high'].includes(q))) {
  throw Error('Use a positive --step, --timeout-ms from 1 to 600000, --mode swiftshader or native, and --q low,high.');
}
const gpuFlags = mode === 'swiftshader'
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--ignore-gpu-blocklist'];

async function evaluate(cdp, expression, timeoutMs) {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, timeoutMs);
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

const report = {};
const ground = l => !/^(landmark|building) ·|^unnamed/.test(l);
const cm = d => (d * 100).toFixed(0).padStart(4) + ' cm';
function print(q, r) {
  const sum = (rows, key) => rows.reduce((a, l) => a + l[key], 0);
  const byLayer = new Map();
  for (const l of r.layers) {
    const k = l.layer.split(':')[0];
    const g = byLayer.get(k) ?? { layer: k, samples: 0, penetrating: 0, sites: 0, hist: [0, 0, 0, 0], worst: 0 };
    g.samples += l.samples; g.penetrating += l.penetrating; g.sites += l.sites;
    l.histogram.forEach((n, i) => g.hist[i] += n);
    g.worst = Math.max(g.worst, l.worst?.depth ?? 0);
    byLayer.set(k, g);
  }
  console.log(`\n== ${q} tier (${r.ms} ms, step ${step} m)`);
  console.log('layer'.padEnd(44) + 'samples'.padStart(10) + 'penetr.'.padStart(9) + 'sites'.padStart(7) + '   3-10cm 10-30 30-100 >1m'.padEnd(28) + 'worst');
  for (const g of [...byLayer.values()].sort((a, b) => Number(ground(b.layer)) - Number(ground(a.layer)) || b.penetrating - a.penetrating)) {
    if (!ground(g.layer) && g.penetrating < 500) continue;
    console.log(g.layer.slice(0, 43).padEnd(44) + String(g.samples).padStart(10) + String(g.penetrating).padStart(9) + String(g.sites).padStart(7)
      + '   ' + g.hist.map(n => String(n).padStart(6)).join('') + '  ' + cm(g.worst));
  }
  console.log('\nground layers by sublayer and board:');
  for (const l of r.layers.filter(l => ground(l.layer) && l.penetrating))
    console.log('  ' + l.board.padEnd(18) + l.layer.padEnd(34) + String(l.penetrating).padStart(8) + String(l.sites).padStart(6) + ' sites  worst' + cm(l.worst.depth));
  console.log('\nz-fight risk (samples within ±3 cm of terrain, no polygonOffset):');
  for (const l of r.layers.filter(l => l.coplanar > 50).sort((a, b) => b.coplanar - a.coplanar).slice(0, 15))
    console.log('  ' + l.board.padEnd(18) + l.layer.slice(0, 40).padEnd(42) + String(l.coplanar).padStart(8) + ' of ' + l.samples);
  console.log('\nboards (ground layers only):');
  const boards = [...new Set(r.layers.map(l => l.board))];
  for (const b of boards) {
    const rows = r.layers.filter(l => l.board === b && ground(l.layer));
    const w = Math.max(0, ...rows.map(l => l.worst?.depth ?? 0));
    console.log('  ' + b.padEnd(18) + String(sum(rows, 'penetrating')).padStart(8) + ' samples' + String(sum(rows, 'sites')).padStart(6) + ' sites  worst' + cm(w));
  }
  console.log('\nworst 10 ground-layer sites:');
  const examples = r.worst.filter(h => ground(h.layer)).slice(0, 10);
  // Landmark hits can fill the global top sites. In that case, use the
  // ground layers' retained worst hits to leave usable camera links.
  if (examples.length < 10) {
    const cell = h => Math.floor(h.x / 8) + ',' + Math.floor(h.z / 8);
    const seen = new Set(examples.map(cell));
    for (const row of r.layers) {
      const h = row.worst;
      if (!h || !ground(h.layer) || seen.has(cell(h))) continue;
      seen.add(cell(h));
      examples.push(h);
      if (examples.length === 10) break;
    }
  }
  for (const h of examples)
    console.log(`  ${cm(h.depth)}  ${h.board.padEnd(17)} ${h.layer.padEnd(30)} /?view=city&q=${q}&cam=${h.x.toFixed(0)},${h.z.toFixed(0)},30,55,40`);
}

async function audit(q, attempt) {
  let phase = 'Chrome launch';
  let browser, cdp;
  try {
    browser = await launchChrome('ground-audit-', ['--headless=new', '--window-size=1280,800', ...gpuFlags]);
    phase = 'CDP connection';
    cdp = await connectAuditCdp(browser.wsUrl);
    await cdp.send('Inspector.enable');
    phase = 'navigation';
    const nav = await cdp.send('Page.navigate', { url: base + '/?view=city&q=' + q +
      '&t=2026-11-20T14:00:00-05:00&open=board' });
    if (nav.errorText) throw Error(nav.errorText);
    phase = 'board readiness';
    const deadline = Date.now() + 600_000;
    let state;
    for (;;) {
      await sleep(2000);
      state = await evaluate(cdp, `({
        auditReady: typeof window.__groundAudit === 'function',
        boards: [...(window.__cityDev?.areas()?.keys() ?? [])],
        expected: window.__cityDev?.areaCount() ?? 0
      })`);
      if (state.auditReady && state.expected > 0 && state.boards.length === state.expected) break;
      if (state.expected > 0 && state.boards.length === state.expected - 1) {
        await evaluate(cdp, `[...document.querySelectorAll('#city-info button')].find(b =>
          b.textContent.startsWith('Show full board'))?.click()`);
      }
      if (Date.now() > deadline) throw Error(state.boards.length + '/' + state.expected +
        ' areas loaded (' + state.boards.join(', ') + '), audit ready: ' + state.auditReady);
    }
    phase = 'solver';
    console.error(q + ' ' + mode + ' attempt ' + attempt + '/2, ' + phase + ', step ' + step +
      ' m, ready boards: ' + state.boards.join(', '));
    const start = Date.now();
    const result = await evaluate(cdp, 'window.__groundAudit({ step: ' + step + ' })', solverMs);
    return { ...result, ms: Date.now() - start };
  } catch (error) {
    throw Error(q + ' ' + mode + ' attempt ' + attempt + '/2 ' + phase + ': ' + error.message, { cause: error });
  } finally {
    cdp?.close();
    await browser?.close();
  }
}

try {
  const response = await fetch(base, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw Error(String(response.status));
  await response.body?.cancel();
} catch {
  throw Error('No dev server at ' + base + '; pass --url');
}
for (const q of tiers) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      report[q] = await audit(q, attempt);
    } catch (error) {
      console.error(error.message);
      if (attempt === 2) process.exitCode = 1;
      continue;
    }
    if (out) {
      const pending = out + '.' + process.pid + '.tmp';
      writeFileSync(pending, JSON.stringify(report, null, 1));
      renameSync(pending, out);
    }
    print(q, report[q]);
    break;
  }
}
