// Model Lab links in a real browser: Back returns to the detail its address names, a phone frames
// the whole of a road car, and a link shared from High opens the Lab's own Low form.
import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildFlags } from '../build-flags';
import { carStats } from '../src/vignette/car-parts';
import { roadMinivanGeometry } from '../src/vignette/road-minivan';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = existsSync('public/data/ga/timetable.json');
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

const MINIVAN = {
  high: carStats(roadMinivanGeometry()).triangles,
  low: carStats(roadMinivanGeometry({ near: false })).triangles,
  city: carStats(roadMinivanGeometry({ near: false, lean: true })).triangles,
};
/** The car on the stage, and how far its silhouette reaches across the screen (-1 to 1 is on screen). */
const CAR = `(() => {
  const lab = window.__lab; if (!lab?.framed()) return null;
  let car; lab.scene.traverse(o => { if (o.isInstancedMesh && o.geometry.getAttribute('aKind')) car = o; });
  if (!car) return null;
  lab.camera.updateMatrixWorld();
  const p = car.geometry.getAttribute('position'), v = lab.camera.position.clone(), xs = [], ys = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).project(lab.camera); xs.push(v.x); ys.push(v.y); }
  return { triangles: car.geometry.index.count / 3, left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
})()`;
type Car = { triangles: number; left: number; right: number; bottom: number; top: number };

