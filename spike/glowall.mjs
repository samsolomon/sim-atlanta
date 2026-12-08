import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, dir] = process.argv.slice(2);
const b = await open({ desktop: true });
const mean = () => b.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.querySelector('canvas'); const t = document.createElement('canvas'); t.width = 64; t.height = 40; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i+1] + d[i+2]; r(Math.round(s / (d.length / 4) / 3)); })))`);
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(4000);
  console.log('all', await mean());
  await b.evaluate('__tileSpikeObj.group.visible = false'); await sleep(800); console.log('no tiles', await mean());
  await b.evaluate('__tileSpikeObj.group.visible = true'); 
  console.log(await b.evaluate(`(() => { const sc = __tileSpikeObj.host.scene; return sc.children.map(c => c.type + ':' + (c.name || '') + ':' + c.visible).join(' | '); })()`));
  const n = await b.evaluate('__tileSpikeObj.host.scene.children.length');
  for (let i = 0; i < n; i++) {
    const nm = await b.evaluate(`(() => { const c = __tileSpikeObj.host.scene.children[${i}]; if (c === __tileSpikeObj.group || !c.visible) return null; c.visible = false; return c.type + ':' + c.name; })()`);
    if (!nm) continue; await sleep(500); const m = await mean();
    await b.evaluate(`__tileSpikeObj.host.scene.children[${i}].visible = true`);
    console.log(i, nm, m);
  }
  await b.evaluate('__tileSpikeObj.group.visible = false'); await sleep(500);
} finally { await b.close(); }
