#!/usr/bin/env node
/**
 * The streaming blink check (docs/streaming-plan.md §8, increment 3): City with and without
 * ?stream=1 must look the same at the same cameras, except where row 1 is.
 *
 *   node scripts/stream-blink.mjs --url http://127.0.0.1:5173 --out <dir> [--tiers high,low]
 *     [--times 14:00,22:00] [--views bofa,board] [--flag 0.05] [--no-mask]
 *
 * Needs a dev server (it moves the camera with window.__setView) and staged data. Per tier and time
 * it loads City three times (?stream=0, again, ?stream=1: explicit, so the check still compares the
 * two after streaming becomes the default), visits every view in each, and counts the
 * pixels that differ by more than THRESHOLD on any channel, leaving out row 1's footprint as the
 * camera sees it. Off against off is the noise floor (film grain, anything that moves); a view is
 * flagged when stream-on exceeds it by more than --flag percent of the frame. A noise floor over
 * NOISY is a bad capture (a half-built frame), not noise: stream-off is captured again, and a view
 * still that noisy is flagged as unstable. Writes report.json, the frames, and a diff picture for each
 * flagged view. Exits 1 if any view is flagged.
 *
 * --no-mask is the check's own check: row 1 is then compared too, so views that show it must be flagged.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launchChrome } from './chrome-cdp.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = opt('--url', 'http://127.0.0.1:5173');
const out = resolve(opt('--out', 'stream-blink'));
const tiers = opt('--tiers', 'high,low').split(',');
const times = opt('--times', '14:00,22:00').split(',');
const flag = Number(opt('--flag', 0.05));
const unmasked = args.includes('--no-mask');
const THRESHOLD = 32;
/** Percent: stream-off against itself above this is a bad capture. */
const NOISY = 0.5;
const SIZE = [1280, 800];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// [x, z, bearing, tilt, dist]: the three openers (city/opening-shots.ts), the full board, a wide
// view with row 1 in frame, and stops along a dolly down to the seam.
const VIEWS = {
  bofa: [328, -2322, -40, 67, 1287],
  ansley: [610, -3703, -135, 70, 1287],
  centennial: [286, -335, 143, 70, 1287],
  board: [400, -2300, -15, 35, 20060],
  wide: [400, -300, 0, 50, 4200],
  'dolly-6000': [400, -200, 180, 50, 6000],
  'dolly-2000': [400, 400, 180, 55, 2000],
  'dolly-700': [400, 700, 180, 55, 700],
  // Within row 1's load reach (300 m), so with streaming it mounts: last, as it then stays.
  'dolly-900': [400, 900, 180, 55, 700],
};
/** Openers City frames farther out on a tier (opening-shots.ts `minDist`). */
const MIN_DIST = { ansley: { low: 2400 } };
const views = (opt('--views', null)?.split(',') ?? Object.keys(VIEWS)).map(id => {
  if (!VIEWS[id]) { console.error(`unknown view ${id}; have ${Object.keys(VIEWS).join(', ')}`); process.exit(2); }
  return id;
});
/** Row 1 with a margin for its seam blend and skirt: x, z in scene metres, and a height range. */
const ROW = { minX: -1010, maxX: 1810, minZ: 1070, maxZ: 1520, minY: -90, maxY: 60 };

async function session(url, body) {
  const chrome = await launchChrome('stream-blink-', ['--headless=new', `--window-size=${SIZE}`, '--use-angle=metal', '--enable-gpu']);
  try {
    const ws = new WebSocket(chrome.wsUrl);
    await new Promise(r => ws.addEventListener('open', r, { once: true }));
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
    const send = (method, params = {}) => new Promise((res, rej) => {
      const n = ++id, timer = setTimeout(() => rej(Error('CDP timeout: ' + method)), 120000);
      pending.set(n, m => { clearTimeout(timer); res(m); });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    const ev = async expression => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description);
      return r.result?.result?.value;
    };
    await send('Page.enable');
    await send('Page.navigate', { url });
    await body({ ev, send });
    ws.close();
  } finally { await chrome.close(); }
}

/** Screen polygons covering the row as the camera sees it: a grid over its box, in CSS pixels. */
const maskExpr = `(() => {
  const camera = window.__cityDev.camera, canvas = window.__cityDev.renderer.domElement, box = canvas.getBoundingClientRect();
  const R = ${JSON.stringify(ROW)}, polys = [];
  camera.updateMatrixWorld();
  const point = (x, y, z) => {
    const v = camera.position.clone().set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -camera.near) return null;
    v.applyMatrix4(camera.projectionMatrix);
    return [box.left + (v.x + 1) / 2 * box.width, box.top + (1 - v.y) / 2 * box.height];
  };
  const NX = 56, NZ = 9;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const xs = [R.minX + (R.maxX - R.minX) * i / NX, R.minX + (R.maxX - R.minX) * (i + 1) / NX];
    const zs = [R.minZ + (R.maxZ - R.minZ) * j / NZ, R.minZ + (R.maxZ - R.minZ) * (j + 1) / NZ];
    const corners = [];
    for (const y of [R.minY, R.maxY]) for (const x of xs) for (const z of zs) corners.push(point(x, y, z));
    const seen = corners.filter(Boolean);
    if (seen.length < 3) continue;
    // The cell's screen hull (its faces overlap, so filling the hull covers them all).
    seen.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = list => { const h = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    polys.push([...half(seen), ...half([...seen].reverse())]);
  }
  return polys;
})()`;

