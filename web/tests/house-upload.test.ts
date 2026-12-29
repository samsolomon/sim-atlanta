import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, vi } from 'vitest';
import type { probe } from './house-upload';
import { buildFlags } from '../build-flags';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));

it.skipIf(!chrome)('picks through a clipped uploaded house and rebuilds its buffers after real context loss', async () => {
  process.env.CHROME = chrome;
  const { launchChrome } = await import(/* @vite-ignore */ new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href);
  const { connectAuditCdp } = await import(/* @vite-ignore */ new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'house-upload-'));
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: dir, logLevel: 'error', server: { host: '127.0.0.1', port: 5488, strictPort: true, hmr: false },
    plugins: [{ name: 'house-probe', configureServer(dev) {
      dev.middlewares.use('/house-probe', async (_req, res) => {
        res.setHeader('Content-Type', 'text/html');
        // Vite injects the client that installs buildFlags during the HTML transform.
        res.end(await dev.transformIndexHtml('/house-probe', '<!doctype html><html><head><title>House probe</title></head></html>'));
      });
    } }],
  });
  let browser, page;
  try {
    await server.listen();
    expect(server.httpServer!.address()).toMatchObject({ port: 5488 });
    browser = await launchChrome('house-upload-', ['--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader']);
    page = await connectAuditCdp(browser.wsUrl);
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] + 'house-probe?perf=1' });
    await vi.waitFor(async () => {
      const ready = await page.send('Runtime.evaluate', {
        expression: "document.title === 'House probe' && document.readyState === 'complete'",
      });
      expect(ready.result.value).toBe(true);
    }, { timeout: 5000 });
    const response = await page.send('Runtime.evaluate', {
      expression: "import('/tests/house-upload.ts').then(m => m.probe())", awaitPromise: true, returnByValue: true,
    }, 45000);
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
    const { first, invalidated, second } = response.result.value as Awaited<ReturnType<typeof probe>>;
    expect(invalidated).toBe(true);
    expect(first.before.every(n => n > 0)).toBe(true);
    expect(first.after).toEqual([0,0,0]);
    expect(first.blocked).toBeNull();
    expect(first.exposed).toEqual({ kind: 'bus', id: 'behind' });
    expect(first.error).toBe(0);
    expect(first.pixel.slice(0,3).some(x => x > 0)).toBe(true);
    expect(first.bytesAfter).toBe(first.bytes);
    expect(first.hashAfter).toBe(first.hash);
    expect(second).toEqual(first);
  } finally {
    page?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
}, 60000);
