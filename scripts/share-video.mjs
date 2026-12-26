#!/usr/bin/env node
/**
 * Study (#1281): short silent loops of a MARTA train and traffic for the share preview.
 *   node scripts/share-video.mjs --out <folder> [--angle curve,downtown] [--keep-frames]
 * Nothing in the build or the site runs this. It writes <angle>.mp4 and <angle>.png (the first
 * frame) to --out only. Needs the staged map data, Chrome and ffmpeg. See docs/share-video.md.
 *
 * Frames are stepped, not recorded: the page's clock is pinned, its random numbers are seeded, and
 * each animation frame runs only when this script asks, with a timestamp it chooses. So the film
 * grain, the traffic and the trains are the same on every run.
 */
import { launchChrome } from './chrome-cdp.mjs';
import { feedClock } from './feed-clock.mjs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const WIDTH = 1200, HEIGHT = 630, FPS = 30;
const SECONDS = 8;
/** The picture fades out for this long, then in for as long, where the clip goes back in time. */
const FADE = 0.3, FADE_COLOUR = '0x10141c';
/** Two-pass average, so 8 s stays under 3 MB. */
const BITRATE = 2_750_000;
/** Frames run before the first one kept, so camera damping and the day's light have settled. */
const WARM_UP = 30;

/**
 * `cam` is City's cam= value: target x, z, bearing, tilt, orbit distance. `start` is the Atlanta
 * time of the earliest moment filmed; `still` is how many seconds later the clip begins. The clip
 * plays on from the still, fades out, fades in at `start`, and plays up to the still again: the
 * file's last frame is the moment just before its first, and the first frame is clear of the fade.
 * No two moments are ever mixed, so there is never a second, see-through train.
 */
const ANGLES = {
  curve: { cam: [679, 540, -72, 70, 310], start: '11:24:37.5', still: 6 },
  downtown: { cam: [712, 498, 14, 70, 285], start: '11:24:33.5', still: 6.2 },
};

/** The share picture's card, with the address inside it and larger, to read at message size. It
 * stays up through the fade. Bottom left is clear of the train and the ATL sign in both views. */
const MARK = `<div style="position:fixed;left:32px;bottom:32px;padding:20px 28px 22px;border-radius:28px;background:#faf8f0ee;color:#171717;font:700 56px/1 system-ui">
  <div style="display:flex;align-items:center;gap:16px"><img src="/favicon-light.svg" style="width:50px"><span>Sim Atlanta</span></div>
  <div style="font-size:35px;font-weight:600;margin-top:14px">atlanta.solomon.io</div></div>`;

const args = process.argv.slice(2);
const option = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const out = option('--out');
const chosen = option('--angle')?.split(',') ?? Object.keys(ANGLES);
const unknown = chosen.filter(id => !ANGLES[id]);
if (!out || unknown.length) {
  console.error(`usage: share-video.mjs --out <folder> [--angle ${Object.keys(ANGLES).join(',')}] [--keep-frames]`);
  process.exit(2);
}
const run = (command, params) => {
  const r = spawnSync(command, params, { encoding: 'utf8' });
  if (r.error || r.status) throw Error(`${command}: ${r.error?.message ?? r.stderr}`);
  return r.stdout;
};
run('ffmpeg', ['-version']);

/** Runs in the page before anything else. */
function takeControl() {
  let seed = 1281;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const real = requestAnimationFrame.bind(window), realCancel = cancelAnimationFrame.bind(window);
  const queue = new Map();
  let held = false, next = 1e9;
  const hold = callback => { queue.set(++next, callback); return next; };
  window.requestAnimationFrame = callback => held ? hold(callback) : real(t => held ? hold(callback) : callback(t));
  window.cancelAnimationFrame = id => { if (!queue.delete(id)) realCancel(id); };
  window.__film = {
    hold() { held = true; },
    release() { held = false; const left = [...queue.values()]; queue.clear(); for (const f of left) real(f); },
    /** Run one animation frame at `ts` and return City's canvas, read before the browser clears it. */
    step(ts, keep) {
      const due = [...queue.values()];
      queue.clear();
      for (const f of due) f(ts);
      return keep ? window.__cityDev.renderer.domElement.toDataURL('image/png') : null;
    },
    /** What moves: MARTA cars and road vehicles inside the frame, with their place on it. */
    count(width, height) {
      const { scene, camera, trains } = window.__cityDev, V = camera.position.constructor;
      const onScreen = v => { v.project(camera); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1 ? [Math.round((v.x + 1) * width / 2), Math.round((1 - v.y) * height / 2)] : null; };
      const cars = trains.group.children.filter(c => c.visible && c.userData.trainId).map(c => onScreen(c.getWorldPosition(new V()))).filter(Boolean);
      const road = [];
      scene.traverseVisible(m => {
        if (!m.isInstancedMesh || !m.geometry.getAttribute('braking')) return;
        const a = m.instanceMatrix.array;
        for (let i = 0; i < m.count; i++) { const p = onScreen(new V(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]).applyMatrix4(m.matrixWorld)); if (p) road.push(p); }
      });
      return { trainCars: cars.length, road: road.length };
    },
  };
}

