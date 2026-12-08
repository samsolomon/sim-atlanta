// Tile spike: the opener test (§6). Each still is a fresh load of ?open=<shot> with the grade pass off,
// today's board (release 35's tree) or the tile tree, so the two can be blink-compared and pixel-diffed.
// node spike/opener.mjs <base> <outDir> <tier low|high> <clock HH:MM> <mode base|tiles> [shots...]
import { open, sleep, A16 } from './cdp.mjs';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
const [base, outDir, tier, clock, mode, ...rest] = process.argv.slice(2);
const shots = rest.length ? rest : ['bofa', 'ansley', 'centennial', 'board'];
mkdirSync(outDir, { recursive: true });
for (const shot of shots) {
  const t = `2026-12-01T${clock}:00-05:00`;
  const url = `${base}/?view=city&open=${shot}&t=${encodeURIComponent(t)}&speed=0.001&perf=silent&nopass=grade${mode === "tiles" ? "&tiles=1&stream=0" + (process.env.EXTRA ?? "") : ""}`;
  const b = await open(tier === 'low' ? { viewport: A16 } : { desktop: true });
  const t0 = Date.now();
  try {
    await b.send('Page.navigate', { url });
    let quietSince = 0;
    while (Date.now() - t0 < 300000) {
      await sleep(1000);
      const s = await b.evaluate(`JSON.stringify({ building: window.__perf?.building ?? 1, spike: window.__tileSpikeStats ? __tileSpikeStats().firstColourMs : null, pending: window.__tileSpikePending ? __tileSpikePending() : -1 })`).catch(() => null);
      if (!s) continue;
      const o = JSON.parse(s);
      const ok = mode === 'tiles' ? o.spike && o.pending === 0 : o.building === 0;
      if (!ok) { quietSince = 0; continue; }
      if (!quietSince) quietSince = Date.now();
      if (Date.now() - quietSince > (mode === 'tiles' ? 5000 : 15000)) break;
    }
    await sleep(2000);
    const png = await b.send('Page.captureScreenshot', { format: 'png' });
    const name = `${tier}-${clock.replace(':', '')}-${shot}-${mode}.png`;
    writeFileSync(`${outDir}/${name}`, Buffer.from(png.data, 'base64'));
    const st = await b.evaluate('JSON.stringify({ inv: (i => i && ({ geo: i.total.geometryMB, tex: i.total.textureMB }))(__perf.report(true).memory), r: (r => ({ calls: r.calls, tris: r.triangles, progs: r.programs }))(__perf.report(false).renderer), spike: window.__tileSpikeStats ? (({ drawnByLevel, selectedCost }) => ({ drawnByLevel, selectedCost }))(__tileSpikeStats()) : null })').catch(e => String(e));
    appendFileSync(`${outDir}/opener.tsv`, [name, Math.round((Date.now() - t0) / 1000), st].join('\t') + '\n');
    console.log(name, Math.round((Date.now() - t0) / 1000), 's', st);
    const errs = [...new Set(b.logs.filter(l => /error|EXCEPTION/i.test(l)).map(l => l.slice(0, 200)))].slice(0, 3);
    if (errs.length) console.log('  logs:', errs.join(' | '));
  } finally { await b.close(); }
}
