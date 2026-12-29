import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/square-board/brookwood-station/context.json') && existsSync('public/data/ga/timetable.json');
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

it.skipIf(!chrome || !staged)('takes down the downtown Christmas tree when a row mounts just after Jan 1 midnight', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'christmas-midnight-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: await localServer(process.env.CITY_CHRISTMAS_PORT) });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let socket: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('city-christmas-midnight-', ['--headless=new', '--window-size=1100,800']);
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
      '?view=city&q=low&dev&clean&speed=0&t=2027-01-01T00:00:05-05:00&cam=283,-152,0,58,150' });
    await until('!!window.__diorama');
    const beforeMount = await read(`(async () => {
      const { atmosphere } = await import('/src/core/atmosphere.ts');
      const { holiday } = await import('/src/city/holiday-lights.ts');
      const { scene, areas } = window.__cityDev;
      const tonight = window.__clock.now().getTime();
      window.__clock.baseSim = tonight - 10_000;
      const before = window.__clock.now();
      window.__diorama.setAtmosphere(atmosphere(before, null), before);

      const add = scene.add;
      scene.add = function (object) {
        if (object !== areas().get('brookwood-station')?.group) return add.apply(this, arguments);
        scene.add = add;
        // Cross midnight at the actual mount, then sample before another atmosphere
        // tick or animation frame has a chance to refresh the already mounted boards.
        window.__clock.baseSim = tonight;
        const result = add.apply(this, arguments);
        queueMicrotask(() => {
          window.christmasAtMount = {
            clock: window.__clock.now().toISOString(),
            lightsOn: holiday.on,
            treePresent: !!scene.getObjectByName('holiday plaza tree'),
          };
        });
        return result;
      };
      const state = { lightsOn: holiday.on, treePresent: !!scene.getObjectByName('holiday plaza tree') };
      window.__diorama.seek(-92, -5054);
      return state;
    })()`);
    expect(beforeMount).toEqual({ lightsOn: true, treePresent: true });
    await until('!!window.christmasAtMount');
    expect(await read('window.christmasAtMount')).toEqual({
      clock: '2027-01-01T05:00:05.000Z', lightsOn: false, treePresent: false,
    });
  } finally {
    socket?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
