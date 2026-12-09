// Tile spike 0b: which tile material key draws a fault. Hides each key's materials in turn
// (material.visible, which the dissolve doesn't reset) and screenshots, so the shots can be diffed.
// Hidden materials are tracked in a page Set, not userData: Material.clone() serialises userData.
// node bisect.mjs '<url>' <outDir> [low|high] [topN]
import { open, sleep, A16 } from './cdp.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
const [url, out, tier = 'low', top = '16'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await open(tier === 'low' ? { viewport: A16 } : { desktop: true });
const shot = async name => { await sleep(1200); const p = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${out}/${name}.png`, Buffer.from(p.data, 'base64')); };
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); let quiet = 0;
  while (Date.now() - t0 < 240000) { await sleep(1000); const p = await b.evaluate('window.__tileSpikePending ? __tileSpikePending() : -1').catch(() => -1); if (p === 0) { if (!quiet) quiet = Date.now(); if (Date.now() - quiet > 6000) break; } else quiet = 0; }
  // Keys: the draw spec's material key plus flags, by triangles drawn.
  const keys = JSON.parse(await b.evaluate(`(() => { const o = __tileSpikeObj, g = {}; for (const t of o.tiles.values()) { if (!t.group?.visible) continue; for (const { mesh, d } of t.meshes) { if (!mesh.visible) continue; const k = [d.spec.mat, d.spec.role ?? '', d.spec.glow ? 'glow' : '', d.spec.lit ? 'lit' : '', d.spec.inst ? 'inst' : ''].join('#'); g[k] = (g[k] ?? 0) + (d.spec.tris ?? 0) * (d.spec.inst?.count ?? 1); } } return JSON.stringify(Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, ${+top})); })()`));
  writeFileSync(`${out}/keys.json`, JSON.stringify(keys, null, 1));
  await shot('all');
  for (let n = 0; n < keys.length; n++) {
    const k = JSON.stringify(keys[n][0]);
    const set = v => b.evaluate(`(() => { const o = __tileSpikeObj; let c = 0; for (const t of o.tiles.values()) for (const { mesh, d } of t.meshes) { const k = [d.spec.mat, d.spec.role ?? '', d.spec.glow ? 'glow' : '', d.spec.lit ? 'lit' : '', d.spec.inst ? 'inst' : ''].join('#'); if (k !== ${k}) continue; for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) { const H = (globalThis.__bisectHid ??= new Set()); if (${v}) { if (H.has(m)) { m.visible = true; H.delete(m); } } else if (m.visible) { m.visible = false; H.add(m); } c++; } } return c; })()`);
    const c = await set(false);
    await shot(`k${String(n).padStart(2, '0')}`);
    await set(true);
    console.log(n, c, keys[n][1], keys[n][0].slice(0, 110));
  }
} finally { await b.close(); }
