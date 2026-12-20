#!/usr/bin/env node
/**
 * `pnpm lint:roads`: the road-kit lint (docs/road-kit.md) over the assembled City, all boards,
 * both tiers, in a private headless Chrome. Runs window.__roadLint() (web/src/terrain/road-lint.ts)
 * and holds every count to web/src/core/road-kit-budget.json:
 *
 *   - a violation count (stacked tread, open edges, paint overlaps, …) fails above its ceiling;
 *   - a coverage floor (tread and elevated m²) fails more than 2% below it, so a renamed mesh or
 *     a changed tread colour cannot pass by measuring nothing;
 *   - fewer mounted areas than the budget names fails.
 *
 *   pnpm lint:roads [--url http://localhost:5173] [--q high,low] [--json out.json] [--write] [--extra "&nobank"] [--east]
 *
 * --east opens City with ?east=1, mounts each requested east row after the full board and prints
 * its counts. A missing row or a concrete median gap fails.
 *
 * Without --url it starts its own Vite dev server (the lint hook is dev-only). --write stores the
 * measured counts as the new budget; lower ceilings only, and say why in the PR. Needs Chrome and
 * the staged data (`pnpm data`). Not part of `pnpm test`: it takes several minutes.
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './chrome-cdp.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'web');
const budgetPath = join(web, 'src/core/road-kit-budget.json');
const arg = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const tiers = arg('q', 'high,low').split(',');
const jsonOut = arg('json', null);
const write = process.argv.includes('--write');
/**
 * East rows (?east=1) and a camera target on each that loads it. S6 by default; `--rows east-s2,east-s5`
 * visits others. S1 and S11 stand on R16 and Summerhill north, which City doesn't offer under the
 * flag alone yet. After Show full board, S2 did not mount within 10 minutes on swiftshader
 * (2026-12-06, R16 resident), so the other rows are not in the default run.
 */
const EAST_TARGETS = { 'east-s2': [2200, -5300], 'east-s3': [2200, -4500], 'east-s4': [2200, -3700], 'east-s5': [2200, -2900], 'east-s6': [2200, -2100],
  'east-s7': [2200, -1500], 'east-s8': [2200, -900], 'east-s9': [2200, -120], 'east-s10': [2200, 690],
  'east-s11': [2169, 1169], 'summerhill-north': [1570, 1169] };
const EAST = process.argv.includes('--east') ? Object.fromEntries(arg('rows', 'east-s6').split(',').map(id => [id, EAST_TARGETS[id]])) : {};
const eastMeasured = {};
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Coverage floors: these fall only when the lint stops seeing something. */
const FLOORS = ['treadM2', 'elevatedM2', 'bridges'];
/** Reported, not held: a parapet raises it, an abutment lowers it (approachDips: until its deck ends follow the board-wide joint rule). */
const INFO = ['edgeM', 'walledM', 'approachDips', 'sawtoothM', 'crossSlopeM'];