async function capture(tier, time, stream, tag) {
  const frames = {};
  const url = `${base}/?view=city&q=${tier}&dev&speed=0.001&t=2026-11-20T${time}:00-05:00&open=board&stream=${stream ? 1 : 0}&east=0&clean`;
  await session(url, async ({ ev, send }) => {
    const t0 = Date.now();
    while (!(await ev('(window.__cityDev?.areas?.()?.size ?? 0) >= 12 && !!window.__setView'))) {
      if (Date.now() - t0 > 240000) throw Error(`${tag}: City did not load its areas`);
      await sleep(1000);
    }
    // The page's UI is left out of the frames: its radio artwork is random per load.
    await ev(`(document.head.appendChild(Object.assign(document.createElement('style'), { textContent: 'body * { visibility: hidden !important } canvas { visibility: visible !important }' })), true)`);
    await sleep(8000);
    for (const id of views) {
      const [x, z, bearing, tilt, framed] = VIEWS[id];
      const dist = Math.max(framed, MIN_DIST[id]?.[tier] ?? 0);
      await ev(`(window.__setView(${bearing}, ${tilt}, ${dist}, ${x}, ${z}), true)`);
      await sleep(9000);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      const file = join(out, `${id}-${tier}-${time.replace(':', '')}-${tag}.png`);
      writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
      frames[id] = { file, mask: await ev(maskExpr) };
    }
  });
  return frames;
}

/** Share (percent) of unmasked pixels that differ, and a picture of them, computed in a canvas. */
async function compare(ev, a, b, mask, picture) {
  const data = f => `data:image/png;base64,${readFileSync(f).toString('base64')}`;
  return ev(`(async () => {
    const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const [a, b] = await Promise.all([load(${JSON.stringify(data(a))}), load(${JSON.stringify(data(b))})]);
    const w = a.width, h = a.height, canvas = new OffscreenCanvas(w, h), g = canvas.getContext('2d', { willReadFrequently: true });
    const pixels = image => { g.clearRect(0, 0, w, h); g.drawImage(image, 0, 0); return g.getImageData(0, 0, w, h).data; };
    const A = pixels(a), B = pixels(b);
    g.clearRect(0, 0, w, h);
    const k = w / ${SIZE[0]};
    g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 6;
    for (const poly of ${JSON.stringify(mask)}) { g.beginPath(); poly.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.closePath(); g.fill(); g.stroke(); }
    const M = g.getImageData(0, 0, w, h).data;
    const view = new ImageData(new Uint8ClampedArray(A), w, h);
    let differ = 0, counted = 0, masked = 0;
    for (let i = 0; i < A.length; i += 4) {
      if (M[i + 3] > 0) { masked++; view.data[i + 2] = 255; continue; }
      counted++;
      if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${THRESHOLD}) { differ++; view.data[i] = 255; view.data[i + 1] = 0; view.data[i + 2] = 255; }
    }
    let png = null;
    if (${!!picture}) { g.putImageData(view, 0, 0); const blob = await canvas.convertToBlob({ type: 'image/png' }); png = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob); }); }
    return { percent: differ / Math.max(1, counted) * 100, maskedPercent: masked / (w * h) * 100, png };
  })()`);
}

mkdirSync(out, { recursive: true });
const report = [];
for (const tier of tiers) for (const time of times) {
  console.log(`${tier} ${time}: capturing`);
  const off = await capture(tier, time, false, 'off');
  const again = await capture(tier, time, false, 'off2');
  const on = await capture(tier, time, true, 'on');
  await session('about:blank', async ({ ev }) => {
    const maskOf = id => unmasked ? [] : on[id].mask;
    const noiseOf = async (id, other) => compare(ev, off[id].file, other[id].file, maskOf(id), false);
    const noises = new Map();
    for (const id of views) noises.set(id, await noiseOf(id, again));
    // A bad off capture: take it again.
    if (views.some(id => noises.get(id).percent > NOISY)) {
      console.log(`  ${tier} ${time}: stream-off differs from itself; capturing it again`);
      const third = await capture(tier, time, false, 'off3');
      for (const id of views) if (noises.get(id).percent > NOISY) noises.set(id, await noiseOf(id, third));
    }
    for (const id of views) {
      // The same mask for both comparisons: the row as the streaming frame sees it.
      const noise = noises.get(id);
      const stream = await compare(ev, off[id].file, on[id].file, maskOf(id), true);
      const unstable = noise.percent > NOISY;
      const flagged = unstable || stream.percent - noise.percent > flag;
      if (flagged) writeFileSync(join(out, `${id}-${tier}-${time.replace(':', '')}-diff.png`), Buffer.from(stream.png, 'base64'));
      const row = { view: id, tier, time, noisePercent: +noise.percent.toFixed(3), streamPercent: +stream.percent.toFixed(3), maskedPercent: +stream.maskedPercent.toFixed(1), unstable, flagged };
      report.push(row);
      console.log(`  ${id.padEnd(11)} noise ${row.noisePercent}%  stream ${row.streamPercent}%  masked ${row.maskedPercent}%${unstable ? '  UNSTABLE' : flagged ? '  FLAGGED' : ''}`);
    }
  });
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1) + '\n');
}
const flagged = report.filter(r => r.flagged);
console.log(flagged.length ? `stream-blink: ${flagged.length} of ${report.length} views differ` : `stream-blink: ${report.length} views match`);
process.exit(flagged.length ? 1 : 0);
