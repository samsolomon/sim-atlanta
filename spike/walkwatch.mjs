import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, dir] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  for (let k = 0; k < 24; k++) {
    await sleep(6000);
    const s = await b.evaluate(`(() => { const s = window.__tileSpikeStats?.(); const o = window.__tileSpikeObj; const c = o?.host.camera; return JSON.stringify(s ? { t: Math.round(performance.now()), sel: s.selected, drawn: s.drawnByLevel, loaded: s.loadedTiles, restripped: s.restripped, cam: c && [c.position.x, c.position.y, c.position.z, c.far].map(Math.round), grp: o.group.visible, inScene: !!o.group.parent } : { t: Math.round(performance.now()), nospike: true }); })()`).catch(e => 'err ' + e.message);
    console.log(Math.round((Date.now() - t0) / 1000), s);
    if (k % 4 === 3) writeFileSync(`${dir}/walk-${k}.jpg`, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 50 })).data, 'base64'));
  }
} finally { await b.close(); }
