// The radio in the dock in a real browser: which widths show skip there, that the player always
// has it, that the labels and buttons still fit, and the keyboard order through dock and player.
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

async function withPage(run: (p: {
  size(width: number): Promise<void>;
  read<T>(expression: string): Promise<T>;
  key(key: 'Tab' | 'Enter' | 'Escape', shift?: boolean): Promise<void>;
}) => Promise<void>, { holdStations = false } = {}) {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'radio-dock-'));
  const server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let ws: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('radio-dock-', ['--headless=new', '--window-size=1100,800']);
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
    const size = async (width: number) => {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await sleep(250);
    };
    const codes = { Tab: 9, Enter: 13, Escape: 27 };
    const key = async (k: keyof typeof codes, shift = false) => {
      const at = { key: k, code: k, windowsVirtualKeyCode: codes[k], modifiers: shift ? 8 : 0 };
      await send('Input.dispatchKeyEvent', { type: k === 'Enter' ? 'keyDown' : 'rawKeyDown', ...at, ...(k === 'Enter' && { text: '\r' }) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...at });
      await sleep(100);
    };
    await send('Page.enable');
    // Holds stations.json back until the test calls releaseStations().
    if (holdStations) await send('Page.addScriptToEvaluateOnNewDocument', { source: `{const f = window.fetch;
      const held = new Promise(r => { window.releaseStations = r; });
      window.fetch = (url, ...rest) => String(url).endsWith('stations.json') ? held.then(() => f(url, ...rest)) : f(url, ...rest);}` });
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] + '?view=map&clean' });
    // Until the radio has loaded, skip is disabled and would drop out of the Tab order.
    const loaded = holdStations ? `!!document.querySelector('.a2-radio') && !!window.releaseStations`
      : `!!document.querySelector('.a2-player [aria-label="Next track"]:not(:disabled)')`;
    for (const end = Date.now() + 30_000; !(await read<boolean>(loaded)); await sleep(100)) {
      if (Date.now() > end) throw Error('Timed out waiting for the radio');
    }
    await run({ size, read, key });
  } finally {
    ws?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

/** The dock as laid out: what shows, how wide, and the smallest gap between a view label and its pill. */
const dock = `(() => {
  const bar = document.querySelector('.a2-appbar');
  const inset = [...bar.querySelectorAll('.a2-vs')].flatMap(v => {
    const text = document.createRange(); text.selectNodeContents(v);
    const t = text.getBoundingClientRect(), b = v.getBoundingClientRect();
    return [t.left - b.left, b.right - t.right];
  });
  const shown = [...bar.querySelectorAll('button.a2-ib')].filter(b => b.getBoundingClientRect().width);
  return { skip: !!bar.querySelector('.a2-dock-next').getBoundingClientRect().width,
    widths: [...new Set(shown.map(b => Math.round(b.getBoundingClientRect().width)))],
    labelInset: Math.min(...inset),
    overflow: Math.ceil(bar.querySelector('.a2-share').getBoundingClientRect().right - bar.getBoundingClientRect().right) };
})()`;
const playerSkip = `(() => {
  const r = document.querySelector('.a2-player [aria-label="Next track"]').getBoundingClientRect();
  return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
})()`;
const focus = `(() => {
  const a = document.activeElement, label = a.getAttribute('aria-label') ?? a.textContent.trim();
  if (a.closest('.a2-radio-presets')) return 'preset';
  if (a.classList.contains('a2-radio')) return 'artwork';
  return label;
})()`;

it.skipIf(!chrome || !staged)('under 480 px skip is only in the player, and the dock fits', async () => {
  await withPage(async ({ size, read, key }) => {
    for (const width of [320, 350, 351, 359, 360, 390, 479, 480, 601, 1440]) {
      await size(width);
      const d = await read<{ skip: boolean; widths: number[]; labelInset: number; overflow: number }>(dock);
      expect({ width, skip: d.skip, widths: d.widths }).toEqual({ width, skip: width >= 480, widths: [width <= 350 ? 40 : 44] });
      expect(d.labelInset, `label inset at ${width}`).toBeGreaterThanOrEqual(3);
      expect(d.overflow, `overflow at ${width}`).toBeLessThanOrEqual(0);
      await read(`document.querySelector('.a2-radio').click()`);
      await sleep(150);
      expect(await read<boolean>(playerSkip), `player skip at ${width}`).toBe(true);
      await key('Escape');
    }
  });
}, 90_000);

it.skipIf(!chrome || !staged)('on a phone, Tab runs through the dock and off either end of the player', async () => {
  await withPage(async ({ size, read, key }) => {
    await size(390);
    await read(`document.querySelector('.a2-appbar button').focus()`);
    const order = [await read<string>(focus)];
    while (order.length < 7) { await key('Tab'); order.push(await read<string>(focus)); }
    expect(order).toEqual(['Menu', 'Map', 'Models', 'Search Atlanta', 'artwork', 'Play', 'Share this view']);
    // The dock's button is the only play/pause, so it has to work.
    await key('Tab', true);
    await key('Enter');
    expect(await read(focus)).toBe('Pause');
    await key('Enter');
    expect(await read(focus)).toBe('Play');
    await read(`document.querySelector('.a2-radio').focus()`);
    await key('Enter');
    expect(await read(focus)).toBe('preset');
    // Skip is the player's first stop, so it is reachable from the keyboard here.
    for (let i = 0; i < 8 && (await read(focus)) !== 'Next track'; i++) await key('Tab', true);
    expect(await read(focus)).toBe('Next track');
    await key('Tab', true);
    expect(await read(focus)).toBe('artwork');
    await read(`[...document.querySelectorAll('.a2-radio-presets button')].at(-1).focus()`);
    await key('Tab');
    expect(await read(focus)).toBe('Play');
  });
}, 90_000);

it.skipIf(!chrome || !staged)('a player opened before the stations arrive takes focus when they do', async () => {
  await withPage(async ({ read, key }) => {
    await read(`document.querySelector('.a2-radio').focus()`);
    await key('Enter');
    expect(await read(focus)).toBe('artwork');
    await read(`window.releaseStations()`);
    for (let i = 0; i < 50 && (await read(focus)) !== 'preset'; i++) await sleep(100);
    expect(await read(focus)).toBe('preset');
  }, { holdStations: true });
}, 90_000);
