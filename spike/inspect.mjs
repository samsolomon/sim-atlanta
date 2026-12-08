import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, outFile, waitS = '90', low] = process.argv.slice(2);
const b = await open(low === 'low' ? { viewport: A16 } : { desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < +waitS * 1000) { await sleep(5000); process.stdout.write('.'); }
  const r = await b.evaluate('window.__tileSpike ? window.__tileSpike.inspect() : "no spike"');
  writeFileSync(outFile, JSON.stringify(r, null, 1));
  console.log('\nlogs:', b.logs.filter(l => /error|EXCEPTION/i.test(l)).slice(0, 10).join('\n'));
} finally { await b.close(); }
