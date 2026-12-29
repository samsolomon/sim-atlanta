import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import type { probe } from './road-upload';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));

it.skipIf(!chrome)('draws the far road after its arrays are gone, and again after a real context loss', async () => {
  process.env.CHROME = chrome;
  const { launchChrome } = await import(/* @vite-ignore */ new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href);
  const { connectAuditCdp } = await import(/* @vite-ignore */ new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'road-upload-'));
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: dir, logLevel: 'error', server: await localServer(),
    plugins: [{ name: 'road-probe', configureServer(dev) {
      dev.middlewares.use('/road-probe', async (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        // Vite injects the client that installs buildFlags during the HTML transform.
        res.end(await dev.transformIndexHtml('/road-probe', '<!doctype html><html><head><title>Road probe</title></head></html>'));
      });
    } }],
  });
  let browser, page;
  try {
    await server.listen();
    browser = await launchChrome('road-upload-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
    page = await connectAuditCdp(browser.wsUrl);
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + 'road-probe?perf=1' });
    await vi.waitFor(async () => {
      const ready = await page.send('Runtime.evaluate', {
        expression: "document.title === 'Road probe' && document.readyState === 'complete'",
      });
      expect(ready.result.value).toBe(true);
    }, { timeout: 5000 });
    const response = await page.send('Runtime.evaluate', {
      expression: "import('/tests/road-upload.ts').then(m => m.probe())", awaitPromise: true, returnByValue: true,
    }, 45000);
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    const { first, sharp, again, empty, back, sharpBack } = response.result.value as Awaited<ReturnType<typeof probe>>;
    expect([first, sharp, again, empty, back, sharpBack].map(r => r.error)).toEqual([0, 0, 0, 0, 0, 0]);
    expect([first, sharp, again, back, sharpBack].map(r => r.kept)).toEqual([0, 0, 0, 0, 0]);
    expect(first.lit).toBeGreaterThan(3000);
    // A new index reaches vertices the page no longer has: both halves of each square, then one again.
    expect(sharp.lit).toBeGreaterThan(1.9 * first.lit);
    expect(again.lit).toBe(first.lit);
    expect(empty.lit).toBe(0);
    expect(back.lit).toBe(first.lit);
    expect(sharpBack.lit).toBe(sharp.lit);
  } finally {
    page?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 60000);
