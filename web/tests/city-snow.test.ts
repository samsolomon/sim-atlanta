// City and Models share the same surface shaders in one page. Exercise both ways
// of leaving City and check the actual uniform that the lab's materials read.
import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/square-board/r16/context.json') && existsSync('public/data/ga/timetable.json');
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

it.skipIf(!chrome || !staged)('clears City snow on pause and disposal and restores it on resume', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'city-snow-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: await localServer(process.env.CITY_SNOW_PORT) });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let socket: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('city-snow-', ['--headless=new', '--window-size=1100,800']);
    const ws = socket = new WebSocket(browser.wsUrl);
    await new Promise(resolve => { ws.onopen = resolve; });
    let id = 0;
    const send = (method: string, params: object) => new Promise<unknown>((resolve, reject) => {
      ws.onmessage = e => {
        const m = JSON.parse(String(e.data));
        if (m.id !== id) return;
        const error = m.error?.message ?? m.result?.exceptionDetails?.exception?.description;
        if (error) reject(new Error(error));
        else resolve(m.result?.result?.value);
      };
      ws.send(JSON.stringify({ id: ++id, method, params }));
    });
    const read = (expression: string) => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const until = async (expression: string) => {
      for (let i = 0; i < 600; i++) {
        if (await read(expression)) return;
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      throw Error('Timed out waiting for ' + expression);
    };
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] +
      '?view=city&q=low&t=2026-12-14T14:00:00-05:00&speed=0&weather=snow&clean' });
    await until('!!window.__diorama');
    const snow = "import('/src/materials/dusting.ts').then(m => m.dusting.value)";
    await until(snow + '.then(v => v > .5)');
    await read("window.__shell.setView('models')");
    await until("!!document.querySelector('#lab-root:not([hidden])')");
    expect.soft(await read(snow)).toBe(0);
    await read("window.__shell.setView('city')");
    await until(snow + '.then(v => v > .5)');
    await read("window.__shell.setView('map')");
    await until('!window.__diorama');
    expect(await read(snow)).toBe(0);
  } finally {
    socket?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
