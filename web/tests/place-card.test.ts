// The place card in a real browser: the whole closed card opens Time & weather; "Now" keeps its own
// job; keyboard works; the open panel's controls are not covered by the card's overlay.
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
const staged = existsSync('public/data/ga/timetable.json');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

async function withPage(query: string, run: (p: {
  send(method: string, params?: object): Promise<unknown>;
  read<T>(expression: string): Promise<T>;
  until(what: string, test: () => Promise<boolean>, ms?: number): Promise<void>;
  click(x: number, y: number): Promise<void>;
  key(key: string, code: string): Promise<void>;
}) => Promise<void>) {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'place-card-'));
  const server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let ws: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('place-card-', ['--headless=new', '--window-size=1100,800']);
    const socket = ws = new WebSocket(browser.wsUrl);
    await new Promise(resolve => { socket.onopen = resolve; });
    let id = 0;
    const replies = new Map<number, (m: { result?: { result?: { value?: unknown } } }) => void>();
    socket.onmessage = e => { const m = JSON.parse(String(e.data)); replies.get(m.id)?.(m); };
    const send = (method: string, params: object = {}) => new Promise<{ result?: { result?: { value?: unknown } } }>(resolve => {
      replies.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    const read = async <T>(expression: string) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value as T;
    const until = async (what: string, test: () => Promise<boolean>, ms = 30_000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await test()) return;
      throw Error('Timed out waiting for ' + what);
    };
    const click = async (x: number, y: number) => {
      const at = { x, y, button: 'left', clickCount: 1 };
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
      await sleep(150);
    };
    const key = async (k: string, code: string) => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text: k === 'Enter' ? '\r' : k });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code });
      await sleep(150);
    };
    await send('Page.enable');
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] + '?' + query });
    await until('the place card', () => read<boolean>(`!!document.querySelector('.a2-subject')`));
    await sleep(500);
    await run({ send, read, until, click, key });
  } finally {
    ws?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

const isOpen = `document.querySelector('.a2-subject').classList.contains('a2-open')`;
/** Centre of an element's box, as page coordinates. */
const at = (sel: string, dx = 0.5, dy = 0.5) => `(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width * ${dx}, r.top + r.height * ${dy}]; })()`;
// A pinned past clock: the card shows "Now", and no temperature.
const SHIFTED = 'view=map&clean&speed=0&t=2026-11-20T14:00:00-05:00';

it.skipIf(!chrome || !staged)('opens from anywhere on the closed card, and Now does not open it', async () => {
  await withPage(SHIFTED, async ({ read, click, until, send }) => {
    // The empty right-hand part of the card, which only the stretched button covers.
    const [rx, ry] = await read<number[]>(at('.a2-subject', 0.97, 0.15));
    expect(await read<boolean>(isOpen)).toBe(false);
    // Hover anywhere on the card tints the whole card's background, not just the time.
    const bg = () => read<string>(`getComputedStyle(document.querySelector('.a2-subject')).backgroundImage`);
    const idle = await bg();
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rx, y: ry });
    await until('the card tint', async () => (await bg()) !== idle);
    expect(await read<string>(`getComputedStyle(document.querySelector('.a2-time')).backgroundColor`), 'the time pill has no hover of its own').toBe('rgba(0, 0, 0, 0)');
    await click(rx, ry);
    expect(await read<boolean>(isOpen), 'background tap opens').toBe(true);
    await read<boolean>(`document.querySelector('.a2-subject-open').click(), true`);
    await until('the panel to close', async () => !(await read<boolean>(isOpen)));
    // Now: its own target. It must not open the panel, and it must leave the shifted clock.
    const [nx, ny] = await read<number[]>(at('.a2-subject .a2-link'));
    expect(await read<boolean>(`!document.querySelector('.a2-subject .a2-link').hidden`)).toBe(true);
    await click(nx, ny);
    expect(await read<boolean>(isOpen), 'Now must not open the panel').toBe(false);
    await until('the clock back at the present', async () => read<boolean>(`document.querySelector('.a2-subject .a2-link').hidden`));
  });
}, 120_000);

