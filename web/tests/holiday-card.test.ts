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
const staged = existsSync('public/data/scene/square-board/midtown-upper/context.json')
  && existsSync('public/data/ga/timetable.json');
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

it.skipIf(!chrome || !staged).each(['high', 'low'])('opens the Holiday lights sheet only after a City tap on %s', async tier => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'holiday-card-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: await localServer(process.env.CITY_HOLIDAY_PORT) });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let socket: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('city-holiday-card-', ['--headless=new']);
    const ws = socket = new WebSocket(browser.wsUrl);
    await new Promise(resolve => { ws.onopen = resolve; });
    let id = 0;
    const send = (method: string, params: object) => new Promise<unknown>((resolve, reject) => {
      const requestId = ++id;
      ws.onmessage = e => {
        const m = JSON.parse(String(e.data));
        if (m.id !== requestId) return;
        const error = m.error?.message ?? m.result?.exceptionDetails?.exception?.description;
        if (error) reject(new Error(error));
        else resolve(m.result?.result?.value);
      };
      ws.send(JSON.stringify({ id: requestId, method, params }));
    });
    const read = (expression: string) => send('Runtime.evaluate', { expression, returnByValue: true });
    const tap = async (x: number, y: number) => {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] +
      `?view=city&q=${tier}&clean&t=2026-12-24T22:00:00-05:00&speed=0&cam=844,-3733,65,12,1580` });

    // Tap the rendered tree, even if the tree's model or position changes.
    const treePixel = `(() => {
      const dev = window.__cityDev, city = window.__diorama;
      const tree = dev?.scene.getObjectByName('holiday Colony Square tree');
      if (!tree || !city || Math.abs(city.distance() - 1580) > 5) return null;
      tree.geometry.computeBoundingBox();
      const box = tree.geometry.boundingBox;
      const p = box.min.clone().lerp(box.max, 0.5).applyMatrix4(tree.matrixWorld).project(dev.camera);
      const rect = dev.renderer.domElement.getBoundingClientRect();
      return [rect.left + (1+p.x)*rect.width/2, rect.top + (1-p.y)*rect.height/2];
    })()`;
    let point: [number, number] | null = null;
    for (let i = 0; i < 600 && !point; i++) {
      point = await read(treePixel) as typeof point;
      if (!point) await sleep(150);
    }
    expect(point, 'rendered tree in the shared camera').toBeTruthy();
    const [x, y] = point!;
    await sleep(1100); // span two of the periodic card refreshes
    const note = () => read(`document.querySelector('#card').hidden ? null : document.querySelector('#card h2')?.textContent`);
    expect(await note(), 'load at the holiday camera').toBeNull();

    await tap(x, y);
    expect(await note()).toBe('Holiday lights');
    expect(await read(`document.querySelector('#card .sub').textContent`)).toBe('Colony Square Christmas tree');
    const escape = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...escape });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...escape });
    await sleep(600);
    expect(await note(), 'Escape stays dismissed').toBeNull();

    await tap(x, y);
    expect(await note(), 'a new tap reopens the note').toBe('Holiday lights');
    await read(`document.querySelector('#card .close').click()`);
    await sleep(600);
    expect(await note(), 'close stays dismissed').toBeNull();
  } finally {
    socket?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
