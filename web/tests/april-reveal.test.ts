// Exercise the real composer and WebGL program cache at the April release-gate clock.
import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [
  process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/downtown/ground.i16') && existsSync('public/data/ga/timetable.json');
const april = '?view=city&clean=1&east=1&q=low&speed=0&t=2027-04-05T14:00:00-04:00&tiles=current&open=board&weather=clear';

type Probe = { heldSections: number; linked: string[]; stockResident: boolean };
// CDP evaluates this in Chrome, independently of the test module's transforms.
const observe = String.raw`hideHeld => {
  let context;
  let frameTime = -1;
  let before = new Set();
  const keys = () => context?.renderer.info.programs?.map(program => program.cacheKey) ?? [];
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = callback => request(t => {
    if (t !== frameTime) {
      frameTime = t;
      before = new Set(keys());
    }
    callback(t);
  });
  Object.defineProperty(window, '__perf', { configurable: true, set(perf) {
    Object.defineProperty(window, '__perf', { configurable: true, writable: true, value: perf });
    const { attach, phase } = perf;
    perf.attach = function (ctx) {
      context = ctx;
      const trams = ctx.scene.getObjectByName('Atlanta Streetcar cars');
      if (!trams) throw Error('Missing City Streetcar layer');
      if (hideHeld) trams.visible = false;
      return attach.call(this, ctx);
    };
    perf.phase = function (name) {
      if (name === 'city:revealed') {
        const trams = context?.scene.getObjectByName('Atlanta Streetcar cars');
        const resident = keys();
        window.__aprilReveal = {
          heldSections: trams?.visible
            ? trams.children.filter(car => car.visible && car.userData.trainId === 'marta:terminal:0-49620-20270405').length : 0,
          linked: resident.filter(key => !before.has(key)).sort(),
          stockResident: resident.some(key => key.includes('uniforms.stockNight')),
        };
      }
      return phase.call(this, name);
    };
  } });
}`;

it.skipIf(!chrome || !staged)('links the same colour reveal programs with or without the held April Streetcar', async () => {
  process.env.CHROME = chrome;
  const { launchChrome } = await import('../../scripts/chrome-cdp.mjs');
  const { connectAuditCdp } = await import('../../scripts/ground-audit-cdp.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'april-reveal-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
  try {
    await server.listen();
    async function run(hideHeld: boolean): Promise<Probe> {
      const browser = await launchChrome('april-reveal-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
      let page: Awaited<ReturnType<typeof connectAuditCdp>> | undefined;
      try {
        page = await connectAuditCdp(browser.wsUrl);
        await page.send('Page.enable');
        await page.send('Emulation.setDeviceMetricsOverride', { width: 384, height: 692, deviceScaleFactor: 1, mobile: true });
        await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${observe})(${hideHeld})` });
        await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + april });
        for (const deadline = Date.now() + 60000; Date.now() < deadline;) {
          await new Promise(resolve => setTimeout(resolve, 200));
          const { result } = await page.send('Runtime.evaluate', { expression: 'window.__aprilReveal', returnByValue: true });
          if (result.value) return result.value;
        }
        throw Error('City never reached its colour reveal');
      } finally {
        page?.close();
        await browser.close();
      }
    }

    const without = await run(true);
    const withHeld = await run(false);
    expect(without.heldSections).toBe(0);
    expect(withHeld.heldSections).toBe(3);
    expect(without.stockResident).toBe(false);
    expect(withHeld.stockResident).toBe(true);
    const fingerprints = (keys: string[]) => keys.map(key => createHash('sha256').update(key).digest('hex'));
    expect(fingerprints(withHeld.linked)).toEqual(fingerprints(without.linked));
  } finally {
    await server.close();
  }
}, 150000);
