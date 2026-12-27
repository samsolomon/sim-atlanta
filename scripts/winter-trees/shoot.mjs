// node shoot.mjs CHECKOUT OUTDIR high|low DATE[,DATE] VIEW[,VIEW] [extra query] : City stills with no page chrome.
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { CAMS, openCity, page, serve, shot, view } from './lib.mjs';
const [, , root, dir, q, dates, views, extra = ''] = process.argv, out = resolve(dir);
await mkdir(out, { recursive: true });
const server = await serve(root), p = await page();
try {
  for (const date of dates.split(',')) {
    await openCity(p, server.url, { q, date, cam: CAMS[views.split(',')[0]], extra });
    for (const v of views.split(',')) { await view(p, CAMS[v]); await shot(p, join(out, `${v}-${date}-${q}.png`)); }
  }
  console.log(q, dates, 'done', p.logs.length ? 'PAGE ERRORS ' + p.logs[0].slice(0, 300) : '');
} finally { await p.close(); await server.close(); }
