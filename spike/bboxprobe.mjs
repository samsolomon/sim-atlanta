import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(4000);
  console.log(await b.evaluate(`(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => null);
    const sp = __tileSpikeObj; const out = [];
    sp.group.traverse(o => { if (!o.isMesh || o.userData.perf !== 'buildings' || !o.parent?.name?.startsWith('tile 0/38/37')) return;
      o.updateWorldMatrix(true, false); const p = o.geometry.attributes.position; if (!p?.array) { out.push('released'); return; }
      let mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9]; const v = { x: 0, y: 0, z: 0 }; const e = o.matrixWorld.elements;
      for (let i = 0; i < p.count; i += 7) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const w = [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k]); mx[k] = Math.max(mx[k], w[k]); } }
      out.push(p.array.constructor.name + ' n' + p.normalized + ' ' + mn.map(Math.round).join(',') + ' .. ' + mx.map(Math.round).join(',') + ' grp' + JSON.stringify(o.geometry.groups.slice(0,2)) + ' idx' + o.geometry.index?.count + ' draw' + JSON.stringify(o.geometry.drawRange));
    });
    return out.slice(0, 8).join('\\n');
  })()`));
} finally { await b.close(); }
