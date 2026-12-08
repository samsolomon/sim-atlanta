import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(3000);
  console.log(await b.evaluate(`(() => { const sp = __tileSpikeObj; const out = {};
    sp.group.traverse(o => { if (!o.isMesh || o.parent?.name !== 'tile 0/38/37') return; const m = [o.material].flat()[0];
      const k = o.userData.perf + (o.isInstancedMesh ? ' I' + o.count : '') + ' ' + m.type + ' vis' + o.visible + ' cp' + (m.clippingPlanes?.length ?? 0) + ' attrs ' + Object.keys(o.geometry.attributes).join(',') + ' grp' + o.geometry.groups.map(g => g.count).join('/') + ' idx' + (o.geometry.index?.count ?? '-') + ' pos' + o.geometry.attributes.position?.count + ' want ' + (o.userData.want ?? '').slice(0, 50);
      out[k] = (out[k] ?? 0) + 1; });
    return JSON.stringify(out, null, 1); })()`));
} finally { await b.close(); }
