// Exercise City's own bus sampler. A stub sampler in CityBuses tests cannot
// catch wiring it back to the top of Andrew Young above Elliott Street.
import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it } from 'vitest';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/downtown/ground.i16') && existsSync('public/data/ga/timetable.json');
type Browser = { wsUrl: string; close(): Promise<void> };
type Page = { send(method: string, params: object): Promise<{ result: { value?: number[] } }>; close(): void };

it.skipIf(!chrome || !staged)('keeps a northwest bus beneath the Gulch ramp on Elliott Street', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const cdp = new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: (name: string, flags: string[]) => Promise<Browser> };
  const { connectAuditCdp } = await import(/* @vite-ignore */ cdp) as { connectAuditCdp: (url: string) => Promise<Page> };
  const dir = mkdtempSync(join(tmpdir(), 'gulch-bus-'));
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: dir, logLevel: 'error', server: await localServer(),
    plugins: [{ name: 'elliott-street-test', configureServer(dev) {
      dev.middlewares.use('/api/marta/bus', (_req, res) => {
        const fetched = Date.now(), metres = 6371008.8 * Math.PI / 180;
        res.end(JSON.stringify({ source: 'test', fetched, buses: [{ id: 'elliott', at: fetched - 1000, bearing: 310,
          lat: 33.7539 + 197 / metres, lon: -84.3916 - 626.6 / (metres * Math.cos(33.7539 * Math.PI / 180)) }] }));
      });
    } }],
  });
  let browser: Browser | undefined, page: Page | undefined;
  try {
    await server.listen();
    browser = await launchChrome('gulch-bus-', ['--headless=new', '--window-size=1000,700']);
    page = await connectAuditCdp(browser.wsUrl);
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + '?view=city&q=low&slab=on&cam=-626,-197,0,45,200' });
    for (const end = Date.now() + 60000; Date.now() < end;) {
      await new Promise(resolve => setTimeout(resolve, 300));
      const { result } = await page.send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
        const s = window.__cityDev?.scene, m = s?.getObjectByName('Live buses');
        if (s?.getObjectByName('Gulch deck top') && m?.count === 1) return Array.from(m.instanceMatrix.array.slice(12, 15));
      })()` });
      if (!result.value) continue;
      const [x, y, z] = result.value;
      expect(x).toBeCloseTo(-625.92, 1);
      expect(z).toBeCloseTo(-197.80, 1);
      expect(y).toBeLessThan(-14); // roadway around -15 m, ramp at -9.28 m
      return;
    }
    throw Error('No bus under the staged Gulch deck');
  } finally {
    page?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 90000);
