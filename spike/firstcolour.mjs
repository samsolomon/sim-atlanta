// Sample drawnByLevel every 100 ms from spike:start: first time anything tile-drawn vs firstColourMs.
import { open, sleep, A16 } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ viewport: A16, cpu: 6 });
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `globalThis.__fc = []; (function tick() { const s = globalThis.__tileSpikeStats?.(); if (s) __fc.push([Math.round(performance.now()), s.startMs, s.drawnByLevel.join(','), s.firstColourMs]); setTimeout(tick, 100); })();` });
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) { await sleep(1000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs)').catch(() => false)) break; }
  await sleep(2000);
  const fc = JSON.parse(await b.evaluate('JSON.stringify(__fc)'));
  const start = fc.find(r => r[1])?.[1];
  const firstAny = fc.find(r => r[2].split(',').some(v => v !== '0'));
  const firstCut = fc.find(r => r[3]);
  console.log(JSON.stringify({ start, firstAnyAt: firstAny && firstAny[0] - start, firstAnyLevels: firstAny?.[2], firstColourMs: firstCut?.[3], levelsThen: firstCut?.[2] }));
} finally { await b.close(); }
