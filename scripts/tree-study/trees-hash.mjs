// node trees-hash.mjs OUT TIER DATE plain|VARIANT : SHA-256 of every tree buffer in the scene, and each drawn tree.
import { writeFile } from 'node:fs/promises';
import { CAMS, READ_TREES, openCity, page, serve } from './lib.mjs';
const [, , out, q, date, variant] = process.argv, plain = variant === 'plain';
const server = await serve({ study: !plain }), p = await page();
try {
  await openCity(p, server.url, { q, date, cam: CAMS.sherwood, extra: plain ? '' : '&treestudy=' + variant });
  const hash = await p.evaluate(`(async () => { const d = window.__cityDev, rows = [];
    d.scene.traverse(o => { if (!o.isInstancedMesh || o.geometry.type !== 'CylinderGeometry' || o.geometry.parameters.radiusBottom !== 0.24 || o.geometry.parameters.radialSegments !== 5) return;
      const c = o.parent.children, i = c.indexOf(o); rows.push([o.instanceMatrix.array[12] + ',' + o.instanceMatrix.array[14], c.slice(i - 2, i + 3)]); });
    rows.sort((a, b) => a[0] < b[0] ? -1 : 1); const parts = [];
    for (const [, ms] of rows) for (const m of ms) { parts.push(new Uint8Array(new Float32Array([m.count, m.material.opacity, m.geometry.attributes.position.count]).buffer)); parts.push(new Uint8Array(m.instanceMatrix.array.slice(0, m.count * 16).buffer)); if (m.instanceColor) parts.push(new Uint8Array(m.instanceColor.array.slice(0, m.count * 3).buffer)); }
    const all = new Uint8Array(parts.reduce((n, a) => n + a.length, 0)); let k = 0; for (const a of parts) { all.set(a, k); k += a.length; }
    return rows.length + ' rows, ' + all.length + ' bytes, ' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(b => b.toString(16).padStart(2, '0')).join(''); })()`);
  console.log(variant, q, date, hash);
  if (out !== '-') await writeFile(out, JSON.stringify(await p.evaluate(READ_TREES)));
} finally { await p.close(); await server.close(); }
