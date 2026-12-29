import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import { buildFlags } from '../build-flags';
import { FAR, farPixels } from '../src/city/east-far';
import { farRailRuns } from '../src/city/east-far-rail';
import { bounds, eastRows } from '../src/square-board/sections';
import { localServer } from './local-server';

// If farMap declines a snapshot, the row keeps its first season forever.
// Check the actual staged prefix and the same ground runs the painter retains.
const rows = ['r16', ...eastRows];
const root = new URL('../public/data/scene/square-board/', import.meta.url);
const staged = existsSync(root);

it.each(['low', 'high'] as const)('%s tiles every join with one integer edge', tier => {
  const strip = { ...bounds[eastRows[0]], maxZ: bounds[eastRows.at(-1)!].maxZ };
  const px = FAR.pxPerM[tier];
  let end = 0;
  for (const row of eastRows) {
    const { y, height } = farPixels(bounds[row], strip, px);
    expect(y, row).toBe(end);
    end = y + height;
    expect(end, row).toBe(Math.round((bounds[row].maxZ - strip.minZ) * px));
  }
});

it.skipIf(!staged).each(rows)('%s fits the seasonal far-map input caps', row => {
  const city = JSON.parse(readFileSync(new URL(row + '/context.json', root), 'utf8'));
  const crowns = Math.min(city.trees.length, city.treeLowCount ?? city.trees.length);
  const points = farRailRuns(city).filter(run => run.kind === 'ground').reduce((n, run) => n + run.pts.length, 0);
  expect(crowns, 'Low crowns').toBeGreaterThan(0);
  expect(crowns, 'Low crowns').toBeLessThanOrEqual(2048);
  expect(points, 'ground rail points').toBeLessThanOrEqual(512);
});

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
  .find(path => path && existsSync(path));

it.skipIf(!staged || !chrome)('retains staged road snapshots and repaints both tiers like fresh Summer and Winter', async () => {
  vi.stubEnv('CHROME', chrome!);
  const { launchChrome } = await import(/* @vite-ignore */ new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href);
  const { connectAuditCdp } = await import(/* @vite-ignore */ new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'far-retention-'));
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: dir, logLevel: 'error',
    server: await localServer(),
    plugins: [{
      name: 'far-retention',
      configureServer(dev) {
        dev.middlewares.use('/far-retention', async (_req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(await dev.transformIndexHtml('/far-retention', '<!doctype html><html><head><title>Far retention</title></head></html>'));
        });
      },
      // Expose the real painter only on this private test server.
      transform(code, id) {
        if (id.endsWith('/city/east-far.ts')) return code + '\nexport { farMap };';
      },
    }],
  });
  let browser, page;
  try {
    await server.listen();
    browser = await launchChrome('far-retention-', ['--headless=new']);
    page = await connectAuditCdp(browser.wsUrl);
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + 'far-retention' });
    await vi.waitFor(async () => {
      const title = await page.send('Runtime.evaluate', { expression: 'document.title' });
      expect(title.result.value).toBe('Far retention');
    }, { timeout: 5000 });
    const result = await page.send('Runtime.evaluate', {
      expression: "import('/tests/far-retention.js').then(m => m.probe())", awaitPromise: true, returnByValue: true,
    }, 45000);
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    for (const row of rows) for (const tier of ['low', 'high']) {
      const key = row + ' ' + tier;
      expect(result.result.value[key], key + ' snapshot refused').toBeGreaterThan(0);
      expect(result.result.value[key], key + ' PNG bytes').toBeLessThanOrEqual(512 * 1024);
    }
  } finally {
    vi.unstubAllEnvs();
    page?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 60000);
