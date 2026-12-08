// Tile spike: open City in headless Chrome, let it build, export leaves (window.__tileSpike.export).
// node spike/export.mjs <url> <form> <level> <mapPx> <waitS> [low] [leaves...|all]
import { open, sleep, A16 } from './cdp.mjs';
const [url, form, level, mapPx, waitS, tierArg, ...rest] = process.argv.slice(2);
const low = tierArg === 'low';
let leaves = rest;
if (!leaves.length || leaves[0] === 'all') { leaves = []; for (let i = 37; i <= 42; i++) for (let j = 32; j <= 41; j++) leaves.push(`${i},${j}`); }
const b = await open(low ? { viewport: A16 } : { desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < +waitS * 1000) { await sleep(5000); process.stdout.write('.'); }
  const pre = await b.evaluate(`JSON.stringify(__perf.inventory().total)`);
  console.log('\ninventory', pre);
  const r = await b.evaluate(`__tileSpike.export(${JSON.stringify({ leaves, form, level: +level, mapPx: +mapPx, tier: low ? 'low' : 'high', lmPx: low ? 128 : 256 })}).then(r => JSON.stringify(r))`, 900000);
  console.log(r.slice(0, 3000));
  console.log('logs:', b.logs.filter(l => /error|EXCEPTION/i.test(l)).slice(0, 10).join('\n'));
} finally { await b.close(); }