describe.skipIf(!chrome || !staged)('Model Lab links', () => {
  const dir = mkdtempSync(join(tmpdir(), 'model-lab-'));
  let server: Awaited<ReturnType<typeof createServer>>, browser: Awaited<ReturnType<Launch>>, ws: WebSocket;
  let send: (method: string, params?: object) => Promise<{ result?: { result?: { value?: unknown } } }>;
  const read = async <T>(expression: string) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value as T;
  const until = async <T>(expression: string, ok: (v: T) => boolean, what: string) => {
    let last: T | undefined;
    for (const end = Date.now() + 20_000; Date.now() < end; await sleep(100)) if (ok(last = await read<T>(expression))) return last;
    throw Error(`Timed out waiting for ${what}: ${JSON.stringify(last)}`);
  };
  const car = (what: string, triangles?: number) => until<Car | null>(CAR, c => !!c && (triangles === undefined || c.triangles === triangles), what) as Promise<Car>;
  /** The framed car once this page shows the asked model and view, never the page or view before it. */
  const framed = (model: string, view?: string) => until<Car | null>(`(() => {
    const pressed = selector => [...document.querySelectorAll(selector)].find(b => b.getAttribute('aria-pressed') === 'true');
    if (pressed('[data-model]')?.dataset.model !== ${JSON.stringify(model)}) return null;
    if (${JSON.stringify(view ?? '')} && pressed('#views button')?.textContent !== ${JSON.stringify(view ?? '')}) return null;
    return ${CAR};
  })()`, c => !!c, `${model} ${view ?? ''}`) as Promise<Car>;
  const open = async (query: string) => {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `${server.resolvedUrls!.local[0]}?${query}` });
    return car(query);
  };
  const click = (selector: string, label: string) => read(`[...document.querySelectorAll(${JSON.stringify(selector)})].find(b => b.textContent.trim() === ${JSON.stringify(label)}).click()`);

  beforeAll(async () => {
    process.env.CHROME = chrome;
    const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
    const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
    server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error', server: await localServer() });
    await server.listen();
    browser = await launchChrome('model-lab-', ['--headless=new', '--window-size=1200,900']);
    ws = new WebSocket(browser.wsUrl);
    await new Promise(resolve => { ws.onopen = resolve; });
    let id = 0;
    const replies = new Map<number, (m: object) => void>();
    ws.onmessage = e => { const m = JSON.parse(String(e.data)); replies.get(m.id)?.(m); replies.delete(m.id); };
    send = (method, params = {}) => new Promise(resolve => { replies.set(++id, resolve); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable');
  }, 60_000);
  afterAll(async () => {
    ws?.close();
    await browser?.close();
    await server?.close();
    await rm(dir, { recursive: true, force: true });
  });

  it('Back to a City-form link shows the City form again', async () => {
    await open('view=models&model=minivan&tier=low&form=city');
    await car('the City form', MINIVAN.city);
    await click('button', 'Map');
    await until<string>('location.search', s => !s.includes('view=models'), 'the map');
    await click('button', 'Models');
    await car('the City form on return', MINIVAN.city);
    await click('#tier button', 'High');
    await car('High', MINIVAN.high);
    await read('history.back()');
    await until<string>('location.search', s => !s.includes('view=models'), 'the map again');
    await read('history.back()');
    await until<string>('location.search', s => s.includes('form=city'), 'the first address');
    await car('the City form after Back', MINIVAN.city);
    expect(await read(`document.querySelector('#tier button[aria-pressed=true]').textContent`)).toBe('Low');
  }, 90_000);

  it('a link shared after choosing High opens the Lab’s own Low form when Low is chosen', async () => {
    await open('view=models&model=minivan&tier=low&form=city');
    await click('#tier button', 'High');
    await car('High', MINIVAN.high);
    expect(await read<string>('location.search')).not.toContain('form=');
    // The heading and the tab still name the paint.
    expect(await read<string>(`document.getElementById('title').textContent`)).toContain(' · ');
    expect(await read<string>('document.title')).toMatch(/ · .+ · Model Lab/);
    const link = await read<string>(`(async () => {
      [...document.querySelectorAll('button')].find(b => b.offsetParent && /share/i.test(b.title + b.ariaLabel)).click();
      await new Promise(r => setTimeout(r, 400));
      return document.querySelector('.a2-share-url').textContent;
    })()`);
    expect(link).toContain('model=minivan');
    expect(link).not.toContain('form=');
    await open(new URL(link).search.slice(1));
    await car('High from the link', MINIVAN.high);
    await click('#tier button', 'Low');
    await car('the Lab’s Low form', MINIVAN.low);
  }, 90_000);

  it('frames the whole of every road car on a phone held upright', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    // Without motion the camera is in place as soon as a view is chosen.
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const cropped: string[] = [];
    await open('view=models&model=minivan&tier=low&form=city');
    for (const model of ['compactSuv', 'compactCrossover', 'midsizePickup', 'threeRowSuv', 'electricHatch', 'hatchback', 'midsizeSedan', 'minivan', 'fullSizeSuv', 'offroadSuv', 'electricCrosshatch']) {
      await read(`document.querySelector('[data-model=${model}]').click()`);
      await framed(model);
      for (const view of ['¾ front', 'Side', 'Rear', 'Front', 'Top']) {
        await click('#views button', view);
        const c = await framed(model, view);
        if (c.left < -1 || c.right > 1 || c.bottom < -1 || c.top > 1) cropped.push(`${model} ${view} ${c.left.toFixed(2)} to ${c.right.toFixed(2)}`);
      }
    }
    expect(cropped).toEqual([]);
  }, 90_000);

  it('frames the whole of every road car on the stand-alone page beside its sidebar', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width: 700, height: 900, deviceScaleFactor: 1, mobile: true });
    const cropped: string[] = [];
    for (const model of ['compactSuv', 'compactCrossover', 'midsizePickup', 'threeRowSuv', 'electricHatch', 'hatchback', 'midsizeSedan', 'minivan', 'fullSizeSuv', 'offroadSuv', 'electricCrosshatch']) {
      await send('Page.navigate', { url: 'about:blank' });
      await until<string>('location.href', href => href === 'about:blank', 'a blank page');
      await send('Page.navigate', { url: `${server.resolvedUrls!.local[0]}models.html?v=${model}` });
      await framed(model);
      for (const view of ['¾ front', 'Side', 'Rear', 'Front', 'Top']) {
        await click('#views button', view);
        const c = await framed(model, view);
        if (c.left < -1 || c.right > 1 || c.bottom < -1 || c.top > 1) cropped.push(`${model} ${view} ${c.left.toFixed(2)} to ${c.right.toFixed(2)}`);
      }
    }
    expect(cropped).toEqual([]);
  }, 90_000);
});
