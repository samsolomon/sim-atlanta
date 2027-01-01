import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const [build, output, ...selected] = process.argv.slice(2);
assert.ok(build && output, 'Usage: capture.mjs CAMERA_TEST_BUILD OUTPUT [PLACE_OR_VIEW...]');
const report = resolve(output);
const { preview } = await import(pathToFileURL(resolve(root, 'web/node_modules/vite/dist/node/index.js')));
const { open, sleep } = await import(pathToFileURL(resolve(root, 'web/scripts/tiles/cdp.mjs')));
const places = [
  ['downtown', 286, -335, 143],
  ['midtown', 640, -3150, 250],
  ['buckhead', 2165, -10530, 0],
];
const tiers = ['high', 'low'];
const angles = [70, 78, 85, 88];
const distance = 400;

const server = await preview({ configFile: false, build: { outDir: resolve(build) },
  logLevel: 'error', preview: { host: '127.0.0.1', port: 0, open: false } });
try {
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
      for (const tier of tiers) {
        const name = place + '-' + tier;
        if (selected.length && !selected.includes(place) && !selected.includes(name)) continue;
        const folder = resolve(report, 'stills', name);
        mkdirSync(folder, { recursive: true });
        const cam = [x, z, bearing, 70, distance].join(',');
        const query = new URLSearchParams({ view: 'city', clean: '1', q: tier, perf: 'silent', stripTrace: '1', east: '1',
          t: '2026-12-29T14:00:00-05:00', speed: '0', weather: 'clear', cam });
        const url = server.resolvedUrls.local[0] + '?' + query;
        const firstLog = logs.length;
        await send('Page.navigate', { url });
        await until(`window.stripTest && (${place !== 'buckhead'} ||
          (stripTest.bridge?.ready && stripTest.bridge.runtime.detail))
          && !stripTest.cityView.pendingTarget()
          && Math.hypot(stripTest.cityView.target().x - ${x}, stripTest.cityView.target().z - ${z}) < 1
          && stripTest.renderer.info.render.calls > 0 && document.getElementById('city-loading').hidden`);
        await sleep(2400);
        const poses = [];
        for (const angle of angles) {
          await evaluate(`(() => {
            const { camera, controls } = stripTest;
            const tilt = ${angle} * Math.PI / 180;
            const azimuth = -${bearing} * Math.PI / 180;
            const target = controls.target;
            const horizontal = ${distance} * Math.sin(tilt);
            controls.maxPolarAngle = 88 * Math.PI / 180;
            camera.position.set(
              target.x + horizontal * Math.sin(azimuth),
              target.y + ${distance} * Math.cos(tilt),
              target.z + horizontal * Math.cos(azimuth),
            );
            controls.update();
          })()`);
          await until(`new Promise(resolve => {
            const signature = () => JSON.stringify([
              stripTest.mosaic?.areas.size,
              stripTest.renderer.info.memory.geometries,
              performance.getEntriesByType('resource').length,
            ]);
            const before = signature();
            setTimeout(() => resolve(before === signature() && !stripTest.cityView.pendingTarget()), 2500);
          })`, 30000);
          const pose = await evaluate(`(() => {
            const {camera, controls} = stripTest;
            return { tilt: controls.getPolarAngle() * 180 / Math.PI,
              distance: camera.position.distanceTo(controls.target),
              eye: camera.position.toArray(), target: controls.target.toArray() };
          })()`);
          assert.ok(Math.abs(pose.tilt - angle) < 0.05, JSON.stringify(pose));
          assert.ok(Math.abs(pose.distance - distance) < 0.1, JSON.stringify(pose));
          assert.ok(Math.hypot(pose.target[0] - x, pose.target[2] - z) < 1, JSON.stringify(pose));
          const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
          writeFileSync(resolve(folder, `${angle}.jpg`), Buffer.from(shot.data, 'base64'));
          poses.push(pose);
        }
        writeFileSync(resolve(folder, 'poses.json'), JSON.stringify({ query: query.toString(), poses }, null, 2));
        console.log(name, logs.slice(firstLog).filter(line => /EXCEPTION|unavailable|failed/i.test(line)));
      }
    }
  } finally { await browser.close(); }
} finally { await server.close(); }
