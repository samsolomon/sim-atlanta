import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(5000);
  console.log(await b.evaluate(`(() => { const out = [];
    __tileSpikeObj.group.traverse(o => { if (!o.isMesh || !o.visible) return; const m = [o.material].flat()[0]; if (!m.transparent && m.blending === 1) return;
      const bb = o.geometry.boundingBox || { min: { x: 0, y: 0, z: 0 }, max: { x: o.geometry.boundingSphere?.radius ?? -1, y: 0, z: 0 } }; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; if (!vis) return;
      out.push([m.type, 'blend' + m.blending, 'op' + m.opacity.toFixed(2), m.name, o.userData.perf, (o.userData.want||'').slice(0,90), 'size', (bb.max.x-bb.min.x).toFixed(0), (bb.max.y-bb.min.y).toFixed(0), (bb.max.z-bb.min.z).toFixed(0), 'y', bb.min.y.toFixed(0), o.geometry.attributes.position.count, o.parent?.parent?.name || o.parent?.name].join(' ')); });
    return out.slice(0, 40).join('\\n'); })()`));
} finally { await b.close(); }
