#!/usr/bin/env node
/**
 * `pnpm test:perf`: build web/, serve it, open City at each tier in headless Chrome
 * (scripts/perf-run.mjs) and check the result against web/src/core/perf-budget.json.
 * Fails on any ceiling; prints how far each figure is from its target, and flags figures inside
 * an entry's `reserve` (above ceiling − reserve), which fail review, not this check. Needs Chrome and the
 * staged data (`pnpm data`). Pass --no-build to reuse web/dist.
 */
import { spawn, spawnSync } from 'node:child_process';
import { constants, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { feedClock } from './feed-clock.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'web');
const budget = JSON.parse(readFileSync(join(web, 'src/core/perf-budget.json'), 'utf8'));
// Compare each build with its own ceiling at the same camera. Only the
// deck build should request all draw owners and require the garage frame.
const deckRow = 'low-atlantic-ne';
const deckOn = process.env.CITY_ATLANTIC_DECK !== '0';
const excluded = deckOn ? 'low-atlantic-ne-off' : deckRow;
if (process.env.PERF_ONLY?.split(',').includes(excluded)) {
  console.error(`Run CITY_ATLANTIC_DECK=${deckOn ? 0 : 1} PERF_ONLY=${excluded} pnpm test:perf for this camera.`);
  process.exit(1);
}
delete budget[excluded];
const tmp = mkdtempSync(join(tmpdir(), 'perf-budget-'));
const outDir = join(tmp, 'dist');
const noBuild = process.argv.includes('--no-build');
const dist = noBuild ? join(web, 'dist') : outDir;

if (!noBuild) {
  // The white placeholder includes fitted buildings. Even an interrupted
  // rollback run must leave the next visitor build's staged files untouched.
  const env = { ...process.env };
  if (!deckOn) {
    env.CITY_PERF_PUBLIC = join(tmp, 'public');
    cpSync(join(web, 'public'), env.CITY_PERF_PUBLIC, {
      recursive: true, dereference: true, mode: constants.COPYFILE_FICLONE,
    });
    for (const command of ['data:grade', 'data:bake']) {
      const step = spawnSync('pnpm', [command], { cwd: root, stdio: 'inherit', env });
      if (step.status !== 0) { rmSync(tmp, { recursive: true, force: true }); process.exit(step.status ?? 1); }
    }
  }
  const b = spawnSync('npx', ['vite', 'build', '--outDir', outDir, '--emptyOutDir'], { cwd: web, stdio: 'inherit', env });
  if (b.status !== 0) { rmSync(tmp, { recursive: true, force: true }); process.exit(b.status ?? 1); }
}
// Every entry's clock, from the timetable in the build being measured. An entry without MARTA trains
// measures too little and passes, so it stops the run unless it says `trains: false`.
const clocks = {};
let sweepClock;
try {
  const feed = await feedClock(name => JSON.parse(readFileSync(join(dist, 'data/ga', name), 'utf8')));
  for (const [key, b] of Object.entries(budget).filter(([k]) => !k.startsWith('_'))) {
    clocks[key] = b.at ? (b.trains === false ? b.at : feed.need(b.at, `test:perf ${key}`)) : feed.at(b.time ?? '14:00', `test:perf ${key}`);
  }
  sweepClock = feed.at('14:00', 'test:perf sweep');
  console.log(`Clock: ${sweepClock}, ${feed.trains(sweepClock)} MARTA trains.`);
} catch (error) {
  rmSync(tmp, { recursive: true, force: true });
  console.error(`test:perf FAILED: ${error.message}`);
  process.exit(1);
}
const port = 4700 + Math.floor(Math.random() * 200);
// The vite binary itself, not npx, so kill() stops the server and not just a wrapper.
const server = spawn(join(web, 'node_modules/.bin/vite'), ['preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: web, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// --strictPort makes vite exit if the port is taken; never measure another worktree's server.
let exited = false;
server.on('exit', () => { exited = true; });
let up = false;
for (let i = 0; i < 120 && !up && !exited; i++) { try { up = (await fetch(`http://127.0.0.1:${port}/`)).ok; } catch { await sleep(250); } }
if (!up || exited) { server.kill(); rmSync(tmp, { recursive: true, force: true }); console.error(`vite preview did not answer on :${port}`); process.exit(1); }

let failed = false;
let retries = 0;
const inReserve = [];
// Each entry's summary, for entries judged against another (`frees`).
const results = {};
try {
  // PERF_ONLY=low-r16-stay,low-r16-visit runs just those entries (a measurement, not the budget check).
  const only = process.env.PERF_ONLY?.split(',');
  for (const [tier, b] of Object.entries(budget).filter(([k]) => !k.startsWith('_') && (!only || only.includes(k)))) {
    const json = join(tmp, `${tier}.json`);
    // An entry may name its tier and clock (high-night is the high tier at 22:00), or a whole date
    // and time in `at`, which measures another season.
    // An entry may also name a camera motion and a CPU throttle (the moving long-task checks).
    // PERF_QUERY appends A/B switches to every run (e.g. PERF_QUERY='&placeholder=off'), for a
    // same-build A/B; such a run is a measurement, not the budget check.
    // An entry may add its own query (e.g. '&open=board' for the full-board frame; city/opening-shots.ts).
    const url = `http://127.0.0.1:${port}/?view=city&q=${b.tier ?? tier}&t=${clocks[tier]}&perf=run${b.motion ? `&motion=${b.motion}` : ''}${b.query ?? ''}${process.env.PERF_QUERY ?? ''}`;
    // One retry on a run that failed or was invalid (another agent's load can stall a headless GPU),
    // with the reason printed either way; a second failure fails the check.
    let s = null;
    for (let attempt = 1; attempt <= 2 && !s; attempt++) {
      const r = spawnSync('node', [join(root, 'scripts/perf-run.mjs'), '--ceilings', JSON.stringify(b.ceiling), ...(b.viewport === 'desktop' ? ['--desktop'] : b.viewport === 'a16' ? ['--viewport', '384x692@1'] : []), ...(b.cpu ? ['--cpu', String(b.cpu)] : []), ...(b.peak ? ['--peak'] : []), ...(tier === deckRow ? ['--draws'] : []), url],
        { env: { ...process.env, PERF_JSON: json }, stdio: 'inherit' });
      let res = null;
      try { res = JSON.parse(readFileSync(json, 'utf8'))[0]; } catch { /* no result file */ }
      if (res?.summary?.settled === false) {
        console.error(`${tier}: ${res.summary.settleError ?? 'load did not settle'}`);
        break;
      }
      const why = r.status !== 0 ? `perf-run exited ${r.status ?? r.signal}${res?.error ? ': ' + res.error : ''}` : !res?.summary ? 'no result' : null;
      // Retry incidental runner failures (nonce mismatch, nothing drawn, timeout, no result).
      // An unsettled scene or a valid run over a ceiling fails at once.
      if (why) { console.error(`${tier}: retry: ${why}${attempt === 2 ? ' (second failure: giving up)' : ''}`); if (attempt === 1) retries++; }
      else if (tier === deckRow && !res.drawBreakdown?.frame?.top?.some(draw =>
        draw.pass === 'main' && draw.path === 'Atlantic parking frame' && draw.tri > 0)) {
        console.error(`${tier}: no parking frame drawn. Check the deck flag and matching bakes.`);
        break;
      } else s = res.summary;
    }
    if (!s) { failed = true; continue; }
    // A partial board comes in under every ceiling, so it must fail rather than pass quietly.
    // An entry whose route mounts R16 needs all 13, with R16 built inside the sample.
    const areas = b.areas ?? 12;
    // A route's own row counts once, even if streaming took it back before the end (that it did
    // mount is checked below). R16 may not fill in for a missing area on such a route.
    const have = b.mounts ? new Set([...s.areaIds.filter(id => id !== 'r16'), ...b.mounts]).size : s.areaIds.length;
    if (have < areas) { console.error(`${tier}: only ${have} of ${areas} areas mounted; check the staged data`); failed = true; continue; }
    if (b.r16InSample && s.r16BuiltInSample !== true) { console.error(`${tier}: R16 did not finish mounting inside the sample, so its long tasks were not measured`); failed = true; continue; }
    // Streaming's growth check: R16 must mount and then unmount inside the sample, or the memory
    // figures below say nothing about unloading.
    if (b.unmounts && !b.unmounts.every(id => s.unmounts?.includes(id))) { console.error(`${tier}: expected unmounts ${b.unmounts.join(', ')}; got ${JSON.stringify(s.unmounts ?? null)}`); failed = true; continue; }
    // A moving check that must build a board while it moves.
    if (b.mounts && !b.mounts.every(id => s.mounts?.includes(id))) { console.error(`${tier}: expected mounts ${b.mounts.join(', ')} inside the sample; got ${JSON.stringify(s.mounts ?? null)}`); failed = true; continue; }
    if (b.fullBoardStart && !s.fullBoardStart) { console.error(`${tier}: the sample did not start on the full board (button missing, or R16 not in before it)`); failed = true; continue; }
    // A memory check of the far forms says nothing unless it held them all.
    if (b.farRows !== undefined && s.farRows !== b.farRows) { console.error(`${tier}: expected ${b.farRows} east rows' far forms; got ${s.farRows}`); failed = true; continue; }
    // East strip walks: exactly these east rows are resident at the end, and none of `gone`.
    if (b.eastResident) {
      const east = s.areaIds.filter(id => id.startsWith('east-')).sort();
      const stray = (b.gone ?? []).filter(id => s.areaIds.includes(id));
      if (east.join() !== [...b.eastResident].sort().join() || stray.length) { console.error(`${tier}: expected resident east rows ${b.eastResident.join(', ') || 'none'} and no ${(b.gone ?? []).join(', ') || 'others'}; got ${east.join(', ') || 'none'}${stray.length ? ` with ${stray.join(', ')}` : ''}`); failed = true; continue; }
    }
    results[tier] = s;
    // Unloading must give memory back: end at least `frees` below the paired run that keeps it.
    if (b.frees) {
      const pair = results[b.frees.vs];
      if (!pair) { console.error(`${tier}: ${b.frees.vs} must run first (and pass its own checks)`); failed = true; continue; }
      for (const k of ['geometryMB', 'heapAfterGcMB']) {
        if (b.frees[k] === undefined) continue;
        const freed = (pair[k] ?? NaN) - (s[k] ?? NaN);
        const ok = freed >= b.frees[k];
        console.log(`${tier}: ${k} ${s[k]} vs ${b.frees.vs} ${pair[k]}: freed ${Number.isFinite(freed) ? freed.toFixed(1) : 'n/a'} (needs ${b.frees[k]})${ok ? '' : '  FAIL'}`);
        if (!ok) failed = true;
      }
    }
    console.log(`\n${tier.toUpperCase()}            measured     ceiling      target`);
    const keys = [...new Set([...Object.keys(b.ceiling), ...Object.keys(b.target).filter(k => k in s)])];
    for (const k of keys) {
      const ceil = b.ceiling[k] ?? null;
      const v = s[k];
      const over = ceil !== null && (typeof v !== 'number' || v > ceil);
      if (over) failed = true;
      const tgt = b.target[k];
      const reserve = b.reserve?.[k];
      const reserved = !over && ceil !== null && typeof reserve === 'number' && v > ceil - reserve;
      if (reserved) inReserve.push(`${tier} ${k} ${v} (ceiling ${ceil}, reserve ${reserve}: room ends at ${ceil - reserve})`);
      console.log(`  ${k.padEnd(14)} ${String(v).padStart(10)} ${String(ceil ?? '-').padStart(11)} ${String(tgt ?? '').padStart(11)}  ${over ? 'OVER CEILING' : reserved ? 'IN RESERVE' : typeof tgt === 'number' && v > tgt ? `${Math.round((v / tgt - 1) * 100)}% over target` : 'at target'}`);
    }
  }
  // Late compiles: a quick clock and weather sweep per tier after ready (scripts/program-sweep.mjs).
  const allow = budget._lateCompiles?.allow ?? [];
  for (const tier of ['low', 'high']) {
    const json = join(tmp, `sweep-${tier}.json`);
    const r = spawnSync('node', [join(root, 'scripts/program-sweep.mjs'), '--url', `http://127.0.0.1:${port}`, '--q', tier, '--t', sweepClock, '--quick', '--json', json], { stdio: ['ignore', 'ignore', 'inherit'] });
    if (r.status !== 0) { console.error(`${tier} sweep: failed to run (program-sweep exited ${r.status ?? r.signal}; its error is above)`); failed = true; continue; }
    const sweep = JSON.parse(readFileSync(json, 'utf8'));
    const late = sweep.rows.flatMap(row => row.newPrograms.map(p => ({ step: row.label, text: `${p.owners.map(o => `${o.path} ${o.type}`).join('; ')} ${p.key}`, owners: p.owners })));
    const unexplained = late.filter(p => !allow.some(a => p.text.includes(a.match)));
    console.log(`\n${tier.toUpperCase()} SWEEP     ${sweep.atReady} programs at ready, ${sweep.max} max; ${late.length} compiled after ready (${late.length - unexplained.length} known), worst step frame ${sweep.worstStepFrameMs} ms`);
    for (const p of unexplained) console.log(`  LATE COMPILE at ${p.step}: ${p.owners.map(o => o.path || o.type).join('; ') || 'no owner found'}`);
    if (unexplained.length) failed = true;
  }
} finally {
  server.kill();
  rmSync(tmp, { recursive: true, force: true });
}
if (inReserve.length) {
  console.log(`\nInside the reserve (docs/review-charter.md, Budget reserves): a PR that adds to these must offset it in the same PR.`);
  for (const line of inReserve) console.log(`  ${line}`);
}
console.log(`\ntest:perf ${failed ? 'FAILED' : 'passed'}; ${retries} retr${retries === 1 ? 'y' : 'ies'}.`);
if (failed) console.error('test:perf FAILED: see the reasons above (OVER CEILING, LATE COMPILE, or a run that failed twice).');
process.exit(failed ? 1 : 0);