it.skipIf(!chrome || !staged)('opens with Enter and Space on the focused card, and the open panel slider still drags', async () => {
  await withPage(SHIFTED, async ({ read, key, until, send }) => {
    await read(`document.querySelector('.a2-subject-open').focus()`);
    await key('Enter', 'Enter');
    expect(await read<boolean>(isOpen), 'Enter').toBe(true);
    await read(`document.querySelector('.a2-subject-open').click()`); // close
    await until('closed', async () => !(await read<boolean>(isOpen)));
    await read(`document.querySelector('.a2-subject-open').focus()`);
    await key(' ', 'Space');
    expect(await read<boolean>(isOpen), 'Space').toBe(true);
    // The panel is open: the overlay is off, so a drag on the slider reaches the slider.
    const [sx, sy] = await read<number[]>(at('.a2-range', 0.5, 0.5));
    const [ex] = await read<number[]>(at('.a2-range', 0.8, 0.5));
    const before = await read<string>(`document.querySelector('.a2-range').value`);
    const t0 = await read<string>(`document.querySelector('.a2-time').textContent`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx, y: sy });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sx, y: sy, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 8; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sx + ((ex - sx) * i) / 8, y: sy, button: 'left', buttons: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: ex, y: sy, button: 'left', clickCount: 1 });
    const time = () => read<string>(`document.querySelector('.a2-time').textContent`);
    await until('the clock to follow the slider', async () => (await time()) !== t0 || (await read<string>(`document.querySelector('.a2-range').value`)) !== before);
    expect(await read<boolean>(isOpen), 'dragging the slider keeps the panel open').toBe(true);
  });
}, 120_000);

it.skipIf(!chrome || !staged)('shows no temperature at a pinned clock', async () => {
  await withPage(SHIFTED, async ({ read }) => {
    expect(await read<boolean>(`document.querySelector('.a2-temp').hidden`)).toBe(true);
    expect(await read<string>(`document.querySelector('.a2-tier').textContent`)).toMatch(/illustrative sky/);
    expect(await read<string>(`document.querySelector('.a2-subject').textContent`)).not.toMatch(/reported/);
  });
}, 120_000);

/** Counts what reaches the scene, and the point of an empty part of it. */
const PROBE = (sel: string) => `(() => { window.__got = []; const el = document.querySelector('${sel}');
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'touchstart', 'touchend', 'click', 'dblclick']) el.addEventListener(t, () => window.__got.push(t), true);
  return true; })()`;
const toggle = `document.querySelector('.a2-subject-open')`;

it.skipIf(!chrome || !staged)('opens and closes from the header row, with a chevron that turns', async () => {
  await withPage(SHIFTED, async ({ read, click }) => {
    // The chevron sits at the right end of the header row, open or closed.
    const chevron = () => read<{ gap: number; turn: string; expanded: string }>(`(() => {
      const b = ${toggle}.getBoundingClientRect(), c = document.querySelector('.a2-subject-open > .a2-caret');
      return { gap: b.right - c.getBoundingClientRect().right, turn: getComputedStyle(c).transform, expanded: ${toggle}.getAttribute('aria-expanded') }; })()`);
    expect(await chevron()).toMatchObject({ gap: 0, turn: 'none', expanded: 'false' });
    await click(...(await read<[number, number]>(at('.a2-subject-open > .a2-caret'))));
    await sleep(300); // the turn
    expect(await chevron()).toMatchObject({ gap: 0, turn: expect.stringContaining('matrix(-1'), expanded: 'true' });
    // The empty right-hand part of the open header row, beside the place name.
    await click(...(await read<[number, number]>(at('.a2-subject-open', 0.8, 0.2))));
    expect(await read<boolean>(isOpen), 'the header closes it').toBe(false);
  });
}, 120_000);

