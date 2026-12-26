// node dump.mjs OUT.json TIER VARIANT : bare trees as drawn on 4 January, June leaf radius, and City's street widths.
import { writeFile } from 'node:fs/promises';
import { CAMS, openCity, page, serve } from './lib.mjs';
const [, , out, q, variant] = process.argv, server = await serve({ study: true }), p = await page();
try {
  await openCity(p, server.url, { q, date: 'jan', cam: CAMS.ansley, extra: '&treestudy=' + (variant === 'a' ? '' : variant) });
  const r = await p.evaluate(`(async () => {
    const { roadWidth } = await import('/src/terrain/transport-data.ts'), { rng } = await import('/src/vignette/geom.ts'), d = window.__cityDev;
    const rb = rng(5), tilt = Array.from({ length: 6 }, () => 0.5 + rb() * 0.5), trees = [];
    for (const w of window.__treeStudyWorlds.filter(w => { let o = w.group; while (o.parent) o = o.parent; return o === d.scene && w.trees.length; })) {
      w.setSeason(4); const rows = new Map();
      for (const [i, t] of w.trees.entries()) if (t.c >= 0.21) { const e = w.branchMatrices[i].elements; rows.set(i, { x: t.x, z: t.z, group: t.group ?? '', kept: !!t.kept, w: Math.hypot(e[0], e[2]), h: e[5], base: e[13] - t.y, yaw: t.c * 40 }); }
      w.setSeason(180); const a = w.canopy.instanceMatrix.array;
      for (const [i, o] of rows) { const t = w.trees[i]; let R = 0; for (let k = w.leafRange[i][0]; k < w.leafRange[i][1]; k++) for (const c of [0, 4, 8]) for (const s of [1, -1]) R = Math.max(R, Math.hypot(a[k * 16 + 12] + s * a[k * 16 + c] - t.x, a[k * 16 + 14] + s * a[k * 16 + c + 2] - t.z)); o.june = R; trees.push(o); }
    }
    const names = [...d.areas().keys()], roads = [];
    for (const n of ['brookwood-south', 'brookwood-station', 'r16', 'midtown-upper', 'midtown-central', 'midtown-south', 'south-band', 'south-corner', 'north-band', 'north-corner', 'summerhill-north', ...Array.from({ length: 11 }, (_, i) => 'east-s' + (i + 1))]) {
      const c = await fetch('/data/scene/square-board/' + n + '/context.json').then(r => r.json());
      for (const r of c.roads) if (!r.tunnel) roads.push({ cls: r.cls, w: roadWidth(r), pts: r.pts, bridge: !!r.bridge });
    }
    return { names, tilt, trees, roads };
  })()`);
  await writeFile(out, JSON.stringify(r)); console.log(q, variant, r.trees.length, 'bare trees;', r.names.join(' '));
} finally { await p.close(); await server.close(); }
