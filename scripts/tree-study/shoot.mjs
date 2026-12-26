// node shoot.mjs OUTDIR TIER DATE VARIANT[:VEIL] VIEW[,VIEW...]  VARIANT: a b c d e f. Prints counts per view.
import { mkdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CAMS, openCity, page, serve, shot, view } from './lib.mjs';
const [, , out, q, date, variant, views] = process.argv, [v, veil] = variant.split(':');
await mkdir(out, { recursive: true });
const close = { 'sherwood-close': [896, -5032, -170, 64, 150], 'ansley-close': [1122, -4364, -162, 64, 150] };
const server = await serve({ study: true }), p = await page();
try {
  const cams = { ...CAMS, ...close }, list = views.split(',');
  await openCity(p, server.url, { q, date, cam: cams[list[0]], extra: `&treestudy=${v === 'a' ? '' : v}${veil ? '&veil=' + veil : ''}` });
  for (const name of list) {
    await view(p, cams[name], 1800);
    await shot(p, join(out, `${name}-${date}-${q}-${variant.replace(':', '-veil')}.png`));
    const n = await p.evaluate(`(() => { const r = window.__cityDev.renderer.info; return { programs: r.programs.length, textures: r.memory.textures, geometries: r.memory.geometries }; })()`);
    const line = JSON.stringify({ variant, q, date, name, ...n }); console.log(line); await appendFile(join(out, 'counts.jsonl'), line + '\n');
  }
  if (p.logs.length) console.log('PAGE ERRORS', p.logs.slice(0, 2).join('\n').slice(0, 800));
} finally { await p.close(); await server.close(); }
