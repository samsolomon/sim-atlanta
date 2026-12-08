import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(3000);
  console.log(await b.evaluate(`(() => { const out = {}; let meshes = 0, bad = 0;
    __tileSpikeObj.group.traverse(o => { if (!o.isMesh) return; meshes++; const n = o.geometry.attributes.normal, p = o.geometry.attributes.position; if (!n || !n.array) { const k = 'nonormal ' + [o.material].flat()[0].type + ' ' + o.userData.perf; out[k] = (out[k] ?? 0) + 1; return; }
      let z = 0, nan = 0; for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), w = n.getZ(i); if (!(x === x && y === y && w === w)) nan++; else if (x * x + y * y + w * w < 1e-8) z++; }
      let pn = 0; for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i])) pn++;
      if (z || nan || pn) { bad++; const k = 'zero' + (z ? '+' : '') + ' nan' + (nan ? '+' : '') + ' posnan' + (pn ? '+' : '') + ' ' + [o.material].flat()[0].type + ' ' + o.userData.perf + ' ' + n.array.constructor.name + (n.normalized ? 'N' : ''); out[k] = (out[k] ?? 0) + z + nan + pn; } });
    return JSON.stringify({ meshes, bad, out }, null, 1); })()`));
} finally { await b.close(); }
