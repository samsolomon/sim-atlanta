// Dump JS sig -> glSig for every kit material (dev only), plus the GLSL behind each gl hash.
import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.__glsrc = {};' });
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) { await sleep(2000); if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(8000);
  const j = await b.evaluate(`(() => { const sp = __tileSpikeObj; const by = new Map();
    for (const [k, m] of sp.kit) { if (!by.has(m)) by.set(m, []); by.get(m).push(k); }
    const pairs = [...by.values()].map(ks => ({ js: ks.filter(k => !k.includes('|gl:')), gl: ks.filter(k => k.includes('|gl:')) }));
    return JSON.stringify({ pairs, src: globalThis.__glsrc, missing: __tileSpikeStats().kitMissingSigs }); })()`);
  writeFileSync(out, j); console.log('ok', j.length);
} finally { await b.close(); }
