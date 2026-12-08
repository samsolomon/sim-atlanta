// CPU profile of a route after first tile colour: self time by function (top 25).
import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out, secs = '20'] = process.argv.slice(2);
const b = await open({ viewport: A16, cpu: 6 });
try {
  await b.send('Profiler.enable');
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 240000) { await sleep(1000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs)').catch(() => false)) break; }
  await sleep(5000);
  await b.send('Profiler.setSamplingInterval', { interval: 500 });
  await b.send('Profiler.start');
  await sleep(Number(secs) * 1000);
  const { profile } = await b.send('Profiler.stop');
  writeFileSync(out, JSON.stringify(profile));
  const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
  const dt = profile.timeDeltas; const cnt = new Map();
  profile.samples.forEach((id, i) => cnt.set(id, (cnt.get(id) ?? 0) + (dt[i] ?? 0)));
  let total = 0;
  for (const [id, us] of cnt) { const n = byId.get(id); const f = n.callFrame; const k = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + us); total += us; }
  console.log('total ms', Math.round(total / 1000), 'stats', JSON.stringify(await b.evaluate('(() => { const s = __tileSpikeStats(); return { sel: s.selected, drawn: s.drawnByLevel, restripped: s.restripped, restripMsMax: s.restripMsMax, loads: s.loads, agents: s.agents }; })()')));
  for (const [k, us] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log((us / 1000).toFixed(0).padStart(6), (100 * us / total).toFixed(1).padStart(5) + '%', k);
} finally { await b.close(); }
