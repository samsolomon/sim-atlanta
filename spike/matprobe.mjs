import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(5000);
  console.log(await b.evaluate(`(() => {
    const sp = __tileSpikeObj, kit = sp.kit, r = sp.host.renderer; const out = {};
    sp.group.traverse(o => { if (!o.isMesh || o.userData.perf !== 'buildings') return; const m = [o.material].flat()[0];
      const vis = (x => { for (let p = x; p; p = p.parent) if (!p.visible) return p.name || p.type; return "vis"; })(o); const pos = o.geometry.attributes.position; const k = vis + " pos" + (pos ? pos.count : "NONE") + " groups" + o.geometry.groups.map(g => g.count).slice(0,4).join(",") + " y" + o.geometry.boundingBox?.min.y.toFixed(0) + ".." + o.geometry.boundingBox?.max.y.toFixed(0) + " sy" + o.matrix.elements[5].toFixed(2) + " ty" + o.matrix.elements[13].toFixed(0); const exact = 0; const kk = (exact ? "exact " : "LOOSE ") + m.type + ' op' + m.opacity + (m.transparent ? ' t' : '') + (m.visible ? '' : ' INVIS') + (m.colorWrite ? '' : ' nocw') + ' ' + (m.name || '') + ' want:' + o.userData.want.split('|').slice(0, 1).join() + ' ' + o.userData.want.split('|').slice(3, 12).join('|');
      out[k.split(" want")[0].split(" op")[0]] = (out[k.split(" want")[0].split(" op")[0]] ?? 0) + 1; });
    return JSON.stringify(Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 25), null, 0);
  })()`));
} finally { await b.close(); }
