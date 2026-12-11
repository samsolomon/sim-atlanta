#!/usr/bin/env node
// One-page A (build cap 50 ms) against B (25 ms) table (branch mount-profile only).
//   node tools/mount-profile/ab.mjs DIR [> table.md]
// DIR holds device-gate JSONL files named NN-<A|B>-<condition>.jsonl; "00-" files are warm-ups and
// are skipped. A "gap" is a frame gap of 100 ms or more after ready. Only the last two rows need
// marks (mp=1).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) throw Error('need the results directory');
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; };
// Rows that mount only because a route walks to them; they say nothing about the still-camera fill.
const WALKED = { r16: /^area:r16$/ };

const runs = [], bad = [];
for (const file of readdirSync(dir).sort()) {
  const name = /^(\d+)-([AB])-(.+)\.jsonl$/.exec(file);
  if (!name || name[1] === '00') continue;
  const [, order, build, condition] = name;
  const lines = readFileSync(join(dir, file), 'utf8').trim().split('\n');
  // A repeated run appends to its file: the last line is the one that counts.
  const run = JSON.parse(lines.at(-1));
  const result = run.data?.result, s = result?.summary;
  const why = !result ? run.status : !s.settled ? 'not settled' : !s.downtownBake?.adopted ? 'bake not adopted' : null;
  if (why) { bad.push(`${file}: ${why}`); continue; }
  const ready = s.readyMs;
  const gaps = run.data.gaps.filter(g => g[0] >= ready).map(g => g[1]);
  const areas = result.phases.filter(p => p.name.startsWith('area:') && !WALKED[condition]?.test(p.name));
  const last = areas.at(-1);
  const frames = result.mp?.frames.filter(f => f[0] >= ready);
  const buildMs = f => Object.entries(f[2]).reduce((a, [k, ms]) => a + (k.startsWith('build|') ? ms : 0), 0);
  runs.push({
    file, order, build, condition, areas: areas.length,
    view: (result.device?.viewport ?? s.drawingBuffer)?.join('x'),
    'gaps >=100 ms': gaps.length,
    'gaps >=200 ms': gaps.filter(g => g >= 200).length,
    'gaps >=300 ms': gaps.filter(g => g >= 300).length,
    'gap time, s': gaps.reduce((a, g) => a + g, 0) / 1000,
    'worst gap, ms': Math.max(0, ...gaps),
    'ready, s': ready / 1000,
    'ready to last area, s': last ? (last.ms - ready) / 1000 : NaN,
    'frames 80-99 ms': frames ? frames.filter(f => f[1] >= 80 && f[1] < 100).length : NaN,
    'frames with 30-55 ms of row build': frames ? frames.filter(f => buildMs(f) >= 30 && buildMs(f) < 55).length : NaN,
  });
}

const METRICS = ['gaps >=100 ms', 'gaps >=200 ms', 'gaps >=300 ms', 'gap time, s', 'worst gap, ms', 'ready, s', 'ready to last area, s', 'frames 80-99 ms', 'frames with 30-55 ms of row build'];
const show = (n, metric) => Number.isNaN(n) ? '-' : metric.endsWith(', s') ? n.toFixed(1) : String(Math.round(n * 10) / 10);
console.log('# Build cap: A = 50 ms (today), B = 25 ms\n');
console.log(`${runs.length} runs counted. ${bad.length ? 'Left out: ' + bad.join('; ') : 'None left out.'}`);
// A run with the browser bar showing has a shorter viewport: name it, so it can be repeated.
const views = runs.map(r => r.view);
const usual = [...new Set(views)].sort((a, b) => views.filter(v => v === b).length - views.filter(v => v === a).length)[0];
const odd = runs.filter(r => r.view !== usual).map(r => `${r.file} (${r.view})`);
console.log(`Viewport ${usual}${odd.length ? '; DIFFERENT in ' + odd.join(', ') : ' in every run'}.`);
for (const condition of [...new Set(runs.map(r => r.condition))]) {
  const of = b => runs.filter(r => r.condition === condition && r.build === b);
  const A = of('A'), B = of('B');
  console.log(`\n## ${condition} (${A.length} A, ${B.length} B; areas in the fill: ${[...new Set([...A, ...B].map(r => r.areas))].join('/')})\n`);
  console.log('| median per run | A | B | B - A | A runs | B runs |\n| --- | ---: | ---: | ---: | --- | --- |');
  for (const m of METRICS) {
    const a = median(A.map(r => r[m])), b = median(B.map(r => r[m]));
    const each = list => list.map(r => show(r[m], m)).join(' ');
    console.log(`| ${m} | ${show(a, m)} | ${show(b, m)} | ${show(b - a, m)} | ${each(A)} | ${each(B)} |`);
  }
}
console.log('\nPer-run values are in run order. "ready" is a control: boot does not use this cap.');
console.log('"frames 80-99 ms" shows gaps that moved just under the 100 ms line. The last row is a check that the cap');
console.log('differs (lower in B), not a result. Both rows need marks, so marks-off runs show "-".');
