// Tile spike 0b: drive /spike-bench.html in my own headless Chrome; print the page's log.
// node bench.mjs '<url>' [a16]
import { open, sleep, A16 } from './cdp.mjs';
const url = process.argv[2], a16 = process.argv[3] === 'a16';
const c = await open(a16 ? { viewport: A16, cpu: 6 } : {});
try {
  await c.send('Page.navigate', { url });
  const t0 = Date.now();
  let title = '';
  while (Date.now() - t0 < 15 * 60e3) { await sleep(2000); title = await c.evaluate('document.title'); if (title.startsWith('BENCH ')) break; }
  console.log(await c.evaluate('document.getElementById("out").textContent'));
  for (const l of c.logs.filter(l => /error|EXCEPTION/i.test(l)).slice(0, 10)) console.log('LOG', l.slice(0, 400));
} finally { await c.close(); }
