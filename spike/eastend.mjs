// The east walk's end view (2300,-4500, bearing 90, tilt 50, 700 m): stats and a still, tiles or base.
import { open, sleep, A16 } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const [url, out] = process.argv.slice(2);
const b = await open({ viewport: A16 });
try {
  await b.send('Page.navigate', { url });
  await sleep(60000);
  console.log(await b.evaluate(`JSON.stringify({ r: (r => ({ calls: r.calls, tris: r.triangles }))(__perf.report(false).renderer), spike: window.__tileSpikeStats ? (({ drawnByLevel, selectedCost, selected }) => ({ drawnByLevel, selectedCost, selected }))(__tileSpikeStats()) : null })`));
  writeFileSync(out, Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 70 })).data, 'base64'));
} finally { await b.close(); }
