// From the repo root after pnpm data:bake, under an untimed Studio ticket:
// node web/scripts/low-grid.mjs OUTPUT.json
// The diagnostic build is disposable. No hooks enter the production build.
import { build, preview } from 'vite';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, sleep } from './tiles/cdp.mjs';

const output = process.argv[2];
if (!output) throw Error('Supply a new output JSON filename');
const root = fileURLToPath(new URL('../', import.meta.url));
const file = resolve(output);
// The web Vite config resolves its HTML inputs relative to the working directory.
process.chdir(root);
const outDir = mkdtempSync(join(tmpdir(), 'city-grid-'));
let server, browser;
async function close() {
  try { await browser?.close(); }
  finally {
    await server?.close();
    rmSync(outDir, { recursive: true, force: true });
  }
}
process.once('SIGTERM', async () => { await close(); process.exit(124); });

// Executed in the page. Count main and ink submissions from the same cached
// frame. A stationary camera can still see a different set of moving actors.
function install() {
  const { renderer, cityView, mosaic, controls } = window.gridView;
  const direct = renderer.renderBufferDirect, reset = renderer.info.reset.bind(renderer.info);
  let groups, sequence = 0;
  renderer.info.reset = () => {
    groups = {};
    sequence++;
    reset();
  };
  renderer.renderBufferDirect = function(camera, scene, geometry, material, object, group) {
    const previous = renderer.info.render.triangles;
    direct.call(this, camera, scene, geometry, material, object, group);
    const drawn = renderer.info.render.triangles - previous;
    if (!drawn) return;
    // Streamed sections can join the mosaic after a mesh's first draw.
    // Resolve membership at submission time, including the ink pass.
    let owner;
    for (let p = object; p && !owner; p = p.parent) {
      for (const [id, area] of mosaic.areas) if (p === area.group) owner = id;
    }
    owner ??= object.userData.perf || object.name || 'other';
    groups[owner] = (groups[owner] ?? 0) + drawn;
  };
  const next = () => new Promise(requestAnimationFrame);
  const delay = ms => new Promise(done => setTimeout(done, ms));
  window.gridAt = async (x, z) => {
    cityView.lookAt(x, z, { bearing: 0, tilt: 45, distanceM: 540 });
    const arrived = () => Math.hypot(cityView.target().x - x, cityView.target().z - z) < 1;
    for (let i = 0; i < 75 && (cityView.pendingTarget() || !arrived()); i++) await delay(100);
    await delay(800);
    const result = [];
    for (const distanceM of [150, 540]) for (const tilt of [45, 70]) for (let bearing = 0; bearing < 360; bearing += 45) {
      cityView.lookAt(x, z, { bearing, tilt, distanceM });
      await next();
      const refresh = renderer.shadowMap.render;
      const samples = [];
      try {
        renderer.shadowMap.render = () => {};
        for (let i = 0; i < 16 && samples.length < 3; i++) {
          const before = sequence;
          await next();
          if (sequence === before) continue;
          const triangles = renderer.info.render.triangles;
          if (!triangles || triangles !== Object.values(groups).reduce((a, b) => a + b, 0))
            throw Error('Incomplete draw accounting');
          samples.push({ triangles, groups });
        }
      } finally { renderer.shadowMap.render = refresh; }
      const cam = [x, z, bearing, tilt, distanceM];
      const actual = Math.round(controls.getPolarAngle() * 180 / Math.PI);
      const heading = (360 - Math.round(controls.getAzimuthalAngle() * 180 / Math.PI)) % 360;
      if (samples.length !== 3 || !arrived() || actual !== tilt || heading !== bearing ||
          Math.round(controls.getDistance()) !== distanceM) throw Error('Unsettled grid camera ' + cam);
      result.push({ cam, ...samples.sort((a, b) => a.triangles - b.triangles)[1] });
    }
    return result;
  };
}

try {
  await build({ root, logLevel: 'error', build: { outDir }, plugins: [{
    name: 'grid-camera', enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/src/city/city.ts')) return;
      const end = '  return cityView;';
      if (code.split(end).length !== 2) throw Error('City camera hook moved');
      return code.replace(end, '  window.gridView = { renderer, cityView, mosaic, controls };\n' + end);
    },
  }] });
  server = await preview({ root, configFile: false, build: { outDir }, logLevel: 'error',
    preview: { host: '127.0.0.1', port: 0, open: false } });
  browser = await open();
  const { send, evaluate } = browser;
  await send('Emulation.setDeviceMetricsOverride', { width: 384, height: 692, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: server.resolvedUrls.local[0] +
    '?view=city&clean&perf=silent&weather=clear&speed=0.001&q=low&t=2027-01-08T19:00:00Z&cam=1000,-6400,195,70,540' });
  const ready = '!!window.gridView?.mosaic.areas.has("r16") && !gridView.cityView.pendingTarget()';
  for (let i = 0; i < 180 && !await evaluate(ready); i++) await sleep(200);
  if (!await evaluate(ready)) throw Error('R16 did not load');
  await sleep(4300);
  await evaluate('(' + install + ')();true');
  const rows = [];
  const zs = [-6400,-5700,-5000,-4300,-3600,-2900,-2200,-1500,-800,-100,600,1050,1450];
  for (const xs of [[-950,-275,400,1075,1750], [2450,3150,3450]]) for (const [i, z] of zs.entries()) {
    for (const x of i % 2 ? [...xs].reverse() : xs) rows.push(...await evaluate('gridAt(' + [x,z] + ')'));
  }
  rows.sort((a, b) => b.triangles - a.triangles);
  writeFileSync(file, JSON.stringify(rows) + '\n', { flag: 'wx' });
  const over = rows.filter(row => row.triangles > 2060000);
  console.log(over.length, 'over 2.06M of', rows.length);
  for (const { cam, triangles, groups } of over)
    console.log(cam.join(','), triangles, Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 5));
} finally { await close(); }
