// node exact.mjs OUT.json TIER DATE a|g|n1|n2 : hashes what the trees draw on given days. compare: node exact.mjs --compare A.json B.json
import { readFile, writeFile } from 'node:fs/promises';
import { CAMS, openCity, page, serve } from './lib.mjs';
if (process.argv[2] === '--compare') {
  const [A, B] = await Promise.all(process.argv.slice(3, 5).map(async f => JSON.parse(await readFile(f)))); let bad = 0;
  for (const day of Object.keys(A.all)) { const same = A.all[day] === B.all[day], d = +day, summer = d >= 120 && d <= 307; if (summer && !same) bad++; console.log('day', day, summer ? 'summer' : 'changing/bare', 'every tree', same ? 'IDENTICAL' : 'differs'); }
  const k = Object.keys(A.walk), diff = k.filter(x => A.walk[x] !== B.walk[x]); if (diff.length || k.length !== Object.keys(B.walk).length || !k.length) bad++;
  console.log('Kendeda walk:', new Set(k.map(x => x.split('@')[0])).size, 'trees x', Object.keys(A.all).length, 'days,', diff.length, 'differ'); process.exit(bad ? 1 : 0);
}
const [, , out, q, date, variant] = process.argv, server = await serve({ study: true }), p = await page();
try {
  await openCity(p, server.url, { q, date, cam: CAMS.ansley, extra: '&treestudy=' + (variant === 'a' ? '' : variant) });
  const r = await p.evaluate(`(async () => {
    const { kendedaDistance } = await import('/src/city/kendeda-walk.ts'), d = window.__cityDev, all = {}, walk = {};
    const worlds = window.__treeStudyWorlds.filter(w => { let o = w.group; while (o.parent) o = o.parent; return o === d.scene && w.trees.length; }).sort((a, b) => a.trees[0].x - b.trees[0].x || a.trees[0].z - b.trees[0].z);
    const hex = async parts => { let n = 0; for (const a of parts) n += a.byteLength; const all = new Uint8Array(n); let k = 0; for (const a of parts) { all.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), k); k += a.byteLength; }
      return [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(b => b.toString(16).padStart(2, '0')).join(''); };
    for (const day of [172, 15, 60, 80, 95, 120, 200, 290, 307, 325, 335, 345]) {
      const parts = [];
      for (const w of worlds) {
        w.setSeason(day);
        const M = m => parts.push(new Float32Array([m.count]), m.instanceMatrix.array.slice(0, m.count * 16), ...(m.instanceColor ? [m.instanceColor.array.slice(0, m.count * 3)] : []));
        M(w.canopy); M(w.pines); M(w.trunks); M(w.branches); parts.push(new Float32Array([w.veil.count]));
        const drawn = new Map(), see = (limbs, veil) => { for (let i = 0; i < limbs.count; i++) { const a = limbs.instanceMatrix.array.slice(i * 16, i * 16 + 16); drawn.set(a[12] + ',' + a[14], [a, limbs.geometry.attributes.position.array, limbs.geometry.attributes.color?.array ?? new Float32Array(1), new Float32Array([limbs.visible, limbs.castShadow, i < veil.count, i < veil.count ? veil.material.opacity : 0])]); } };
        see(w.branches, w.veil); if (w.keptLimbs) see(w.keptLimbs.limbs, w.keptLimbs.veil);
        for (const [i, t] of w.trees.entries()) if (kendedaDistance(t.x, t.z) < 18) {
          const [k0, k1] = t.c < 0.18 ? [0, 0] : w.leafRange[i];
          walk[t.x + ',' + t.z + '@' + day] = await hex([w.trunks.instanceMatrix.array.slice(i * 16, i * 16 + 16), w.canopy.instanceMatrix.array.slice(k0 * 16, k1 * 16), w.canopy.instanceColor.array.slice(k0 * 3, k1 * 3), ...(drawn.get(Math.fround(t.x) + ',' + Math.fround(t.z)) ?? [])]);
        }
      }
      all[day] = await hex(parts);
    }
    return { all, walk };
  })()`);
  await writeFile(out, JSON.stringify(r)); console.log(q, variant, Object.keys(r.walk).length, 'walk samples');
} finally { await p.close(); await server.close(); }
