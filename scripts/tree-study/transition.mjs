// node transition.mjs OUTDIR TIER VARIANT fall|spring [stills] : steps the trees day by day in one page.
// Numbers: every deciduous tree's drawn top and width each day, near the three share cameras.
// Stills: the same camera and light every five days; only the trees' season moves.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CAMS, openCity, page, serve, shot, view } from './lib.mjs';
const [, , out, q, variant, season, stills] = process.argv;
await mkdir(out, { recursive: true });
const [from, to] = season === 'fall' ? [303, 364] : [50, 125]; // 30 October to 30 December; 19 February to 5 May
const server = await serve({ study: true }), p = await page();
const MEASURE = `((from, to, cams) => {
  const d = window.__cityDev, worlds = window.__treeStudyWorlds.filter(w => { let o = w.group; while (o.parent) o = o.parent; return o === d.scene; });
  const near = t => cams.some(c => Math.hypot(t.x - c[0], t.z - c[1]) < 300), key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
  const size = g => { let hi = -9, r = 0; const a = g.attributes.position; for (let i = 0; i < a.count; i++) { hi = Math.max(hi, a.getY(i)); r = Math.max(r, Math.hypot(a.getX(i), a.getZ(i))); } return [hi, r]; };
  const rows = [];
  for (const w of worlds) {
    const pick = w.trees.map((t, i) => [t, i]).filter(([t]) => t.c >= 0.21 && near(t)); if (!pick.length) continue;
    const series = pick.map(([t]) => ({ x: t.x, z: t.z, kept: !!t.kept, blossom: (t.c * 131.7) % 1 < 0.18, group: t.group ?? '', top: [], r: [] }));
    for (let day = from; day <= to; day++) {
      w.setSeason(day);
      const L = new Map(); // tree -> [top, radius] of its limbs and see-through crown
      const add = (m, n) => { const [hi, r] = size(m.geometry), a = m.instanceMatrix.array; for (let i = 0; i < n; i++) { const j = i * 16, k = key(a[j + 12], a[j + 14]), o = L.get(k) ?? [-99, 0]; L.set(k, [Math.max(o[0], a[j + 13] + hi * a[j + 5]), Math.max(o[1], r * Math.hypot(a[j], a[j + 2]))]); } };
      add(w.branches, w.branches.count); add(w.veil, w.veil.count); if (w.keptLimbs) { add(w.keptLimbs.limbs, w.keptLimbs.limbs.count); add(w.keptLimbs.veil, w.keptLimbs.veil.count); }
      const a = w.canopy.instanceMatrix.array, tr = w.trunks.instanceMatrix.array;
      pick.forEach(([t, i], n) => {
        let [top, r] = L.get(key(t.x, t.z)) ?? [-99, 0]; top = Math.max(top, t.y + tr[i * 16 + 5]);
        const [k0, k1] = w.leafRange[i];
        for (let k = k0; k < k1; k++) { const j = k * 16; for (const c of [0, 4, 8]) for (const s of [1, -1]) {
          top = Math.max(top, a[j + 13] + s * a[j + c + 1]); r = Math.max(r, Math.hypot(a[j + 12] + s * a[j + c] - t.x, a[j + 14] + s * a[j + c + 2] - t.z)); } }
        series[n].top.push(+(top - t.y).toFixed(3)); series[n].r.push(+r.toFixed(3));
      });
    }
    rows.push(...series);
  }
  return rows;
})`;
try {
  const cams = [CAMS.sherwood, CAMS.ansley, CAMS.loring];
  const cam = { sherwood: [896, -5032, -170, 64, 150], ansley: [1122, -4364, -162, 64, 150] };
  await openCity(p, server.url, { q, date: season === 'fall' ? 'nov' : 'mar', cam: cam.sherwood, extra: '&treestudy=' + (variant === 'a' ? '' : variant) });
  if (stills) for (const v of ['sherwood', 'ansley']) {
    await view(p, cam[v], 1500);
    for (let day = season === 'fall' ? 308 : 61; day <= (season === 'fall' ? 363 : 116); day += 5) {
      await p.evaluate(`(() => { const d = window.__cityDev; for (const [, a] of d.areas()) a.setSeason(${day}); d.renderer.shadowMap.needsUpdate = true; })()`);
      await new Promise(r => setTimeout(r, 500));
      await shot(p, join(out, `${v}-${season}-${q}-${variant}-${String(day).padStart(3, '0')}.png`));
    }
  }
  const rows = await p.evaluate(`JSON.stringify(${MEASURE}(${from}, ${to}, ${JSON.stringify(cams)}))`);
  await writeFile(join(out, `series-${season}-${q}-${variant}.json`), rows);
  console.log(season, q, variant, JSON.parse(rows).length, 'trees'); if (p.logs.length) console.log('PAGE ERRORS', p.logs.slice(0, 2).join('\n').slice(0, 500));
} finally { await p.close(); await server.close(); }
