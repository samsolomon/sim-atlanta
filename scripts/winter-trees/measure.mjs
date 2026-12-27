// node measure.mjs CHECKOUT OUT.json high|low [extra query] : what every generic broadleaf draws on the 12 boards City
// loads without streaming. All 25 boards: web/src/square-board/winter-rows.test.ts.
//   exact   hashes on 12 days: each day's whole canopy, pines, trunks and limbs, and each Kendeda tree's
//   series  top and width per day through fall and spring, for the trees near the three share cameras
//   jumps   the largest one-day change, for every tree
//   trees   bare size on 4 January and June leaf radius, with City's street widths (overlaps.py)
// Reads only instance matrices, so it measures any version of vignette/world.ts. compare.mjs judges two.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { CAMS, openCity, page, serve } from './lib.mjs';
const [, , root, file, q, extra = ''] = process.argv, out = resolve(file), server = await serve(root), p = await page();
const MEASURE = `(async cams => {
  const d = window.__cityDev, { World } = await import('/src/vignette/world.ts'), { kendedaDistance } = await import('/src/city/kendeda-walk.ts');
  const { roadWidth } = await import('/src/terrain/transport-data.ts'), { rng } = await import('/src/vignette/geom.ts');
  // A World registers itself the first time its area changes season.
  const found = new Set(), set = World.prototype.setSeason; World.prototype.setSeason = function (day) { found.add(this); return set.call(this, day); };
  for (const [, a] of d.areas()) a.setSeason(171);
  const worlds = [...found].filter(w => w.trees.length).sort((a, b) => a.trees[0].x - b.trees[0].x || a.trees[0].z - b.trees[0].z);
  const key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10), leafy = t => t.c >= 0.21;
  const sets = w => [w.bare ?? { limbs: w.branches, veil: w.veil }, w.walkBare ?? w.keptLimbs].filter(Boolean);
  const sha = async parts => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
  // Which canopy instances are each tree's: a crown's first clump sits over its trunk.
  const leaves = w => { const at = new Map(w.trees.map(t => [key(t.x, t.z), t])), a = w.canopy.instanceMatrix.array, r = new Map(); let k = null;
    for (let i = 0; i < w.canopy.count; i++) { const x = a[i * 16 + 12], z = a[i * 16 + 14], t = at.get(key(x, z)); if (t && Math.hypot(t.x - x, t.z - z) < .01) r.set(k = key(t.x, t.z), [i, i]); r.get(k)[1] = i + 1; }
    return r; };
  const extent = g => { let hi = -9, r = 0; const a = g.attributes.position; for (let i = 0; i < a.count; i++) { hi = Math.max(hi, a.getY(i)); r = Math.max(r, Math.hypot(a.getX(i), a.getZ(i))); } return [hi, r]; };
  const all = {}, walk = {};
  for (const day of [172, 15, 60, 80, 95, 120, 200, 290, 307, 325, 335, 345]) {
    const parts = [];
    for (const w of worlds) {
      w.setSeason(day);
      for (const m of [w.canopy, w.pines, w.trunks]) parts.push(new Float32Array([m.count]), m.instanceMatrix.array.slice(0, m.count * 16), ...(m.instanceColor ? [m.instanceColor.array.slice(0, m.count * 3)] : []));
      const limbs = new Map();
      for (const s of sets(w)) for (let i = 0; i < s.limbs.count; i++) { const a = s.limbs.instanceMatrix.array.slice(i * 16, i * 16 + 16);
        limbs.set(key(a[12], a[14]), [a, s.limbs.geometry.attributes.position.array, s.limbs.geometry.attributes.color.array, new Float32Array([s.limbs.visible, s.limbs.castShadow, i < s.veil.count, i < s.veil.count ? s.veil.material.opacity : 0])]); }
      for (const k of [...limbs.keys()].sort()) parts.push(...limbs.get(k));
      const range = leaves(w);
      for (const [i, t] of w.trees.entries()) if (kendedaDistance(t.x, t.z) < 18) { const [a, b] = range.get(key(t.x, t.z)) ?? [0, 0];
        walk[t.x + ',' + t.z + '@' + day] = await sha([w.trunks.instanceMatrix.array.slice(i * 16, i * 16 + 16), w.canopy.instanceMatrix.array.slice(a * 16, b * 16), w.canopy.instanceColor.array.slice(a * 3, b * 3), ...(limbs.get(key(t.x, t.z)) ?? [])]); }
    }
    all[day] = await sha(parts);
  }
  const series = [], jumps = {};
  for (const [season, from, to] of [['fall', 303, 364], ['spring', 50, 125]]) {
    const J = jumps[season] = { trees: 0, top: 0, width: 0, overTop: 0, overWidth: 0, topM: 0, widthM: 0 };
    for (const w of worlds) {
      const rows = w.trees.map((t, i) => ({ t, i, k: key(t.x, t.z), top: [], r: [] })).filter(o => leafy(o.t));
      const kinds = sets(w).flatMap(s => [[s.limbs, extent(s.limbs.geometry)], [s.veil, extent(s.veil.geometry)]]);
      for (let day = from; day <= to; day++) {
        w.setSeason(day);
        const L = new Map(), range = leaves(w), a = w.canopy.instanceMatrix.array, tr = w.trunks.instanceMatrix.array;
        for (const [m, [hi, r]] of kinds) { const b = m.instanceMatrix.array; for (let i = 0; i < m.count; i++) { const j = i * 16, k = key(b[j + 12], b[j + 14]), o = L.get(k) ?? [-99, 0]; L.set(k, [Math.max(o[0], b[j + 13] + hi * b[j + 5]), Math.max(o[1], r * Math.hypot(b[j], b[j + 2]))]); } }
        for (const o of rows) {
          let [top, r] = L.get(o.k) ?? [-99, 0]; top = Math.max(top, o.t.y + tr[o.i * 16 + 5]);
          const [k0, k1] = range.get(o.k) ?? [0, 0];
          for (let k = k0; k < k1; k++) { const j = k * 16; for (const c of [0, 4, 8]) for (const s of [1, -1]) { top = Math.max(top, a[j + 13] + s * a[j + c + 1]); r = Math.max(r, Math.hypot(a[j + 12] + s * a[j + c] - o.t.x, a[j + 14] + s * a[j + c + 2] - o.t.z)); } }
          o.top.push(+(top - o.t.y).toFixed(3)); o.r.push(+r.toFixed(3));
        }
      }
      for (const o of rows) {
        // The walk's trees change as they always have.
        if (kendedaDistance(o.t.x, o.t.z) < 18) continue;
        const jump = (v, scale) => { let rel = 0, m = 0; for (let i = 1; i < v.length; i++) { const e = Math.abs(v[i] - v[i - 1]) * scale; m = Math.max(m, e); rel = Math.max(rel, e / Math.max(v[i - 1] * scale, 1)); } return [rel, m]; };
        const [a, am] = jump(o.top, 1), [b, bm] = jump(o.r, 2);
        J.trees++; J.top = Math.max(J.top, a); J.width = Math.max(J.width, b); J.overTop += a > .15; J.overWidth += b > .15; J.topM = Math.max(J.topM, am); J.widthM = Math.max(J.widthM, bm);
        if (cams.some(c => Math.hypot(o.t.x - c[0], o.t.z - c[1]) < 300)) series.push({ season, k: o.k, blossom: (o.t.c * 131.7) % 1 < .18, top: o.top, r: o.r });
      }
    }
  }
  const rb = rng(5), tilt = Array.from({ length: 6 }, () => 0.5 + rb() * 0.5), trees = [];
  for (const w of worlds) {
    w.setSeason(4); const rows = new Map(w.trees.filter(leafy).map(t => [key(t.x, t.z), { x: t.x, z: t.z, y: t.y, yaw: t.c * 40, form: t.form ?? '' }]));
    for (const s of sets(w)) for (let i = 0; i < s.limbs.count; i++) { const e = s.limbs.instanceMatrix.array.subarray(i * 16, i * 16 + 16), o = rows.get(key(e[12], e[14])); o.w = Math.hypot(e[0], e[2]); o.h = e[5]; o.base = e[13] - o.y; }
    w.setSeason(180); const a = w.canopy.instanceMatrix.array, range = leaves(w);
    for (const [k, o] of rows) { let R = 0; const [k0, k1] = range.get(k); for (let i = k0; i < k1; i++) for (const c of [0, 4, 8]) for (const s of [1, -1]) R = Math.max(R, Math.hypot(a[i * 16 + 12] + s * a[i * 16 + c] - o.x, a[i * 16 + 14] + s * a[i * 16 + c + 2] - o.z)); o.june = R; if (o.w) trees.push(o); }
  }
  const names = [...d.areas().keys()], roads = [];
  for (const n of ['brookwood-south', 'brookwood-station', 'r16', 'midtown-upper', 'midtown-central', 'midtown-south', 'south-band', 'south-corner', 'north-band', 'north-corner', 'summerhill-north', ...Array.from({ length: 11 }, (_, i) => 'east-s' + (i + 1))]) {
    const c = await fetch('/data/scene/square-board/' + n + '/context.json').then(r => r.json());
    for (const r of c.roads) if (!r.tunnel) roads.push({ cls: r.cls, w: roadWidth(r), pts: r.pts, bridge: !!r.bridge });
  }
  return JSON.stringify({ exact: { all, walk }, jumps, series, trees, tilt, names, roads });
})`;
try {
  await openCity(p, server.url, { q, date: 'jan', cam: CAMS.ansley, extra });
  const r = await p.evaluate(`${MEASURE}(${JSON.stringify([CAMS.sherwood, CAMS.ansley, CAMS.loring])})`);
  await writeFile(out, r);
  const { jumps, trees, exact } = JSON.parse(r);
  console.log(q, trees.length, 'bare trees;', Object.keys(exact.walk).length, 'walk samples;', JSON.stringify(jumps));
  if (p.logs.length) console.log('PAGE ERRORS', p.logs.slice(0, 2).join('\n').slice(0, 500));
} finally { await p.close(); await server.close(); }
