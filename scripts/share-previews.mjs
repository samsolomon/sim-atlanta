// Bake City pictures and crawler-readable entry pages into the finished Vite build.
// SHARE_CLIP=<path of the approved clip>, or SHARE_CLIP=render, adds the main link's video (share-clip.mjs).
import { launchChrome } from './chrome-cdp.mjs';
import { feedClock } from './feed-clock.mjs';
import { loadClip, writeSharePages } from './share-clip.mjs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const web = fileURLToPath(new URL('../web/', import.meta.url));
const { createServer } = await import(createRequire(join(web, 'package.json')).resolve('vite'));
const dist = join(web, 'dist');
const cameras = JSON.parse(await readFile(join(web, 'src/ui/share-cameras.json')));
const places = JSON.parse(await readFile(join(dist, 'data/ga/neighborhoods.json')));
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pages = new Map();
for (const { properties: { name } } of places.features) {
  const id = slug(name);
  if (pages.has(id) && pages.get(id).name !== name) throw Error('Duplicate share slug ' + id);
  pages.set(id, { name, cam: cameras.neighborhoods[name] });
}
for (const v of cameras.views) pages.set('view-' + v.id, v);
// First, so a wrong or missing file stops the build before the pictures.
const clip = await loadClip(process.env.SHARE_CLIP, folder =>
  execFileSync(process.execPath, [fileURLToPath(new URL('share-video.mjs', import.meta.url)), '--out', folder, '--angle', 'curve'], { stdio: 'inherit' }));
