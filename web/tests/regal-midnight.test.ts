import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';
import { localServer } from './local-server';

// SKIP_BROWSER_TESTS=1: a machine whose Chrome has no GPU (CI) is too slow to draw City.
const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/square-board/brookwood-south/context.json') && existsSync('public/data/ga/timetable.json');
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

// Night light is steady at midnight and nothing here refreshes the atmosphere, so only City's own
// frame loop can put the Regal sign out.
it.skipIf(!chrome || !staged)('puts the Regal sign out when City\'s clock runs from 23:59 past midnight', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'regal-midnight-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let socket: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('city-regal-midnight-', ['--headless=new', '--window-size=1100,800']);
    const ws = socket = new WebSocket(browser.wsUrl);
    // A socket that fails or closes must reject whatever is waiting, or `finally` never runs.
    const gone = new Promise<never>((_, reject) => {
      ws.onclose = ws.onerror = () => reject(new Error('Chrome debug socket closed'));
    });
    gone.catch(() => {});
    // Chrome can also keep the socket open and stop answering, so every wait on it has its own limit.
    const answer = async <T>(what: string, pending: Promise<T>) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Chrome did not answer ${what}`)), 30_000);
      });
      try {
        return await Promise.race([pending, gone, late]);
      } finally {
        clearTimeout(timer);
      }
    };
    await answer('the socket opening', new Promise(resolve => { ws.onopen = resolve; }));
    let id = 0;
    const send = (method: string, params: object) => answer(method, new Promise<unknown>((resolve, reject) => {
      ws.onmessage = e => {
        const m = JSON.parse(String(e.data));
        if (m.id !== id) return;
        const error = m.error?.message ?? m.result?.exceptionDetails?.exception?.description;
        if (error) reject(new Error(error));
        else resolve(m.result?.result?.value);
      };
      ws.send(JSON.stringify({ id: ++id, method, params }));
    }));
    const read = (expression: string) => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const until = async (expression: string) => {
      for (let i = 0; i < 600; i++) {
        if (await read(expression)) return;
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      throw Error('Timed out waiting for ' + expression);
    };
    const faces = 'window.__cityDev?.scene.getObjectByName("Regal sign faces")';
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] +
      '?view=city&q=low&dev&clean&speed=0&t=2026-12-14T23:59:00-05:00&cam=-440,-4408,-15,68,150' });
    await until(`!!${faces}?.visible`);
    // Move the clock only: no setAtmosphere, so no other path tells the sign the time.
    await read('window.__clock.baseSim += 90_000');
    await until(`window.__clock.now().toISOString() === '2026-12-15T05:00:30.000Z' && !${faces}.visible`);
    expect(await read(`${faces}.visible`)).toBe(false);
  } finally {
    socket?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