let server = null, base = arg('url', null);
if (!base) {
  const port = 4900 + Math.floor(Math.random() * 200);
  // The vite binary itself, so kill() stops the server and not a wrapper; strictPort so we never
  // lint another worktree's server.
  server = spawn(join(web, 'node_modules/.bin/vite'), ['--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: web, stdio: 'ignore' });
  base = `http://127.0.0.1:${port}`;
  let up = false, exited = false;
  server.on('exit', () => { exited = true; });
  for (let i = 0; i < 160 && !up && !exited; i++) { try { up = (await fetch(base)).ok; } catch { await sleep(250); } }
  if (!up) { server.kill(); console.error(`vite did not answer on :${port}`); process.exit(1); }
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  ws.onmessage = ev => { const msg = JSON.parse(ev.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } };
  const ready = new Promise(r => ws.onopen = r);
  const send = async (method, params = {}) => {
    await ready;
    const n = ++id;
    ws.send(JSON.stringify({ id: n, method, params }));
    const msg = await new Promise(r => pending.set(n, r));
    if (msg.error) throw Error(method + ': ' + msg.error.message);
    return msg.result;
  };
  return { send, close: () => ws.close() };
}
async function evaluate(cdp, expression) {
  const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

const measured = {};
const browser = await launchChrome('road-lint-', ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1280,800']);
try {
  const cdp = connect(browser.wsUrl);
  await cdp.send('Runtime.enable');
  for (const q of tiers) {
    await cdp.send('Page.navigate', { url: `${base}/?view=city&q=${q}&t=2026-11-20T14:00:00-05:00&open=board${Object.keys(EAST).length ? '&east=1' : ''}${arg('extra', '')}` });
    const start = Date.now();
    for (;;) {
      await sleep(2000);
      const state = await evaluate(cdp, `({ ready: typeof window.__roadLint === 'function',
        loaded: window.__cityDev?.areas()?.size ?? 0, expected: window.__cityDev?.areaCount() ?? 0 })`).catch(() => ({ ready: false, loaded: 0, expected: 0 }));
      if (state.ready && state.expected > 0 && state.loaded === state.expected) break;
      // The default view leaves the northernmost row unloaded; the lint covers the whole board.
      if (state.expected > 0 && state.loaded === state.expected - 1)
        await evaluate(cdp, `[...document.querySelectorAll('#city-info button')].find(b => b.textContent.startsWith('Show full board'))?.click()`).catch(() => undefined);
      if (Date.now() - start > 900_000) throw Error(`${q}: ${state.loaded}/${state.expected} areas loaded`);
    }
    // Settled means two passes agree: a board still building (sliced builds) changes the counts.
    const settle = async () => {
      let last = null;
      for (let pass = 0; ; pass++) {
        const t0 = Date.now();
        const r = await evaluate(cdp, 'window.__roadLint()');
        r.ms = Date.now() - t0;
        r.areas = Object.keys(r.boards).length;
      if (last && JSON.stringify(last.boards) === JSON.stringify(r.boards)
        && JSON.stringify(last.kinks) === JSON.stringify(r.kinks)
        && last.kinkAxes === r.kinkAxes) return r;
        if (pass >= 6) throw Error(`${q}: counts still changing after ${pass + 1} passes`);
        last = r;
        await sleep(5000);
      }
    };
    // The whole board is measured before any east row mounts: a resident east row sends R16 (and row 1) back to white.
    measured[q] = await settle();
    for (const [id, [x, z]] of Object.entries(EAST)) {
      await evaluate(cdp, `window.__setView(0, 40, 900, ${x}, ${z})`);
      const asked = Date.now();
      while (!await evaluate(cdp, `window.__cityDev.areas().has('${id}')`)) {
        if (Date.now() - asked > 600_000) throw Error(`${q}: ${id} did not load; areas: ${await evaluate(cdp, "[...window.__cityDev.areas().keys()].join(',')")}`);
        await sleep(2000);
      }
      // A row mounts only after the previous one has gone back to white, so measure each as it stands.
      let before = null;
      for (let pass = 0; pass < 7; pass++) {
        const got = (await evaluate(cdp, 'window.__roadLint()')).boards[id];
        if (before && JSON.stringify(got) === JSON.stringify(before)) break;
        before = got;
        await sleep(5000);
      }
      eastMeasured[q] = { ...eastMeasured[q], [id]: before };
    }
    if (Object.keys(EAST).length) {
      const east = await settle();
      measured[q].east = east; // the east pass whole, so --json keeps its sites and meshes
      for (const id of Object.keys(EAST)) if (east.boards[id]) { measured[q].boards[id] = east.boards[id]; measured[q].areas += 1; }
    }
    console.log(`${q}: ${measured[q].areas} areas, ${measured[q].ms} ms per pass`);
  }
  cdp.close();
} finally {
  await browser.close();
  server?.kill();
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(measured, null, 1));

// East rows are judged apart, before --write, so they never enter the budget.
let missing = false;
for (const q of tiers) for (const id of Object.keys(EAST)) {
  const got = eastMeasured[q]?.[id];
  if (!got) { console.error(`${q} ${id}: not measured`); missing = true; continue; }
  console.log(`${q} ${id}: ${Object.entries(got).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  // New rows have no broad historical ratchets. A required median should have
  // no missing metres, including at the row's joins with the full board.
  if (got.medianGapM !== 0) {
    console.error(`  ${q} ${id} medianGapM: ${got.medianGapM} over budget 0`);
    missing = true;
  }
  // Left out of the totals below, which compare today's boards with their budget.
  if (measured[q].boards[id]) { delete measured[q].boards[id]; measured[q].areas -= 1; }
}

const budget = JSON.parse(readFileSync(budgetPath, 'utf8'));
if (write) {
  for (const q of tiers) {
    const old = budget[q]?.boards ?? {};
    budget[q] = { areas: measured[q].areas, boards: {} };
    // Ceilings only come down: --write keeps the lower of the old ceiling and the measurement, so
    // it can never adopt a regression. Floors take the measurement.
    for (const [id, counts] of Object.entries(measured[q].boards))
      budget[q].boards[id] = Object.fromEntries(Object.entries(counts).filter(([k]) => !INFO.includes(k))
        .map(([k, v]) => [k, FLOORS.includes(k) || old[id]?.[k] === undefined ? v : Math.min(v, old[id][k])]));
  }
  writeFileSync(budgetPath, JSON.stringify(budget, null, 1) + '\n');
  console.log(`wrote ${budgetPath}`);
}

let failed = missing;
for (const q of tiers) {
  const b = budget[q], m = measured[q];
  if (!b) { console.error(`${q}: no budget; run with --write`); failed = true; continue; }
  if (m.areas < b.areas) { console.error(`${q}: only ${m.areas} of ${b.areas} areas measured`); failed = true; }
  if (m.kinkAxes !== 2) { console.error(`${q}: King Memorial pair missing from alignment lint`); failed = true; }
  const kinks = m.east ? [...m.kinks, ...m.east.kinks] : m.kinks;
  for (const { name, x, z, radiusM, max } of budget.alignmentSites) {
    const count = kinks.filter(site => Math.hypot(site.x - x, site.z - z) <= radiusM).length;
    if (count > max) { console.error(`${q} ${name}: ${count} alignment jogs (budget ${max})`); failed = true; }
  }
  console.log(`${q}: ${m.kinks.length} short alignment jogs (coordinates and offsets in --json)`);
  const keys = Object.keys(Object.values(b.boards)[0] ?? {});
  const total = (src, k) => Object.values(src).reduce((n, c) => n + (c[k] ?? 0), 0);
  console.log(`\n${q.toUpperCase()}`.padEnd(22) + 'measured'.padStart(10) + 'budget'.padStart(10));
  for (const k of keys) {
    const got = total(m.boards, k), want = total(b.boards, k);
    console.log(`  ${k.padEnd(20)}${String(got).padStart(10)}${String(want).padStart(10)}${FLOORS.includes(k) ? '  floor' : got < want ? `  -${want - got} (lower the budget)` : ''}`);
  }
  for (const [id, ceil] of Object.entries(b.boards)) {
    const got = m.boards[id];
    if (!got) { console.error(`  ${q} ${id}: board not measured`); failed = true; continue; }
    for (const [k, v] of Object.entries(ceil)) {
      const over = FLOORS.includes(k) ? got[k] < v * 0.98 : got[k] > v;
      if (over) { console.error(`  ${q} ${id} ${k}: ${got[k]} ${FLOORS.includes(k) ? 'below floor' : 'over budget'} ${v}`); failed = true; }
    }
  }
}
console.log(`\nlint:roads ${failed ? 'FAILED' : 'passed'}`);
process.exit(failed ? 1 : 0);
