#!/usr/bin/env node
// Analyse mount-profile JSONL (device-gate.mjs or run.mjs output) and any CPU profiles.
//   node tools/mount-profile/analyze.mjs [--dist DIR] RUNS.jsonl...
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: v, positionals } = parseArgs({ allowPositionals: true, options: { dist: { type: 'string' }, top: { type: 'string', default: '12' } } });
const PHASES = ['a decode', 'b build', 'c setup', 'unmount', 'one-off deferred', 'd compile', 'd buffers', 'd textures', 'd prewarm js', 'other sliced', 'draw+gl', 'render js', 'update js'];
function phaseOf(key) {
  const [head, label] = key.split('|');
  if (head === 'gpu') return { compile: 'd compile', 'buffer-upload': 'd buffers', 'texture-upload': 'd textures', prewarm: 'd prewarm js' }[label] ?? 'draw+gl';
  return { decode: 'a decode', build: 'b build', oneoff: 'one-off deferred', setup: 'c setup', unmount: 'unmount', sliced: 'other sliced', render: 'render js', frame: 'update js' }[head];
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const r0 = n => Math.round(n);

function sums(record) {
  const out = {};
  for (const [k, ms] of Object.entries(record)) {
    if (k.startsWith('bytes|')) continue;
    const p = phaseOf(k) ?? k;
    out[p] = (out[p] ?? 0) + ms;
  }
  return out;
}

const routeOf = url => { const q = new URL(url).searchParams; return (q.get('motion')?.replace('route:', '') ?? 'cold') + (q.get('worker') === '1' ? '+worker' : ''); };
const runs = positionals.flatMap(f => readFileSync(f, 'utf8').trim().split('\n').map(l => {
  const run = JSON.parse(l);
  // Profiles copied from the machine that ran them sit beside the JSONL.
  if (run.cpuprofile && !existsSync(run.cpuprofile)) run.cpuprofile = join(dirname(f), 'profiles', basename(run.cpuprofile));
  return run;
}));
const hitches = [];
const mounts = [];
for (const [i, run] of runs.entries()) {
  const r = run.data?.result, mp = r?.mp;
  const route = routeOf(run.requestedUrl);
  if (!r) { console.log(`run ${i} ${route}: ${run.status}`); continue; }
  const s = r.summary, ready = s.readyMs;
  const gaps = run.data.gaps.filter(g => g[0] >= ready).sort((a, b) => b[1] - a[1]);
  console.log(`\n== run ${i} ${route}${run.cpuprofile ? ' (profiled)' : ''}${mp ? '' : ' (marks off)'}  ready ${r0(ready)}  fps ${s.fps}  areas ${s.areas}  settled ${s.settled}  geo ${s.geometryMB}`);
  console.log(`   postWorst ${gaps.slice(0, 5).map(g => r0(g[1]))}  gaps>=100: ${gaps.length}, ${r0(gaps.reduce((a, g) => a + g[1], 0))} ms  sample mounts ${s.mounts?.join(',') || '-'}  unmounts ${s.unmounts?.join(',') || '-'}`);
  console.log(`   downtownBake ${JSON.stringify(s.downtownBake)}`);
  if (!mp) continue;
  const frames = new Map(mp.frames.map(f => [f[0], f]));
  for (const [start, dur] of gaps) {
    // A gap starts on an rAF timestamp, as the frame record does.
    const record = frames.get(r0(start)) ?? mp.frames.find(f => Math.abs(f[0] - start) <= 2);
    const parts = record ? sums(record[2]) : {};
    const named = Object.values(parts).reduce((a, b) => a + b, 0);
    const longTask = mp.longTasks.filter(([t, d]) => t < start + dur && t + d > start)
      .reduce((a, [t, d]) => a + Math.min(t + d, start + dur) - Math.max(t, start), 0);
    const keys = record ? Object.entries(record[2]).filter(([k]) => !k.startsWith('bytes|')).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
    const area = r.phases.find(p => p.name.startsWith('area:') && p.ms >= start - 50 && p.ms <= start + dur + 50)?.name;
    hitches.push({ run: i, route, start: r0(start), dur: r0(dur), parts, named, unnamedBusy: Math.max(0, longTask - named), idle: Math.max(0, dur - Math.max(longTask, named)), keys, area, kB: record?.[2]['bytes|buffer-kB'] });
  }
  // Post-ready totals per phase, from the per-second sums.
  const post = {};
  mp.seconds.forEach((sec, t) => { if (sec && t * 1000 >= ready) for (const [k, ms] of Object.entries(sec)) { const p = k.startsWith('gpu|') ? phaseOf(k) : phaseOf(k + '|') ; post[p] = (post[p] ?? 0) + ms; } });
  console.log('   post-ready main-thread ms: ' + PHASES.map(p => `${p} ${r0(post[p] ?? 0)}`).join(', '));
  // Per mount.
  const at = name => mp.marks.find(m => m[1] === name)?.[0];
  for (const [, name] of mp.marks.filter(m => m[1].startsWith('fetch-start:'))) {
    const d = name.slice(12);
    const row = { run: i, route, d, post: at(`build-start:${d}`) >= ready, fetch: at(`fetched:${d}`) - at(name), build: 0, steps: 0, longest: 0, wall: at(`connected:${d}`) - at(`build-start:${d}`) };
    for (const [k, [ms, n, max]] of Object.entries(mp.totals)) if (k.startsWith(`build|${d}:`) || (d === 'r16' && k.startsWith('build|r16-mount:'))) { row.build += ms; row.steps += n; row.longest = Math.max(row.longest, max); }
    mounts.push(row);
  }
}

console.log('\n== mounts (fetch = wall ms to data in; build = main-thread ms; longest = one step)');
for (const d of [...new Set(mounts.map(m => m.d))]) {
  const list = mounts.filter(m => m.d === d);
  console.log(`${d.padEnd(20)} n=${list.length} fetch med ${r0(median(list.map(m => m.fetch)))}  build med ${r0(median(list.map(m => m.build)))} max ${r0(Math.max(...list.map(m => m.build)))}  longest step ${r0(Math.max(...list.map(m => m.longest)))}  wall med ${r0(median(list.filter(m => m.wall >= 0).map(m => m.wall)))}`);
}

// Build time by step label: the step that ENDS at a yield carries its label.
const labels = new Map();
let buildMs = 0;
for (const run of runs) for (const [k, [ms, , max]] of Object.entries(run.data?.result?.mp?.totals ?? {})) {
  if (!k.startsWith('build|')) continue;
  const label = k.slice(k.indexOf(':') + 1).replace(/^landmark (?!far|batch|atta).*/, 'landmark <one>');
  const e = labels.get(label) ?? [0, 0];
  e[0] += ms; e[1] = Math.max(e[1], max); labels.set(label, e); buildMs += ms;
}
console.log(`\n== row build by step (share of ${r0(buildMs)} build ms, longest single step)`);
for (const [label, [ms, max]] of [...labels].sort((a, b) => b[1][0] - a[1][0]).slice(0, 16)) console.log(`${String(r0(100 * ms / buildMs)).padStart(4)}%  ${String(r0(max)).padStart(5)} ms  ${label}`);

// Sliced work outside section builds (traffic, far ground, house tiles, parks), by yielded label.
const sliced = new Map();
for (const run of runs) for (const [k, [ms, , max]] of Object.entries(run.data?.result?.mp?.totals ?? {})) {
  if (!k.startsWith('sliced|')) continue;
  const e = sliced.get(k.slice(7)) ?? [0, 0];
  e[0] += ms; e[1] = Math.max(e[1], max); sliced.set(k.slice(7), e);
}
console.log('\n== other sliced work by driver and step (total ms, longest single step)');
for (const [label, [ms, max]] of [...sliced].sort((a, b) => b[1][0] - a[1][0]).slice(0, 12)) console.log(`${String(r0(ms)).padStart(7)} ${String(r0(max)).padStart(5)} ms  ${label}`);

function table(title, list) {
  if (!list.length) return;
  const total = list.reduce((a, h) => a + h.dur, 0);
  console.log(`\n== ${title}: ${list.length} gaps, ${r0(total)} ms`);
  console.log('phase            median  worst  share');
  const row = (name, get) => { const a = list.map(get); console.log(`${name.padEnd(16)} ${String(r0(median(a))).padStart(5)} ${String(r0(Math.max(...a))).padStart(6)} ${String(r0(100 * a.reduce((x, y) => x + y, 0) / total)).padStart(5)}%`); };
  for (const p of PHASES) row(p, h => h.parts[p] ?? 0);
  row('unmarked busy', h => h.unnamedBusy);
  row('no mark/longtask', h => h.idle);
}
table('post-ready hitches >=100 ms, all runs', hitches);
for (const route of [...new Set(hitches.map(h => h.route))]) table(`hitches ${route}`, hitches.filter(h => h.route === route));
table('hitches >=300 ms', hitches.filter(h => h.dur >= 300));

console.log(`\n== worst hitches`);
for (const h of [...hitches].sort((a, b) => b.dur - a.dur).slice(0, Number(v.top)))
  console.log(`run ${h.run} ${h.route} at ${h.start} ${h.dur} ms ${h.area ?? ''} | ${h.keys.map(([k, ms]) => `${k} ${r0(ms)}`).join('; ')} | unmarked ${r0(h.unnamedBusy)} idle ${r0(h.idle)}${h.kB ? ` | ${r0(h.kB)} kB uploaded` : ''}`);

// CPU profiles: self time by function, over the whole run after ready and inside hitches only.
const profiled = runs.filter(r => r.cpuprofile && existsSync(r.cpuprofile));
if (profiled.length && v.dist) {
  const require = createRequire(import.meta.url);
  let TraceMap, originalPositionFor;
  const roots = [new URL('../../node_modules/.pnpm/', import.meta.url)];
  const dir = readdirSync(roots[0]).find(d => d.startsWith('@jridgewell+trace-mapping@'));
  if (dir) ({ TraceMap, originalPositionFor } = require(new URL(`${dir}/node_modules/@jridgewell/trace-mapping`, roots[0]).pathname));
  const maps = new Map();
  const mapFor = url => {
    const file = join(v.dist, 'assets', basename(new URL(url).pathname) + '.map');
    if (!maps.has(file)) maps.set(file, TraceMap && existsSync(file) ? new TraceMap(readFileSync(file, 'utf8')) : null);
    return maps.get(file);
  };
  const names = new Map();
  const nameOf = f => {
    const key = `${f.functionName}|${f.url}|${f.lineNumber}|${f.columnNumber}`;
    if (names.has(key)) return names.get(key);
    let name = f.functionName || '(anonymous)';
    // WebGL calls made through the timing wrapper are sampled as the wrapper itself.
    if (f.url && /<computed>/.test(f.functionName) && /mount-profile/.test(String(mapFor(f.url) && originalPositionFor(mapFor(f.url), { line: f.lineNumber + 1, column: f.columnNumber }).source))) name = 'WebGL driver call';
    else if (f.url) {
      const map = mapFor(f.url);
      const o = map && originalPositionFor(map, { line: f.lineNumber + 1, column: f.columnNumber });
      if (o?.source) name = `${o.name ?? name} ${o.source.replace(/^(\.\.\/)+/, '').replace(/.*node_modules\//, '')}:${o.line}`;
      else name = `${name} ${basename(f.url)}`;
    } else name = `${name} [native]`;
    names.set(key, name);
    return name;
  };
  const all = new Map(), inHitch = new Map(), inclusive = new Map();
  let allMs = 0, hitchMs = 0;
  for (const run of profiled) {
    const p = JSON.parse(readFileSync(run.cpuprofile, 'utf8'));
    const nodes = new Map(p.nodes.map(n => [n.id, n]));
    const parent = new Map();
    for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const ready = run.data.result.summary.readyMs;
    const gaps = run.data.gaps.filter(g => g[0] >= ready);
    let t = p.startTime;
    p.samples.forEach((id, i) => {
      t += p.timeDeltas[i];
      const ms = (p.timeDeltas[i + 1] ?? 1000) / 1000;
      const page = (t - p.navigationStartUs) / 1000;
      if (page < ready) return;
      const node = nodes.get(id);
      const idle = node.callFrame.functionName === '(idle)';
      if (idle) return;
      const name = nameOf(node.callFrame);
      const hitch = gaps.some(g => page >= g[0] && page < g[0] + g[1]);
      all.set(name, (all.get(name) ?? 0) + ms); allMs += ms;
      if (hitch) { inHitch.set(name, (inHitch.get(name) ?? 0) + ms); hitchMs += ms; }
      const seen = new Set();
      for (let n = id; n !== undefined; n = parent.get(n)) {
        const f = nodes.get(n).callFrame;
        if (!f.url) continue;
        const own = nameOf(f);
        if (!seen.has(own)) { seen.add(own); inclusive.set(own, (inclusive.get(own) ?? 0) + ms); }
      }
    });
  }
  // What ran inside the longest hitches: top self time, and the deepest app frames on those stacks.
  console.log('\n== profile inside the longest hitches');
  for (const run of profiled) {
    const p = JSON.parse(readFileSync(run.cpuprofile, 'utf8'));
    const nodes = new Map(p.nodes.map(n => [n.id, n]));
    const parent = new Map();
    for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const ready = run.data.result.summary.readyMs;
    const worst = run.data.gaps.filter(g => g[0] >= ready).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([s, d]) => ({ s, d, self: new Map(), app: new Map() }));
    let t = p.startTime;
    p.samples.forEach((id, i) => {
      t += p.timeDeltas[i];
      const page = (t - p.navigationStartUs) / 1000, ms = (p.timeDeltas[i + 1] ?? 1000) / 1000;
      const w = worst.find(g => page >= g.s && page < g.s + g.d);
      if (!w) return;
      const leaf = nameOf(nodes.get(id).callFrame);
      w.self.set(leaf, (w.self.get(leaf) ?? 0) + ms);
      const stack = [];
      for (let n = id; n !== undefined; n = parent.get(n)) {
        const own = nameOf(nodes.get(n).callFrame);
        if (/ (city|square-board|terrain|core|vignette|sched)\/|src\//.test(own) && !/mount-profile\.ts|slice\.ts/.test(own)) stack.push(own.replace(/orca\S*?web\/src\//, ''));
      }
      const path = stack.slice(0, 3).join(' < ');
      if (path) w.app.set(path, (w.app.get(path) ?? 0) + ms);
    });
    for (const w of worst) {
      const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, ms]) => `    ${r0(ms)}  ${n.replace(/orca\S*?web\/src\//g, '')}`).join('\n');
      console.log(`${routeOf(run.requestedUrl)} hitch ${r0(w.d)} ms at ${r0(w.s)}\n   self:\n${top(w.self)}\n   app stacks:\n${top(w.app)}`);
    }
  }
  const show = (title, map, total) => {
    console.log(`\n== ${title} (${r0(total)} ms sampled over ${profiled.length} profiled runs)`);
    for (const [n, ms] of [...map].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`${String(r0(ms)).padStart(6)} ${String(r0(1000 * ms / total) / 10).padStart(5)}%  ${n}`);
  };
  show('self time after ready', all, allMs);
  show('self time inside post-ready hitches', inHitch, hitchMs);
  show('inclusive time after ready (app and three)', inclusive, allMs);
}