// Fails here, before any picture, when the staged feed has no trains to show. The pictures stay up all
// season, so their date is one without Christmas decor.
const feed = await feedClock(async f => JSON.parse(await readFile(join(web, 'public/data/ga', f), 'utf8')));
const clock = feed.at('14:00', 'Share previews', { plain: true });
/** Minutes from the pictures' clock to a view's own `at` time that day, when it has one. */
const offsetMin = page => page.at ? (Date.parse(feed.at(page.at, page.name, { plain: true })) - Date.parse(clock)) / 60_000 : 0;
console.log('Share pictures at ' + clock);
const output = join(dist, 'previews');
await mkdir(output, { recursive: true });
const server = await createServer({root: web, server: {host: '127.0.0.1', port: 0}, logLevel: 'error'});
await server.listen();
try {
  const browser = await launchChrome('share-preview-', ['--headless=new', '--ignore-gpu-blocklist','--enable-unsafe-swiftshader']);
  try {
    const ws = new WebSocket(browser.wsUrl);
    await new Promise(resolve => ws.addEventListener('open', resolve, {once:true}));
    const pending = new Map();
    let seq = 0;
    ws.onmessage = ({data}) => {
      const m = JSON.parse(data);
      if (!pending.has(m.id)) return;
      const {resolve,reject} = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(Error(m.error.message)); else resolve(m.result);
    };
    const send = (method,params) => new Promise((resolve,reject) => {
      pending.set(++seq,{resolve,reject});
      ws.send(JSON.stringify({id:seq,method,params}));
    });
    const evaluate = async expression => {
      const r = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    await send('Emulation.setDeviceMetricsOverride',{width:1200,height:630,mobile:false,deviceScaleFactor:1});
    // stream=0: each picture is taken two frames after the camera moves, too soon for a streamed row to
    // load, so with streaming a southern camera would catch it half white.
    const city = server.resolvedUrls.local[0]+'?view=city&q=high&perf=1&slice=0&t='+clock+'&speed=0';
    await send('Page.navigate',{url:city+'&stream=0&open=board'});
    let deadline = Date.now()+300000;
    const until = async (expression, what) => {
      while (!await evaluate(expression)) {
        if (Date.now()>deadline) throw Error('City failed to ' + what + ' for previews');
        await wait(400);
      }
    };
    await until('!!window.__cityDev?.areas()?.size && window.__perf?.phases.some(p=>p.name==="ready")', 'open');
    // A row loads after the camera reaches it, dissolves in over 1 s and fills in its lazy content:
    // wait for the row under the camera, then for 5 s in which nothing drawn changes.
    const settle = async ({ name, cam }) => {
      const [x, z] = cam.split(',').map(Number);
      const state = `(() => {
        const d = window.__cityDev, t = d.controls.target;
        const row = [...d.areas()].some(([id, a]) => id.startsWith('east-') && ${x} >= a.bounds.minX && ${x} <= a.bounds.maxX && ${z} >= a.bounds.minZ && ${z} <= a.bounds.maxZ);
        if (!row || Math.hypot(t.x - ${x}, t.z - ${z}) > 1) return '';
        let drawn = 0; d.scene.traverseVisible(() => drawn++);
        return [[...d.areas().keys()].join(), drawn, d.renderer.info.memory.geometries, d.renderer.info.programs.length].join();
      })()`;
      let last = '', since = 0;
      for (;;) {
        const now = await evaluate(state);
        if (now !== last) { last = now; since = Date.now(); }
        else if (now && Date.now()-since > 5000) return;
        if (Date.now()>deadline) throw Error('City failed to settle for the ' + name + ' preview');
        await wait(400);
      }
    };
    // open=board frames the board without R16, the northern row, which then mounts only if an earlier
    // picture happened to look north and the build finished in time: Piedmont Heights lost its trees
    // and a house that way. Ask for it, as the Show full board button does, and wait for every area.
    await evaluate(`[...document.querySelectorAll('#city-info button')].find(b=>/full board/i.test(b.textContent)).click()`);
    await until('window.__cityDev.areas().size === window.__cityDev.areaCount() && window.__perf.phases.some(p=>p.name==="city:prewarmed")', 'load every area');
    // Ground paint and shadows follow the last mount.
    await wait(3000);
    function addPreviewCard() {
      const style = document.createElement('style');
      style.textContent = `
        body > *:not(#view3d):not(.preview), #view3d > *:not(#view3d-canvas),
        #view3d-canvas > *:not(canvas) { display: none !important }
        .preview { position: fixed; z-index: 99999; font: 700 52px/1.06 system-ui; color: #171717 }
        .card { bottom: 44px; left: 44px; background: #faf8f0c9; backdrop-filter: blur(18px);
          border: 1px solid #ffffffb0; border-radius: 32px; padding: 24px 30px; max-width: 770px }
        .brand { display: flex; align-items: center; gap: 16px }
        .brand img { width: 46px }
        .eyebrow { font-size: 20px; letter-spacing: .12em; margin-bottom: 12px }
        .eyebrow img { width: 21px }
        .domain { right: 44px; bottom: 44px; font-size: 24px; font-weight: 600; color: white; text-shadow: 0 1px 6px #000 }
      `;
      document.head.append(style);
      document.body.insertAdjacentHTML('beforeend', `
        <div class="preview card">
          <div class="brand"><img src="/favicon-light.svg"><span></span></div>
          <div class="name"></div>
        </div>
        <div class="preview domain">atlanta.solomon.io</div>`);
      return document.querySelector('.brand img').decode();
    }
    function framePreview({ name, cam }) {
      const [x, z, bearing, tilt, distance] = cam.split(',').map(Number);
      window.__setView(bearing, tilt, distance, x, z);
      document.querySelector('.brand').classList.toggle('eyebrow', !!name);
      document.querySelector('.brand span').textContent = name ? 'SIM ATLANTA' : 'Sim Atlanta';
      document.querySelector('.name').textContent = name;
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    await evaluate(`(${addPreviewCard.toString()})()`);
    const capture = async id => {
      const {data} = await send('Page.captureScreenshot',{format:'jpeg',quality:90});
      await writeFile(join(output,id+'.jpg'),Buffer.from(data,'base64'));
    };
    // The east strip (x > 1800) streams its rows, so its places come after, in
    // their own load: the pictures of today's board don't change for them.
    const isEast = cam => Number(cam?.split(',')[0]) > 1800;
    const cover = ['default', { name: '', cam: '160,-380,32,55,1700' }];
    // Views with their own time come last: a picture's shadows can depend on the one taken before it.
    const timed = [...pages].filter(([, p]) => p.at);
    for (const [id, page] of [cover, ...[...pages].filter(([, p]) => !p.at), ...timed]) {
      if (!page.cam || isEast(page.cam)) continue;
      await evaluate(`(${framePreview.toString()})(${JSON.stringify(page)})`);
      if (id === 'view-connector-dusk') {
        await evaluate('__scene({offsetMin:200})');
        await wait(400);
      }
      if (page.at) {
        await evaluate(`__scene({offsetMin:${offsetMin(page)}})`);
        await wait(400);
        // A picture that promises a train must have one: count MARTA cars in front of the camera.
        const cars = await evaluate(`(() => {
          const { trains, camera } = window.__cityDev, V = camera.position.constructor;
          return trains.group.children.filter(c => {
            if (!c.visible || !c.userData.trainId) return false;
            const p = c.getWorldPosition(new V()).project(camera);
            return Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;
          }).length;
        })()`);
        if (cars < 3) throw Error(page.name + ': ' + cars + ' train cars in the picture at ' + page.at + '. Choose another time for this feed.');
      }
      await capture(id);
    }
    const east = [...pages].filter(([, p]) => isEast(p.cam));
    if (east.length) {
      deadline = Date.now()+300000;
      await send('Page.navigate',{url:city+'&cam='+east[0][1].cam});
      // The old page answers until the new one commits.
      await until(`new URLSearchParams(location.search).get('cam') === '${east[0][1].cam}' && !!window.__cityDev?.areas()?.size && window.__perf?.phases.some(p=>p.name==="city:prewarmed")`, 'open the east strip');
      await evaluate(`(${addPreviewCard.toString()})()`);
      for (const [id, place] of east) {
        await evaluate(`(${framePreview.toString()})(${JSON.stringify(place)})`);
        await settle(place);
        await capture(id);
      }
    }
    ws.close();
  } finally { await browser.close(); }
} finally { await server.close(); }
await writeSharePages(dist, pages, clip);
console.log('Built '+pages.size+' static share entries.');
console.log(!clip ? 'No share clip (SHARE_CLIP is unset): the main page has no video tags.'
  : `Share clip previews/${clip.name}, sha256 ${clip.sha256}` + (clip.approved ? ', the approved file.' : '. NOT APPROVED YET: show it before and after, then update APPROVED_SHA256.'));
