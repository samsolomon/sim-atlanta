// Search from the keyboard in a real browser: arrows, Enter, Escape, tab order, focus, phone sheet.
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
  send(method: string, params?: object): Promise<unknown>;
  read<T>(expression: string): Promise<T>;
  until(what: string, test: () => Promise<boolean>, ms?: number): Promise<void>;
  type(text: string): Promise<void>;
  key(key: string, modifiers?: number): Promise<void>;
}) => Promise<void>, query = '?view=map&clean') {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'search-keys-'));
  const server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let ws: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('search-keys-', ['--headless=new', '--window-size=1100,800']);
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
    // Chrome needs the virtual key code to run a key's default action (Tab, Enter, Escape).
    const codes: Record<string, number> = { Tab: 9, Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, k: 75 };
    const key = async (k: string, modifiers = 0) => {
      const at = { key: k, code: k === 'k' ? 'KeyK' : k, windowsVirtualKeyCode: codes[k], modifiers };
      await send('Input.dispatchKeyEvent', { type: k === 'Enter' ? 'keyDown' : 'rawKeyDown', ...at, ...(k === 'Enter' && { text: '\r' }) });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...at });
      await sleep(100);
    };
    const type = async (text: string) => { await send('Input.insertText', { text }); await sleep(150); };
    await send('Page.enable');
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] + query });
    await until('the search field', () => read<boolean>(`!!document.querySelector('.a2-appbar input[type=search]')`));
    await sleep(1000);
    await run({ send, read, until, type, key });
  } finally {
    ws?.close();
    await browser?.close();
    await server.close();
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

const state = `(() => {
  const field = document.querySelector('input[type=search][placeholder="Search Atlanta"]');
  const active = document.getElementById(field.getAttribute('aria-activedescendant'));
  const focus = document.activeElement;
  return { open: !document.querySelector('.a2-results').hidden, expanded: field.getAttribute('aria-expanded'),
    value: field.value, active: active?.querySelector('span').textContent ?? null,
    rows: document.querySelectorAll('.a2-results [role=option]').length,
    status: document.querySelector('.a2-results [role=status]')?.textContent,
    focus: focus === field ? 'field' : focus.getAttribute('role') === 'option' ? 'option:' + focus.id : focus.getAttribute('aria-label') ?? focus.tagName };
})()`;
interface State { open: boolean; expanded: string; value: string; active: string | null; rows: number; status: string; focus: string }

it.skipIf(!chrome || !staged)('search results work from the keyboard', async () => {
  await withPage(async ({ read, type, key }) => {
    const now = () => read<State>(state);
    await key('k', 2); // Ctrl-K
    expect(await now()).toMatchObject({ open: true, expanded: 'true', focus: 'field', active: null });
    await type('peachtree');
    const { rows } = await now();
    expect(rows).toBeGreaterThan(1);
    await key('ArrowDown');
    const first = (await now()).active;
    expect(first).toContain('Peachtree');
    await key('ArrowDown');
    expect((await now()).active).not.toBe(first);
    await key('ArrowUp');
    expect(await now()).toMatchObject({ active: first, focus: 'field' });
    // Escape closes and keeps the text; an arrow brings the list back.
    await key('Escape');
    expect(await now()).toMatchObject({ open: false, expanded: 'false', value: 'peachtree', focus: 'field', active: null });
    await key('ArrowDown');
    expect(await now()).toMatchObject({ open: true, active: first });
    // The rows come right after the field, then the rest of the dock, which closes the list.
    await key('Tab');
    expect((await now()).focus).toBe('option:a2-search-hit-0');
    await key('Tab', 8);
    expect((await now()).focus).toBe('field');
    for (let i = 0; i < rows; i++) await key('Tab');
    expect((await now()).focus).toBe(`option:a2-search-hit-${rows - 1}`);
    await key('Tab');
    expect(await now()).toMatchObject({ open: false, focus: expect.stringContaining('Radio') });
    // Escape from a row returns to the field and stays closed.
    await key('k', 2);
    await key('Tab');
    await key('Escape');
    expect(await now()).toMatchObject({ open: false, focus: 'field' });
    // Nothing matches: Enter and the arrows do nothing.
    await key('k', 2);
    await type('zzzz');
    await key('ArrowDown');
    await key('Enter');
    expect(await now()).toMatchObject({ open: true, expanded: 'false', rows: 0, active: null, status: 'No matches' });
    // Enter with no highlight picks the first result.
    await read(`(document.querySelector('input[type=search]').select(), true)`);
    await type('peachtree');
    await key('Enter');
    expect(await now()).toMatchObject({ open: false, focus: 'field' });
  });
}, 90_000);

it.skipIf(!chrome || !staged)('the phone sheet works from the keyboard', async () => {
  await withPage(async ({ send, read, type, key }) => {
    const now = () => read<State>(state);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
    await sleep(300);
    await key('k', 2);
    await type('peachtree');
    expect(await now()).toMatchObject({ open: true, focus: 'field' });
    await key('Tab'); // Cancel sits between the field and the rows
    await key('Tab');
    expect((await now()).focus).toBe('option:a2-search-hit-0');
    await key('ArrowDown');
    expect((await now()).focus).toBe('field');
    expect((await now()).active).not.toBeNull();
    await key('Escape');
    expect(await now()).toMatchObject({ open: false, focus: 'Search Atlanta' });
    await key('k', 2);
    await key('Enter');
    expect(await now()).toMatchObject({ open: false, focus: 'Search Atlanta' });
  });
}, 90_000);

it.skipIf(!chrome || !staged || !existsSync('public/data/scene/downtown/scene.json'))('City station search shows the served lines and closes without Follow', async () => {
  await withPage(async ({ send, read, until, type, key }) => {
    await until('City', () => read<boolean>('!!window.__diorama'), 60_000);
    for (const [width, height] of [[1100, 800], [384, 692]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await sleep(300);
      await key('k', 2);
      await read("document.querySelector('input[type=search]').select()");
      await type('five points');
      await read(`[...document.querySelectorAll('.a2-results [role=option]')].find(el => el.querySelector('span').textContent === 'Five Points').click()`);
      await until('station card', () => read<boolean>(`document.querySelector('.a2-selection #card-content h2')?.textContent === 'Five Points'`));
      expect(await read("document.querySelector('#card-content .sub').textContent")).toBe('Red · Gold · Blue · Green');
      expect(await read("document.querySelector('#train-follow').hidden")).toBe(true);
      await sleep(1800);
      expect(await read("document.querySelector('#card-content').scrollWidth <= document.querySelector('#card-content').clientWidth")).toBe(true);
      await read("document.querySelector('.a2-selection .close').click()");
      await until('dismissed', () => read<boolean>("!document.querySelector('.a2-selection')"));
    }
  }, '?view=city&clean&q=low&weather=clear&t=2026-12-29T14:00:00-05:00&cam=0,0,0,50,450');
}, 100_000);

it.skipIf(!chrome || !staged || !existsSync('public/data/scene/downtown/scene.json'))('a shared City station reopens with its card and legacy links keep their pose', async () => {
  const legacy = '?view=city&clean&q=low&weather=clear&cam=0,0,0,50,450&t=2026-12-29T19:00:00Z&speed=0';
  await withPage(async ({ send, read, until, type, key }) => {
    const cityReady = () => read<boolean>('!!window.__diorama');
    const title = () => read<string | undefined>("document.querySelector('.a2-selection #card-content h2')?.textContent");
    await until('legacy link in City', cityReady, 60_000);
    expect(await title()).toBeUndefined();
    expect(await read("Math.hypot(window.__diorama.target().x, window.__diorama.target().z)")).toBeLessThan(1);
    expect(await read("window.__clock.now().toISOString()")).toBe('2026-12-29T19:00:00.000Z');

    await key('k', 2);
    await type('five points');
    await read(`[...document.querySelectorAll('.a2-results [role=option]')].find(el => el.querySelector('span').textContent === 'Five Points').click()`);
    await until('Five Points card', async () => await title() === 'Five Points');
    await read("document.querySelector('button.a2-share').click()");
    const href = await read<string>("document.querySelector('.a2-share-url').textContent");
    const shared = new URL(href);
    expect(shared.searchParams.get('station')).toMatch(/^marta:stop:/);
    expect(shared.searchParams.get('speed')).toBe('0');

    // Load through the share URL so startup has to restore the card.
    await send('Page.navigate', { url: href });
    await until('share navigation', () => read<boolean>("new URLSearchParams(location.search).has('station')"));
    await until('restored station', async () => await cityReady() && await title() === 'Five Points', 60_000);
    expect(await read("document.querySelector('#card-content .sub').textContent")).toBe('Red · Gold · Blue · Green');
    const [x, z] = shared.searchParams.get('cam')!.split(',').map(Number);
    const target = await read<{ x: number; z: number }>('window.__diorama.target()');
    expect(target.x).toBeCloseTo(x, 0);
    expect(target.z).toBeCloseTo(z, 0);
  }, legacy);
}, 160_000);

it.skipIf(!chrome || !staged || !existsSync('public/data/scene/downtown/scene.json'))('Armour Yard keeps its facility card when City search falls back to Map', async () => {
  await withPage(async ({ send, read, until, type, key }) => {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await read("window.__shell.setView('city')");
    await until('City', () => read<boolean>('!!window.__diorama'), 60_000);
    await key('k', 2);
    await type('Armour Yard');
    const choice = `[...document.querySelectorAll('.a2-results [role=option]')].find(el => el.querySelector('span').textContent === 'Armour Yard')`;
    expect(await read(`${choice}.textContent`)).toContain('Map only');
    expect(await read(`(${choice}.click(), document.querySelector('#view3d-canvas').style.opacity)`)).toBe('0');
    await until('animated Map arrival', () => read<boolean>('window.__diorama === null'));
    expect(await read("document.querySelector('.a2-selection #card-content h2')?.textContent")).toBe('Armour Yard');
    expect(await read("document.querySelector('#card-content .sub')?.textContent")).toBe('MARTA rail maintenance facility');
  }, '?view=map&clean&q=low&weather=clear&t=2026-12-29T19:00:00Z&speed=0#15/33.7539/-84.3916');
}, 100_000);
