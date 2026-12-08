// Tile spike: screenshots of City at given views. node spike/shot.mjs <url> <outPrefix> <waitS> [low] [views JSON: [[bearing,tilt,dist,x,z,wait],...]]
import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out, waitS, tierArg, viewsJson] = process.argv.slice(2);
const low = tierArg === 'low';
const b = await open(low ? { viewport: A16 } : { desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < +waitS * 1000) { await sleep(5000); process.stdout.write('.'); }
  const views = viewsJson ? JSON.parse(viewsJson) : [null];
  for (const [n, v] of views.entries()) {
    if (v) { await b.evaluate(`__setView(${v.slice(0, 5).join(',')})`); await sleep((v[5] ?? 8) * 1000); }
    const shot = await b.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${out}-${n}.png`, Buffer.from(shot.data, 'base64'));
    const st = await b.evaluate('JSON.stringify(window.__tileSpikeStats ? __tileSpikeStats() : null)');
    const inv = await b.evaluate('JSON.stringify({total: __perf.inventory().total, gl: __perf.inventory().gl, heap: Math.round(performance.memory.usedJSHeapSize/1048576)})');
    console.log(`\n#${n}`, v, st, inv);
  }
  console.log('logs:', [...new Set(b.logs.filter(l => /error|EXCEPTION|warn.*tile/i.test(l)).map(l => l.slice(0, 300)))].slice(0, 8).join('\n'));
} finally { await b.close(); }
