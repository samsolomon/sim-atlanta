import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await open({ desktop: true });
const mean = () => b.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.querySelector('canvas'); const t = document.createElement('canvas'); t.width = 64; t.height = 40; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i+1] + d[i+2]; r(Math.round(s / (d.length / 4) / 3)); })))`);
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(3000);
  console.log('far', await b.evaluate('__tileSpikeObj.host.camera.far'), 'near', await b.evaluate('__tileSpikeObj.host.camera.near'), 'mean', await mean());
  for (const f of [20000, 40000, 80000]) {
    await b.evaluate(`(() => { const c = __tileSpikeObj.host.camera; Object.defineProperty(c, 'far', { configurable: true, get: () => ${f}, set() {} }); c.updateProjectionMatrix(); })()`);
    await sleep(800); console.log('pinned', f, await mean());
  }
  writeFileSync(out, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data, 'base64'));
} finally { await b.close(); }
