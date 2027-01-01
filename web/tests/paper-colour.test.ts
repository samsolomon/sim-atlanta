import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import type { probe } from './paper-colour';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));

it.skipIf(!chrome)('reuses each warmed paper program key in the actual colour pass', async () => {
  process.env.CHROME = chrome;
  const { launchChrome } = await import(/* @vite-ignore */ new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href);
  const { connectAuditCdp } = await import(/* @vite-ignore */ new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'paper-colour-'));
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: dir, logLevel: 'error', server: await localServer(),
    plugins: [{ name: 'paper-probe', configureServer(dev) {
      dev.middlewares.use('/paper-probe', async (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        // Vite injects the client that installs buildFlags during the HTML transform.
        res.end(await dev.transformIndexHtml('/paper-probe', '<!doctype html><html><head><title>Paper probe</title></head></html>'));
      });
    } }],
  });
  let browser, page;
  try {
    await server.listen();
    browser = await launchChrome('paper-colour-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
    page = await connectAuditCdp(browser.wsUrl);
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + 'paper-probe?perf=1' });
    await vi.waitFor(async () => {
      const ready = await page.send('Runtime.evaluate', {
        expression: "document.title === 'Paper probe' && document.readyState === 'complete'",
      });
      expect(ready.result.value).toBe(true);
    }, { timeout: 5000 });
    const response = await page.send('Runtime.evaluate', {
      expression: "import('/tests/paper-colour.ts').then(m => m.probe())", awaitPromise: true, returnByValue: true,
    }, 45000);
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    const result = response.result.value as ReturnType<typeof probe>;
    expect(result.steps).toEqual([1, 1, 1]);
    expect(result.hits).toBe(3);
    expect(result.misses).toBe(0);
    expect(result.cancelled).toEqual({ hits: 1, misses: 2 });
  } finally {
    page?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 60000);
