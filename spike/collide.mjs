import { open, sleep } from './cdp.mjs';
const b = await open({ desktop: true });
try {
  await b.send('Page.navigate', { url: 'http://127.0.0.1:5391/?view=city&dev&stream=0&t=2026-12-01T22:00:00-05:00' });
  await sleep(110000);
  console.log(await b.evaluate(`(async () => {
    const { glSig, sig } = await import('/src/city/tile-spike/pack.ts');
    const r = __cityDev.renderer, by = new Map();
    __cityDev.scene.traverse(o => { if (!o.isMesh) return; for (const m of [o.material].flat()) { const g = glSig(m, r); if (!g) continue; const s = sig(m); let e = by.get(g); if (!e) by.set(g, e = new Map()); if (!e.has(s)) e.set(s, { m, names: new Set(), n: 0 }); const x = e.get(s); x.n++; if (x.names.size < 3) x.names.add(o.name || o.parent?.name || '?'); } });
    const out = [];
    for (const [g, e] of by) if (e.size > 1) {
      const vals = [...e.values()].map(x => { const u = r.properties.get(x.m).uniforms ?? {}; const pick = {}; for (const [k, v] of Object.entries(u)) { const val = v?.value; if (typeof val === 'number' || typeof val === 'boolean') pick[k] = val; } return { n: x.n, names: [...x.names].join(';'), u: pick, ud: Object.keys(x.m.userData ?? {}).join(',') }; });
      out.push({ g: g.slice(0, 60), variants: e.size, vals: vals.slice(0, 4) });
    }
    return JSON.stringify({ groups: by.size, colliding: out.length, sample: out.slice(0, 6) });
  })()`));
} finally { await b.close(); }
