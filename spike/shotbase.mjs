import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out, wait] = process.argv.slice(2);
const b = await open({ desktop: true });
try { await b.send('Page.navigate', { url }); await sleep(Number(wait ?? 60) * 1000);
  writeFileSync(out, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).data, 'base64')); } finally { await b.close(); }
