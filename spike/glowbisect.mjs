import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, dir] = process.argv.slice(2);
const b = await open({ desktop: true });
const shot = async n => writeFileSync(`${dir}/bisect-${n}.jpg`, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 })).data, 'base64'));
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(5000); await shot('0-all');
  const hide = async (n, cond) => { console.log(n, await b.evaluate(`(() => { let k = 0; __tileSpikeObj.group.traverse(o => { if (!o.isMesh) return; const m = [o.material].flat()[0]; if (${cond}) { m.visible = false; k++; } }); return k; })()`)); await sleep(1500); await shot(n); };
  await hide('1-noterrainadd', `m.type === 'ShaderMaterial' && m.blending === 2`);
  await hide('2-nobasicadd', `m.type === 'MeshBasicMaterial' && m.blending === 2`);
  await hide('3-notransparent', `m.transparent`);
} finally { await b.close(); }
