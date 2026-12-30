// City's camera wiring, in a real browser with trusted input: every way of moving the view tells
// sliced builds to step back, a still camera is left idle, and leaving City mid-drag lets go.
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodePlaceholder, southPlaceholderFile } from '../src/city/placeholder-data';
import { placeholderGroundAt } from '../src/city/placeholder';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it } from 'vitest';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

// SKIP_BROWSER_TESTS=1: a machine whose Chrome has no GPU (CI) is too slow to draw City.
const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/scene/square-board/r16/context.json') && existsSync('public/data/ga/timetable.json');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

it.skipIf(!chrome || !staged)('tells sliced builds about every camera input, and lets go when City leaves mid-drag', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'camera-input-'));
  let failNorth = true;
  let attachWhite: (() => void) | undefined;
  const held: (() => void)[] = [];
  const release = () => held.splice(0).forEach(go => go());
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer(),
    plugins: [buildFlags.__CITY_FREE_CAMERA__ && {
      name: 'delay-camera-sections',
      configureServer(dev) {
        dev.middlewares.use((req, res, next) => {
          if (req.url?.endsWith(southPlaceholderFile)) {
            attachWhite = next;
            return;
          }
          if (req.url?.includes('/r16/ground.i16') && failNorth) {
            res.writeHead(404).end();
            return;
          }
          if (req.url?.includes('/summerhill-north/ground.i16')) held.push(next);
          else next();
        });
      },
    }],
  });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let ws: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('camera-input-', ['--headless=new', '--disable-background-timer-throttling', '--window-size=1100,800']);
    const socket = ws = new WebSocket(browser.wsUrl);
    await new Promise(resolve => { socket.onopen = resolve; });
    let id = 0;
    const waiting = new Map<number, (m: { result?: { result?: { value?: unknown } } }) => void>();
    socket.onmessage = e => { const m = JSON.parse(String(e.data)); waiting.get(m.id)?.(m); };
    const send = (method: string, params: object = {}) => new Promise<{ result?: { result?: { value?: unknown } } }>(resolve => {
      waiting.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    const read = async <T>(expression: string) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value as T;
    const until = async (what: string, expression: string, ms: number) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await read<boolean>(expression)) return;
      throw Error('Timed out waiting for ' + what);
    };
    const age = 'performance.now() - window.__sliceInput.inputAt';
    await send('Page.enable');
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] + '?view=city&q=low&t=2026-11-20T14:00:00-05:00&speed=0&open=bofa' });
    await until('City', '!!(window.__diorama && window.__sliceInput && window.__cityDev?.areas().size >= 5)', 90_000);

    if (buildFlags.__CITY_FREE_CAMERA__) {
      const pose = 'window.__cityDev.controls.target';
      const view = (x: number, z: number) => read(`(__diorama.lookAt(${x},${z},{bearing:0,tilt:55,distanceM:500}),true)`);
      await view(400, -6100);
      expect(await read(`[${pose}.z, __diorama.onBoard(400,-6100), __diorama.pendingTarget()]`)).toEqual([expect.closeTo(-6100), false, null]);
      const retry = 'document.querySelector(".a2-notice-retry")';
      await until('failed R16', `${retry} && !${retry}.hidden`, 60_000);
      expect(await read(`${pose}.z`)).toBeCloseTo(-6100);
      failNorth = false;
      await read(`(${retry}.click(),true)`);
      await view(400, -6000);
      await until('retried R16', '__cityDev.areas().has("r16")', 60_000);
      expect(await read(`${pose}.z`)).toBeCloseTo(-6000);

      // A stopped pan remains on Summerhill white, including while the height field is held.
      await view(400, 1050);
      const lastHeight = await read<number>(`${pose}.y`);
      await read('(__diorama.pan(0, 600), true)');
      for (let i = 0; i < 150 && !held.length; i++) await sleep(100);
      expect(held.length).toBeGreaterThan(0);
      expect(await read(`${pose}.z`)).toBeGreaterThan(1100);
      await view(480, 1400);
      expect(await read('__diorama.onBoard(480,1400)')).toBe(false);
      expect(await read(`${pose}.y`)).toBeCloseTo(lastHeight);
      if (existsSync('public/data/' + southPlaceholderFile)) {
        const raw = gunzipSync(readFileSync('public/data/' + southPlaceholderFile));
        const area = decodePlaceholder(Uint8Array.from(raw).buffer).find(d => d.area.id === 'summerhill-north')!;
        const whiteY = placeholderGroundAt(area, 480, 1400);
        expect(whiteY).not.toBeNull();
        attachWhite!();
        attachWhite = undefined;
        await until('height after white attaches', `Math.abs(${pose}.y - (${whiteY})) < 0.01`, 10_000);
      }
      release();
      await until('south mount', '__cityDev.areas().has("summerhill-north")', 60_000);
      expect(await read(`[${pose}.x,${pose}.z]`)).toEqual([expect.closeTo(480), expect.closeTo(1400)]);
      expect(await read(`${pose}.y`)).toBeCloseTo(await read<number>('__cityDev.areas().get("summerhill-north").groundAt(480,1400)'), 2);
      await view(6000, 3000);
      expect(await read(`[${pose}.x,${pose}.z]`)).toEqual([expect.closeTo(3500), expect.closeTo(1500)]);
      await view(0, 0);
    }

    const x = 550, y = 380;
    const mouse = (type: string, extra: object = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', ...extra });
    const key = (type: string) => send('Input.dispatchKeyEvent', { type, key: 'q', code: 'KeyQ', windowsVirtualKeyCode: 81, ...(type === 'keyDown' ? { text: 'q' } : {}) });
    const inputs: Record<string, () => Promise<unknown>> = {
      drag: async () => { await mouse('mousePressed', { clickCount: 1 }); await mouse('mouseMoved', { x: x + 90, buttons: 1 }); await mouse('mouseReleased', { x: x + 90, clickCount: 1 }); },
      'trackpad orbit': () => mouse('mouseWheel', { deltaX: 60, deltaY: 0 }),
      pinch: () => mouse('mouseWheel', { deltaX: 0, deltaY: -40, modifiers: 2 }),
      'the Q key': async () => { await key('keyDown'); await sleep(250); await key('keyUp'); },
      'the tilt slider': () => read(`(() => { const t = document.querySelector('input.a2-tilt'); t.value = String(Number(t.value) > 35 ? 20 : 55); t.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`),
    };
    const missed: string[] = [];
    for (const [name, act] of Object.entries(inputs)) {
      // A still camera is idle, even while areas load.
      await until(`an idle camera before ${name}`, `${age} > 1300`, 30_000);
      await act();
      await sleep(300);
      if (!await read<boolean>(`${age} < 700`)) missed.push(name);
    }
    expect(missed).toEqual([]);

    await mouse('mousePressed', { clickCount: 1 });
    await mouse('mouseMoved', { x: x + 40, buttons: 1 });
    await until('the held drag', 'window.__sliceInput.dragging === true', 5000);
    await read(`(window.__shell.setView('map'), true)`);
    await until('City to go', '!window.__diorama', 20_000);
    expect(await read<boolean>('window.__sliceInput.dragging')).toBe(false);
  } finally {
    attachWhite?.();
    release();
    ws?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}, 180_000);