const web = fileURLToPath(new URL('../web/', import.meta.url));
const { createServer } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
const feed = await feedClock(async f => JSON.parse(await readFile(join(web, 'public/data/ga', f), 'utf8')));
const start = id => Date.parse(feed.at(ANGLES[id].start, `Share video ${id}`, { plain: true }));
const opened = start(chosen[0]);
await mkdir(resolve(out), { recursive: true });
const work = await mkdtemp(join(tmpdir(), 'share-video-'));
const server = await createServer({ root: web, server: { host: '127.0.0.1', port: 0 }, logLevel: 'silent' });
try {
  await server.listen();
  const browser = await launchChrome('share-video-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
  try {
    const ws = new WebSocket(browser.wsUrl);
    await new Promise(done => ws.addEventListener('open', done, { once: true }));
    const pending = new Map();
    let seq = 0;
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data), p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      m.error ? p.reject(Error(m.error.message)) : p.resolve(m.result);
    };
    const send = (method, params) => new Promise((resolve, reject) => {
      pending.set(++seq, { resolve, reject });
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const deadline = Date.now() + 300_000;
    const until = async (expression, what) => {
      while (!await evaluate(expression)) {
        if (Date.now() > deadline) throw Error(`City failed to ${what}`);
        await wait(300);
      }
    };
    await send('Page.enable', {});
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${takeControl})()` });
    await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, mobile: false, deviceScaleFactor: 1 });
    await send('Page.navigate', { url: `${server.resolvedUrls.local[0]}?view=city&q=high&perf=1&slice=0&stream=0&open=board&speed=0&t=${new Date(opened).toISOString()}` });
    await until('!!window.__cityDev?.areas()?.size && window.__perf?.phases.some(p => p.name === "ready")', 'open');
    // As share-previews.mjs: ask for every area, or what is drawn depends on how fast the build ran.
    await evaluate(`[...document.querySelectorAll('#city-info button')].find(b => /full board/i.test(b.textContent)).click()`);
    await until('window.__cityDev.areas().size === window.__cityDev.areaCount() && window.__perf.phases.some(p => p.name === "city:prewarmed")', 'load every area');
    // City draws the glass panels' blur into its own canvas, so hide the panels and let it notice.
    await evaluate(`(() => {
      const style = document.createElement('style');
      style.textContent = 'body > *:not(#view3d), #view3d > *:not(#view3d-canvas), #view3d-canvas > *:not(canvas) { display: none !important }';
      document.head.append(style);
      dispatchEvent(new Event('resize'));
    })()`);

    const filmed = [];
    for (const id of chosen) {
      const { cam: [x, z, bearing, tilt, distance], still } = ANGLES[id];
      const from = start(id), folder = join(work, id);
      await mkdir(folder);
      const clock = i => `__scene({ offsetMin: ${(from - opened + i * 1000 / FPS) / 60_000} })`;
      await evaluate(`${clock(0)}; __setView(${bearing}, ${tilt}, ${distance}, ${x}, ${z})`);
      // Lazy content follows the camera: wait until nothing drawn has changed for 4 s.
      let last = '', since = Date.now();
      while (Date.now() - since < 4000) {
        const now = await evaluate(`(() => { const d = __cityDev; let n = 0; d.scene.traverseVisible(() => n++); return [n, d.renderer.info.memory.geometries, d.renderer.info.programs.length].join(); })()`);
        if (now !== last) { last = now; since = Date.now(); }
        if (Date.now() > deadline) throw Error(`City failed to settle for ${id}`);
        await wait(300);
      }
      await evaluate('__film.hold()');
      await wait(100);
      // The grain and every eased motion follow this timestamp, not the wall clock.
      const ts = i => 10_000_000 + (i * 1000) / FPS;
      for (let i = -WARM_UP; i < 0; i++) await evaluate(`__film.step(${ts(i)})`);
      const frames = SECONDS * FPS, counts = [];
      for (let i = 0; i < frames; i++) {
        const { png, count } = await evaluate(`(() => { ${clock(i)}; const png = __film.step(${ts(i)}, true); return { png, count: __film.count(${WIDTH}, ${HEIGHT}) }; })()`);
        await writeFile(join(folder, String(i).padStart(4, '0') + '.png'), Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
        counts.push(count);
      }
      await evaluate('__film.release()');

      filmed.push({ id, folder, from, first: Math.round(still * FPS), frames, counts });
    }

    // The mark alone, on a clear background, to lay over every frame.
    await evaluate(`(() => {
      document.querySelectorAll('style, link[rel=stylesheet]').forEach(e => e.remove());
      document.documentElement.style.background = document.body.style.background = 'none';
      document.body.innerHTML = ${JSON.stringify(MARK)};
      return document.querySelector('img').decode();
    })()`);
    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const mark = join(work, 'mark.png');
    await writeFile(mark, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

    for (const { id, folder, from, first, frames, counts } of filmed) {
      const tail = frames - first, turn = tail / FPS;
      if (turn <= FADE || first / FPS <= FADE) throw Error(`${id}: the still is inside the fade`);
      const pictures = join(folder, '%04d.png'), file = join(resolve(out), id + '.mp4');
      const input = ['-framerate', String(FPS), '-start_number', String(first), '-i', pictures, '-framerate', String(FPS), '-i', pictures, '-i', mark];
      const filter = `[0:v]trim=end_frame=${tail},setpts=PTS-STARTPTS,format=gbrp,fade=t=out:st=${turn - FADE}:d=${FADE}:c=${FADE_COLOUR}[a];` +
        `[1:v]trim=end_frame=${first},setpts=PTS-STARTPTS,format=gbrp,fade=t=in:st=0:d=${FADE}:c=${FADE_COLOUR}[b];` +
        `[a][b]concat[c];[c][2:v]overlay=format=gbrp,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`;
      // One thread: with more, x264's rate control gives a slightly different file each run.
      // 4:2:0 and the index up front: Apple's players need the first, a streamed link the second.
      const encode = (pass, target) => run('ffmpeg', ['-v', 'error', '-y', ...input, '-filter_complex', filter, '-map', '[v]', '-an',
        '-c:v', 'libx264', '-threads', '1', '-profile:v', 'high', '-preset', 'slow', '-b:v', String(BITRATE), '-maxrate', String(BITRATE * 2), '-bufsize', String(BITRATE * 2),
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-pass', String(pass), '-passlogfile', join(work, id), '-map_metadata', '-1', ...target]);
      encode(1, ['-f', 'null', '-']);
      encode(2, ['-movflags', '+faststart', file]);
      run('ffmpeg', ['-v', 'error', '-y', '-i', join(folder, String(first).padStart(4, '0') + '.png'), '-i', mark, '-filter_complex', 'overlay=format=gbrp', '-update', '1', '-frames:v', '1', join(resolve(out), id + '.png')]);
      const spread = key => { const n = counts.map(c => c[key]); return `${Math.min(...n)}-${Math.max(...n)} (${n[first]} in the still)`; };
      const length = Number(run('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', file]).trim());
      console.log(`${id}: ${file} ${((await stat(file)).size / 1e6).toFixed(2)} MB, ${length} frames at ${FPS} fps, still at ${new Date(from + first * 1000 / FPS).toISOString()}; ` +
        `MARTA cars in frame ${spread('trainCars')}; road vehicles in frame, hidden ones included, ${spread('road')}; fade ${(turn - FADE).toFixed(2)}-${(turn + FADE).toFixed(2)} s`);
    }
    ws.close();
  } finally { await browser.close(); }
} finally {
  await server.close();
  if (args.includes('--keep-frames')) console.log('Frames: ' + work);
  else await rm(work, { recursive: true, force: true });
}
