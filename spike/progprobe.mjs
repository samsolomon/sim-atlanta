// Record every linked WebGL program (its #define lines + a hash of the rest) for a tiles-vs-base diff.
import { open, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out, waitTiles] = process.argv.slice(2);
const b = await open({ desktop: true });
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { globalThis.__progs = [];
    const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
    P.linkProgram = function (p) { try { const src = this.getAttachedShaders(p).map(s => this.getShaderSource(s)).join('\\n');
      let h = 0; for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
      const defs = src.split('\\n').filter(l => l.startsWith('#define') && !/GLSL|PI|RECIPROCAL|EPSILON|saturate|whiteComplement|LOG2|HIGH_PRECISION|SHADER_TYPE|SHADER_NAME|USE_SHADOWMAP_|NUM_|PHYSICAL|STANDARD|LAMBERT|PHONG|BASIC/.test(l)).join(' ');
      const name = (src.match(/#define SHADER_NAME (.*)/) || [])[1] || ''; const type = (src.match(/#define SHADER_TYPE (.*)/) || [])[1] || '';
      __progs.push({ h, name, type, defs, len: src.length, t: Math.round(performance.now()) }); } catch {} return link.call(this, p); }; })();` });
  await b.send('Page.navigate', { url });
  const t0 = Date.now();
  await sleep(20000);
  while (waitTiles && Date.now() - t0 < 300000) { await sleep(2000);
    if (await b.evaluate('!!(window.__tileSpikeStats && __tileSpikeStats().firstColourMs && __tileSpikePending() === 0)').catch(() => false)) break; }
  await sleep(waitTiles ? 10000 : 60000);
  const j = await b.evaluate('JSON.stringify(__progs)');
  writeFileSync(out, j); console.log(JSON.parse(j).length);
} finally { await b.close(); }
