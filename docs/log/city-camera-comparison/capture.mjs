import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const report = resolve(process.argv[2]);
const selected = process.argv.slice(3);
const { createServer } = await import(pathToFileURL(resolve(root, 'web/node_modules/vite/dist/node/index.js')));
const { open, sleep } = await import(pathToFileURL(resolve(root, 'web/scripts/tiles/cdp.mjs')));
const places = [
  ['centennial', 286, -335, 143],
  ['five-points', 0, 0, 32],
  ['midtown', 640, -3150, 250],
  ['brookwood', -140, -5010, 115],
];
const variants = [['high-day', 'high', '14'], ['high-night', 'high', '22'], ['low-day', 'low', '14']];
const angles = [70, 78, 85, 88];
const distances = [150, 400];

process.chdir(resolve(root, 'web'));
const server = await createServer({ server: { host: '127.0.0.1', port: 0, open: false } });
try {
  await server.listen();
  const browser = await open();
  try {
    const { send, evaluate, logs } = browser;
    async function until(expr, timeout = 120000) {
      const end = Date.now() + timeout;
      let last;
      while (Date.now() < end) {
        try {
          if (await evaluate(expr)) return;
        } catch (error) {
          last = error;
        }
        await sleep(200);
      }
      throw Error(expr + '\n' + last + '\n' + logs.slice(-8).join('\n'));
    }
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 750, deviceScaleFactor: 1, mobile: false });
    for (const [place, x, z, bearing] of places) {
      for (const [variant, tier, hour] of variants) {
        const name = place + '-' + variant;
        if (selected.length && !selected.includes(place) && !selected.includes(name)) continue;
        const folder = resolve(report, 'stills', name);
        mkdirSync(folder, { recursive: true });
        const cam = [x, z, bearing, 70, 400].join(',');
        const query = new URLSearchParams({ view: 'city', clean: '1', q: tier,
          t: `2026-12-28T${hour}:00:00-05:00`, speed: '0', weather: 'clear', cam });
        const url = server.resolvedUrls.local[0] + '?' + query;
        const firstLog = logs.length;
        await send('Page.navigate', { url });
        await until(`window.__setView && window.__city && !__city.pendingTarget()
          && Math.hypot(__city.target().x - ${x}, __city.target().z - ${z}) < 1
          && __cityDev.renderer.info.render.calls > 0 && document.getElementById('city-loading').hidden`);
        await until(`new Promise(resolve => {
          const count = __cityDev.areas()?.size;
          setTimeout(() => resolve(count === __cityDev.areas()?.size && !__city.pendingTarget()), 4000);
        })`);
        const poses = [];
        for (const angle of angles) {
          for (const distance of distances) {
            await evaluate(`__cityDev.controls.maxPolarAngle = 88 * Math.PI / 180;
              __setView(${bearing}, ${angle}, ${distance}, ${x}, ${z}); true`);
            await sleep(800);
            const pose = await evaluate(`(() => {
              const {camera, controls, renderer} = __cityDev;
              const eye = camera.position;
              const area = [...(__cityDev.areas()?.values() ?? [])].find(({bounds}) =>
                eye.x >= bounds.minX && eye.x <= bounds.maxX &&
                eye.z >= bounds.minZ && eye.z <= bounds.maxZ);
              const ground = area?.terrainAt(eye.x, eye.z);
              return { tilt: controls.getPolarAngle() * 180 / Math.PI,
                distance: camera.position.distanceTo(controls.target),
                eye: eye.toArray(), target: controls.target.toArray(), ground,
                programs: renderer.info.programs.length, areas: [...(__cityDev.areas()?.keys() ?? [])].sort() };
            })()`);
            assert.ok(Math.abs(pose.tilt - angle) < 0.05, JSON.stringify(pose));
            assert.ok(Math.abs(pose.distance - distance) < 0.1, JSON.stringify(pose));
            assert.ok(Math.hypot(pose.target[0] - x, pose.target[2] - z) < 1, JSON.stringify(pose));
            const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 91 });
            writeFileSync(resolve(folder, `${angle}-${distance}.jpg`), Buffer.from(shot.data, 'base64'));
            poses.push(pose);
          }
        }
        writeFileSync(resolve(folder, 'poses.json'), JSON.stringify({ query: query.toString(), poses }, null, 2));
        console.log(name, poses[0].areas, logs.slice(firstLog).filter(line => /EXCEPTION|unavailable|failed/i.test(line)));
      }
    }
  } finally { await browser.close(); }
} finally { await server.close(); }
