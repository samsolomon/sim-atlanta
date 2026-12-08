// Early-mode kit: diff the program each kit material was harvested with against a fresh compile now.
import { open, sleep } from './cdp.mjs';
const [url] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(8000);
  console.log(await b.evaluate(`(async () => {
    const sp = __tileSpikeObj, r = sp.host.renderer, THREE = sp.group.constructor === undefined ? null : null;
    const src = m => { const p = r.properties.get(m).currentProgram; if (!p) return null; const gl = r.getContext(); return gl.getAttachedShaders(p.program).map(s => gl.getShaderSource(s)).join('\\n'); };
    const seen = new Set(); const mats = [];
    for (const m of sp.kit.values()) { if (seen.has(m)) continue; seen.add(m); mats.push(m); }
    const before = mats.map(src);
    // Fresh compile in today's state: one small visible mesh per material, same position attrs as a box.
    const scene = sp.host.scene, G = sp.group;
    const geo = (sp.fallback && sp.fallback.isMaterial) ? null : null;
    let tmpl = null; G.traverse(o => { if (!tmpl && o.isMesh && !o.isInstancedMesh && o.geometry.attributes.color) tmpl = o; }); const Mesh = tmpl.constructor;
    const out = { mats: mats.length, changed: 0, diffs: {} };
    const holder = new G.constructor(); scene.add(holder);
    for (const m of mats) { const g = tmpl ? tmpl.geometry : null; const x = new Mesh(g, m); holder.add(x); }
    r.compile(holder, sp.host.camera, scene);
    mats.forEach((m, i) => { const a = before[i], c = src(m); if (!a || !c || a === c) return; out.changed++;
      const al = new Set(a.split('\\n')), cl = new Set(c.split('\\n'));
      const add = [...cl].filter(l => !al.has(l)).slice(0, 6), del = [...al].filter(l => !cl.has(l)).slice(0, 6);
      const k = JSON.stringify({ add, del }); out.diffs[k] = (out.diffs[k] ?? 0) + 1; });
    scene.remove(holder);
    return JSON.stringify(out, null, 1);
  })()`));
} finally { await b.close(); }