it.skipIf(!chrome || !staged)('Esc closes it and returns focus to the header', async () => {
  await withPage(SHIFTED, async ({ read, send }) => {
    await read(`${toggle}.click()`);
    const esc = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...esc });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...esc });
    await sleep(150);
    expect(await read<boolean>(isOpen)).toBe(false);
    expect(await read<string>(`${toggle}.getAttribute('aria-expanded')`)).toBe('false');
    expect(await read<boolean>(`document.activeElement === ${toggle}`)).toBe(true);
  });
}, 120_000);

it.skipIf(!chrome || !staged)('a first click outside only closes it; the next reaches the map', async () => {
  await withPage(SHIFTED, async ({ read, click, send, until }) => {
    await until('the map', () => read<boolean>(`!!document.querySelector('#map canvas')`));
    await read(PROBE('#map canvas'));
    const got = () => read<string[]>(`window.__got.splice(0)`);
    const open = async () => { await sleep(600); await read(`${toggle}.click()`); await got(); };
    // Control: with the card closed, the point under test does reach the map.
    await click(750, 450);
    expect(await got()).toContain('click');

    await open();
    await click(750, 450);
    expect(await read<boolean>(isOpen)).toBe(false);
    expect(await got()).toEqual([]);
    await sleep(600);
    await click(750, 450);
    expect(await got()).toEqual(expect.arrayContaining(['pointerdown', 'mousedown', 'click']));

    // A drag must not move the map either.
    await open();
    const view = () => read<string>(`location.hash`);
    const before = await view();
    const drag = async () => {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 750, y: 450, button: 'left', buttons: 1, clickCount: 1 });
      for (let i = 1; i <= 8; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 750 - i * 20, y: 450, button: 'left', buttons: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 590, y: 450, button: 'left', clickCount: 1 });
      await sleep(900);
    };
    await drag();
    expect(await read<boolean>(isOpen)).toBe(false);
    expect(await view(), 'the closing drag leaves the map where it was').toBe(before);
    await drag();
    expect(await view(), 'the next drag pans').not.toBe(before);
  });
}, 120_000);

it.skipIf(!chrome || !staged)('on a phone, a first tap outside the sheet only closes it, and taps inside keep it', async () => {
  await withPage(SHIFTED, async ({ read, send, until }) => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    await until('the map', () => read<boolean>(`!!document.querySelector('#map canvas')`));
    await sleep(500);
    await read(PROBE('#map canvas'));
    const got = () => read<string[]>(`window.__got.splice(0)`);
    const tap = async (x: number, y: number) => {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(600);
    };
    await tap(195, 250);
    expect(await got(), 'control: a tap reaches the map').toEqual(expect.arrayContaining(['touchstart', 'click']));

    await read(`${toggle}.click()`);
    await sleep(300);
    for (const sel of ['.a2-timepanel [data-speed="0"]', '.a2-timepanel [data-wx="Rain"]', '.a2-timepanel .a2-h']) {
      await tap(...(await read<[number, number]>(at(sel))));
      expect(await read<boolean>(isOpen), sel).toBe(true);
    }
    await got();
    await tap(195, 250);
    expect(await read<boolean>(isOpen)).toBe(false);
    expect(await got()).toEqual([]);
    await tap(195, 250);
    expect(await got()).toEqual(expect.arrayContaining(['touchstart', 'click']));
  });
}, 120_000);

it.skipIf(!chrome || !staged)('on a phone, the app bar steps aside while the Time & weather sheet is open', async () => {
  await withPage(SHIFTED, async ({ read, send }) => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(500);
    const bar = () => read<string>(`getComputedStyle(document.querySelector('.a2-appbar')).display`);
    const flip = async () => { await read(`${toggle}.click()`); await sleep(300); };
    // With nothing selected, and with a vehicle's peek sheet behind (which shows the bar itself).
    for (const selected of [false, true]) {
      if (selected) await read(`(() => { const p = document.querySelector('.a2-panel'); p.classList.add('a2-selection'); p.hidden = false; return true; })()`);
      expect(await bar()).toBe('flex');
      await flip();
      expect(await bar(), selected ? 'with a selection' : 'sheet open').toBe('none');
      await flip();
      expect(await bar(), 'back once closed').toBe('flex');
    }
  });
}, 120_000);
