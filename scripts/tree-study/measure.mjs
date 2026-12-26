// node scripts/tree-study/measure.mjs OUT.json TIER DATE : the drawn trees at each share camera. One tier and date per process, so they run side by side.
import { writeFile } from 'node:fs/promises';
import { CAMS, READ_TREES, openCity, page, serve, view } from './lib.mjs';
const server = await serve(), result = {};
try {
  {
    const [, , , q, date] = process.argv;
    const p = await page();
    try {
      console.log(q, date, await openCity(p, server.url, { q, date, cam: CAMS.sherwood }));
      const trees = await p.evaluate(READ_TREES), seen = {};
      for (const [name, cam] of Object.entries(CAMS)) {
        await view(p, cam);
        seen[name] = await p.evaluate(`(() => { const c = window.__cityDev.camera, V = c.position.constructor, w = innerWidth, h = innerHeight; c.updateMatrixWorld();
          const px = (x, y, z) => { const v = new V(x, y, z).project(c); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h, v.z]; };
          return { fov: c.fov, zoom: c.zoom, cam: c.position.toArray(), trees: (${JSON.stringify(trees.map(t => [t.x, t.y, t.z]))}).map(([x, y, z], i) => { const a = px(x, y, z); if (a[2] > 1 || a[0] < 0 || a[0] > w || a[1] < 0 || a[1] > h) return null;
            const b = px(x, y + 1, z), d = Math.hypot(...['x', 'y', 'z'].map((k, j) => c.position[k] - [x, y, z][j])); return [i, Math.hypot(b[0] - a[0], b[1] - a[1]), h * c.zoom / (2 * d * Math.tan(c.fov * Math.PI / 360))]; }).filter(Boolean) }; })()`);
      }
      result[`${q}-${date}`] = { trees, seen };
    } finally { await p.close(); }
  }
} finally { await server.close(); }
await writeFile(process.argv[2], JSON.stringify(result));
