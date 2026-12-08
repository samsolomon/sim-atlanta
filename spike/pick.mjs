// Tile spike 0b: screenshot a tiles view and report what the tile tree draws under a grid of points.
// node pick.mjs '<url>' out.png [low|high]
import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out, tier = 'low'] = process.argv.slice(2);
const b = await open(tier === 'low' ? { viewport: A16 } : { desktop: true });
try {
  await b.send('Page.navigate', { url });
  const t0 = Date.now(); let quiet = 0;
  while (Date.now() - t0 < 240000) { await sleep(1000); const p = await b.evaluate('window.__tileSpikePending ? __tileSpikePending() : -1').catch(() => -1); if (p === 0) { if (!quiet) quiet = Date.now(); if (Date.now() - quiet > 5000) break; } else quiet = 0; }
  const png = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out, Buffer.from(png.data, 'base64'));
  console.log(await b.evaluate('JSON.stringify((s => ({ drawnByLevel: s.drawnByLevel, selectedCost: s.selectedCost, K: s.K, kitMissing: s.kitMissing, standIn: s.standIn }))(__tileSpikeStats()))'));
  if (process.env.EVAL) for (const e of process.env.EVAL.split(';;')) console.log('EVAL', await b.evaluate(e).catch(x => String(x)));
  if (process.env.SHOT2) { await sleep(1500); const p2 = await b.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out.replace('.png', '-2.png'), Buffer.from(p2.data, 'base64')); }
  if (!process.env.NOPICK) for (const ny of [0.6, 0.4, 0.2, 0, -0.3, -0.6]) for (const nx of [-0.6, 0, 0.6]) console.log(nx, ny, await b.evaluate(`JSON.stringify(__tileSpikeObj.pick(${nx}, ${ny}).slice(0, 2))`));
} finally { await b.close(); }
