// Tile spike: stills at each view once the tile tree has settled (pending 0, then 2 s).
// node spike/stills.mjs <url> <outDir> <prefix> [low] '<views JSON [[name,bearing,tilt,dist,x,z],...]>'
import { open, sleep, A16 } from './cdp.mjs';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
const [url, outDir, prefix, tierArg, viewsJson] = process.argv.slice(2);
const low = tierArg === 'low';
mkdirSync(outDir, { recursive: true });
const b = await open(low ? { viewport: A16 } : { desktop: true });
try {
  await b.send('Page.navigate', { url });
  // Board build, then the spike's start (it waits for the board to go quiet).
  const t0 = Date.now();
  while (Date.now() - t0 < 400000) { await sleep(2000); if (await b.evaluate('!!window.__tileSpikeStats || !location.search.includes("tiles")').catch(() => false)) break; }
  if (!url.includes('tiles=')) await sleep(30000);
  for (const [name, ...v] of JSON.parse(viewsJson)) {
    await b.evaluate(`(window.__spikeView ?? window.__setView)(${v.join(',')})`);
    const t1 = Date.now();
    await sleep(3000);
    while (Date.now() - t1 < 90000) { const p = await b.evaluate('window.__tileSpikePending ? __tileSpikePending() : 0'); if (!p) break; await sleep(1000); }
    await sleep(3000);
    const shot = await b.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(`${outDir}/${prefix}-${name}.png`, Buffer.from(shot.data, 'base64'));
    const st = await b.evaluate('JSON.stringify(window.__tileSpikeStats ? (({selected, drawnByLevel, gpuMB, texMB, kitMissing, firstColourMs}) => ({selected, drawnByLevel, gpuMB, texMB, kitMissing, firstColourMs}))(__tileSpikeStats()) : null)');
    const inv = await b.evaluate('JSON.stringify((i => ({geo: i.total.geometryMB, tex: i.total.textureMB, progs: i.gl.programs}))(__perf.inventory()))');
    appendFileSync(`${outDir}/stills.tsv`, [prefix, name, Math.round((Date.now() - t1) / 1000), st, inv].join('\t') + '\n');
    console.log(prefix, name, st, inv);
  }
  console.log('logs:', [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 200)))].slice(0, 6).join('\n'));
} finally { await b.close(); }
