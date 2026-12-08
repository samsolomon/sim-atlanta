import { open, sleep } from './cdp.mjs';
const [url, key] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); await sleep(15000);
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(3000);
  console.log(await b.evaluate(`(() => { const out = []; const seen = new Set(); const r = __tileSpikeObj.host.renderer;
    __tileSpikeObj.group.traverse(o => { if (!o.isMesh) return; const m = [o.material].flat()[0]; if (!(o.userData.want || '').includes('${key}')) return;
      const attrs = Object.entries(o.geometry.attributes).map(([k, a]) => k + ':' + a.array?.constructor?.name + (a.normalized ? 'N' : '') + a.itemSize).join(',');
      out.push([o.parent?.parent?.name || o.parent?.name, o.isInstancedMesh ? 'inst' : '', attrs, 'mat', m.name, m.uuid.slice(0, 6), 'clone', m !== __tileSpikeObj.kit.get(o.userData.want)].join(' '));
      if (seen.has(m)) return; seen.add(m);
      const p = r.properties.get(m); const u = p.uniforms || {};
      out.push('  uniforms: ' + Object.entries(u).filter(([k]) => /^u[A-Z]|night|lit|glow|win/i.test(k)).map(([k, v]) => k + '=' + JSON.stringify(v.value?.isTexture ? 'tex' : v.value)?.slice(0, 60)).join(' '));
      out.push('  ud: ' + JSON.stringify(Object.keys(m.userData)) + ' obc: ' + m.onBeforeCompile.toString().slice(0, 300).replace(/\\s+/g, ' '));
    });
    return out.slice(0, 30).join('\\n'); })()`));
} finally { await b.close(); }
