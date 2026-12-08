import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
const mean = () => b.evaluate(`new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const c = document.querySelector('canvas'); const t = document.createElement('canvas'); t.width = 64; t.height = 40; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 64, 40); const d = x.getImageData(0, 0, 64, 20).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i+1] + d[i+2]; r(Math.round(s / (d.length / 4) / 3)); })))`);
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(4000);
  const n = await b.evaluate(`(() => { globalThis.__tm = []; __tileSpikeObj.group.traverse(o => { if (o.isMesh) __tm.push(o); }); __tm.forEach(o => o.userData.v0 = o.visible); return __tm.length; })()`);
  console.log('start', await mean());
  const keys = await b.evaluate(`JSON.stringify([...new Set(__tm.map(o => o.userData.perf + ' ' + [o.material].flat()[0].type + ' ' + (o.userData.want || '').split('|').slice(1, 2)))])`);
  for (const k of JSON.parse(keys)) {
    await b.evaluate(`__tm.forEach(o => [o.material].flat()[0].visible = !((o.userData.perf + ' ' + [o.material].flat()[0].type + ' ' + (o.userData.want || '').split('|').slice(1, 2)) === ${JSON.stringify(k)}))`);
    await sleep(300); const m = await mean(); if (m < 200) console.log(m, k);
  }
  await b.evaluate(`__tm.forEach(o => [o.material].flat()[0].visible = true)`);
  // by category
  for (const c of ['landscape', 'buildings', 'terrain', 'trees', 'transport', 'other']) {
    await b.evaluate(`(() => { __tm.forEach(o => [o.material].flat()[0].visible = true); __tm.forEach(o => { if (o.userData.perf === '${c}') [o.material].flat()[0].visible = false; }); })()`); await sleep(300); console.log('hide cat', c, await mean());
  }
} finally { await b.close(); }
