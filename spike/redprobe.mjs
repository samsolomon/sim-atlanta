import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(4000);
  console.log(await b.evaluate(`(() => { const sp = __tileSpikeObj; let Basic; for (const m of sp.kit.values()) if (m.type === 'MeshBasicMaterial') { Basic = m.constructor; break; }
    const red = new Basic({ color: 0xff0000 }); let n = 0, info = {};
    sp.group.traverse(o => { if (o.isMesh && o.userData.perf === 'buildings') { const m = [o.material].flat()[0]; const k = [m.side, m.depthTest, m.depthWrite, m.colorWrite, m.visible, m.transparent, m.opacity, m.blending, m.clippingPlanes?.length, o.renderOrder, o.visible, o.layers.mask].join(','); info[k] = (info[k] ?? 0) + 1; o.material = Array.isArray(o.material) ? o.material.map(() => red) : red; n++; } });
    return n + ' ' + JSON.stringify(info); })()`));
  await sleep(1500);
  writeFileSync(out, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data, 'base64'));
} finally { await b.close(); }
