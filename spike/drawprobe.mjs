// What draws outside the tile tree at a view: visible meshes by category (dev server).
import { open, sleep } from './cdp.mjs';
const [url, view] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs)').catch(() => false)) break; }
  await b.evaluate(`__setView(${view})`); await sleep(15000);
  console.log(await b.evaluate(`(() => {
    const { scene, renderer } = __cityDev; const roots = __tileSpike.ctx.roots(); const cats = {};
    const vis = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    scene.traverse(o => { if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !vis(o)) return;
      let r = o; while (r.parent && r.parent !== scene) r = r.parent; if (r.name === 'tile spike') return;
      const c = (roots.get(r) ?? r.name ?? '?') + ' / ' + (o.parent?.name || o.name || o.type);
      const k = cats[c] ??= [0, 0]; k[0]++; k[1] += Array.isArray(o.material) ? o.material.length : 1; });
    let outCalls = 0; scene.traverse(o => { if (!o.isMesh || !vis(o)) return; let r = o; while (r.parent && r.parent !== scene) r = r.parent; if (r.name === 'tile spike') return; const n = o.geometry?.index ? o.geometry.index.count : o.geometry?.attributes?.position?.count ?? 0; if (n) outCalls++; });
    const sp = { meshes: 0, groups: 0, shadow: 0, tiles: 0 }; const g = scene.getObjectByName('tile spike');
    g.traverse(o => { if (o.name?.startsWith('tile ') && vis(o)) sp.tiles++; if (!o.isMesh || !vis(o)) return; sp.meshes++; sp.groups += Math.max(1, o.geometry.groups.filter(x => x.count > 0).length); if (o.castShadow) sp.shadow++; });
    const r = renderer.info.render; r.calls = 0; return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => res(JSON.stringify({ outsideNonEmpty: outCalls, spike: sp, callsOneFrame: renderer.info.render.calls, shadowAuto: renderer.shadowMap.autoUpdate, tiles: (() => { const o = {}; g.children.forEach(t => { if (!vis(t)) return; const by = {}; t.children.forEach(m => { const k = (m.isInstancedMesh ? 'I ' : '') + (m.userData.perf ?? '?') + ' ' + (Array.isArray(m.material) ? m.material[0] : m.material).type + ' ' + (m.geometry.index ? 'idx' : 'noidx') + ' ' + Object.keys(m.geometry.attributes).join(','); by[k] = (by[k] ?? 0) + 1; }); o[t.name] = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6); }); return o; })(), top: Object.entries(cats).sort((a, b) => b[1][1] - a[1][1]).slice(0, 8) })))));
  })()`));
} finally { await b.close(); }
