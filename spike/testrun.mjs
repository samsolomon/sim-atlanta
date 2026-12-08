// node spike/testrun.mjs <url> [low] : open, wait for __tileSpikeTests.done, print, screenshot.
import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, tier, shot] = process.argv.slice(2);
const b = await open(tier === 'low' ? { viewport: A16, cpu: Number(process.env.CPU ?? 1) } : { desktop: true });
const t0 = Date.now();
try {
  await b.send('Page.navigate', { url });
  let r = null;
  while (Date.now() - t0 < 900000) { await sleep(3000); r = await b.evaluate('window.__tileSpikeTests ? JSON.stringify(__tileSpikeTests) : null').catch(() => null); if (r && JSON.parse(r).done) break; }
  console.log(Math.round((Date.now() - t0) / 1000), 's', r);
  console.log('stats', await b.evaluate('window.__tileSpikeStats ? JSON.stringify(__tileSpikeStats()) : null').catch(e => String(e)));
  if (shot) writeFileSync(shot, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64'));
  console.log('logs:', [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 300)))].slice(0, 8).join('\n'));
} finally { await b.close(); }
