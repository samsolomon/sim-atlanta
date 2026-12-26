// node shoot.mjs OUTDIR TIER DATE VARIANT[:VEIL] VIEW[,VIEW...]  VARIANT: a g n1 n2. Prints counts per view.
import { mkdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CAMS, openCity, page, serve, shot, view } from './lib.mjs';
const [, , out, q, date, variant, views] = process.argv, [v, veil, taper] = variant.split(':'); // n1:0.3:0 = blunt limbs
await mkdir(out, { recursive: true });
const close = { 'sherwood-close': [896, -5032, -170, 64, 150], 'ansley-close': [1122, -4364, -162, 64, 150], 'loring-close': [-702, -4889, 159, 64, 150] };
const server = await serve({ study: true }), p = await page();
try {
  // Any other view name is a camera: NAME@x,z,bearing,tilt,distance with _ for the commas.
  const cams = { ...CAMS, ...close }, list = views.split(',').map(v => { const [n, c] = v.split('@'); if (c) cams[n] = c.split('_').map(Number); return n; });
  await openCity(p, server.url, { q, date, cam: cams[list[0]], extra: `&treestudy=${v === 'a' ? '' : v}${veil ? '&veil=' + veil : ''}${taper ? '&taper=' + taper : ''}` });
  for (const name of list) {
    await view(p, cams[name], 1800);
    await shot(p, join(out, `${name}-${date}-${q}-${variant.replace(/:/g, '-')}.png`));
    if (process.env.BARE_VIEW) {
      // The same view without its trees (their shadows stay): coverage.py counts what they hide.
      const hide = on => p.evaluate(`window.__cityDev.scene.traverse(o => { if (o.isInstancedMesh && o.userData.perf === 'trees') o.layers.${on ? 'disable' : 'enable'}(0); })`);
      await hide(true); await new Promise(r => setTimeout(r, 400)); await shot(p, join(out, `${name}-${date}-${q}-${variant.replace(/:/g, '-')}-notrees.png`)); await hide(false);
    }
    const n = await p.evaluate(`(() => { const r = window.__cityDev.renderer.info; return { programs: r.programs.length, textures: r.memory.textures, geometries: r.memory.geometries }; })()`);
    const line = JSON.stringify({ variant, q, date, name, ...n }); console.log(line); await appendFile(join(out, 'counts.jsonl'), line + '\n');
  }
  if (p.logs.length) console.log('PAGE ERRORS', p.logs.slice(0, 2).join('\n').slice(0, 800));
} finally { await p.close(); await server.close(); }
