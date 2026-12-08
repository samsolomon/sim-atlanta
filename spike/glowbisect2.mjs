import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, dir] = process.argv.slice(2);
const b = await open({ desktop: true });
const shot = async n => writeFileSync(`${dir}/bis2-${n}.jpg`, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data, 'base64'));
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(5000);
  console.log(await b.evaluate(`(() => { const sp = __tileSpikeObj, sc = sp.host.scene, out = []; globalThis.__cands = [];
    sc.traverse(o => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; let in_ = false, vis = true; for (let p = o; p; p = p.parent) { if (p === sp.group) in_ = true; if (!p.visible) vis = false; } if (in_ || !vis) return;
      const m = [o.material].flat()[0]; __cands.push(o);
      out.push([__cands.length - 1, o.type, o.name, o.parent?.name, m?.type, 'b' + m?.blending, m?.transparent ? 't' : '', o.userData.perf, o.geometry?.attributes?.position?.count, o.scale.x.toFixed(1)].join(' ')); });
    return out.length + '\\n' + out.slice(0, 80).join('\\n'); })()`));
  // hide halves
  const n = await b.evaluate('__cands.length');
  const hideRange = async (a, z) => { await b.evaluate(`__cands.forEach((o, i) => { o.visible = !(i >= ${a} && i < ${z}); })`); await sleep(1500); };
  let lo = 0, hi = n;
  for (let step = 0; step < 8 && hi - lo > 1; step++) {
    const mid = (lo + hi) >> 1; await hideRange(lo, mid); await shot(`s${step}`);
    const white = await b.evaluate(`(() => { const c = document.querySelector('canvas'); const g = c.getContext('webgl2'); return 0; })()`);
    // judge by screenshot brightness in node
    const img = (await b.send('Page.captureScreenshot', { format: 'png', clip: { x: 200, y: 200, width: 50, height: 50, scale: 1 } })).data;
    const buf = Buffer.from(img, 'base64'); const bright = buf.length; // proxy, refined below
    console.log('step', step, 'hid', lo, mid, 'png bytes', bright);
    globalThis.last = [lo, mid];
    // ask page for mean colour via drawImage of the canvas
    const mean = await b.evaluate(`new Promise(r => requestAnimationFrame(() => { const c = document.querySelector('canvas'); const t = document.createElement('canvas'); t.width = 64; t.height = 40; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i+1] + d[i+2]; r(Math.round(s / (d.length / 4) / 3)); }))`);
    console.log('  mean top', mean);
    if (mean < 150) hi = mid; else lo = mid;
  }
  console.log('culprit range', lo, hi, await b.evaluate(`__cands.slice(${lo}, ${hi}).map(o => [o.type, o.name, o.parent?.name, o.parent?.parent?.name, [o.material].flat()[0]?.type, o.userData.perf].join(' ')).join('\\n')`));
} finally { await b.close(); }
