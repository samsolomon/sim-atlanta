// Exercise the real City attachEastRail path, including its material clipping planes.
// A unit test that supplies its own bounds cannot catch a return to the old x 1800 edge.
import { existsSync, mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { expect, it, onTestFinished } from 'vitest';
import { atlanta, ordinaryDay, stagedServices } from '../src/testing/feed-days';
import { railBrowserInputs } from '../src/testing/rail-inputs';
import { buildFlags } from '../build-flags';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome',
  '/usr/bin/chromium'].find(path => path && existsSync(path));
const staged = railBrowserInputs('east-s9', chrome);
type Launch = (prefix: string, flags: string[]) => Promise<{ wsUrl: string; close(): Promise<void> }>;

it.skipIf(!chrome || !staged)('keeps MARTA and freight on the drawn tracks across internal board edges', async () => {
  process.env.CHROME = chrome;
  const helper = new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href;
  const { launchChrome } = await import(/* @vite-ignore */ helper) as { launchChrome: Launch };
  const dir = mkdtempSync(join(tmpdir(), 'train-edge-'));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const server = await createServer({ configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: await localServer(process.env.CITY_TRAIN_EDGE_PORT) });
  let browser: Awaited<ReturnType<Launch>> | undefined;
  let socket: WebSocket | undefined;
  try {
    await server.listen();
    browser = await launchChrome('city-train-edge-', ['--headless=new', '--window-size=1100,800']);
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
      `?view=city&q=low&dev&cam=3495,-310,16,55,1500&t=${atlanta(ordinaryDay(stagedServices()), '14:05:33').toISOString()}&speed=0&clean` });
    await until('window.__cityDev?.areas().has("east-s9") && window.__cityDev?.areas().has("king")');
    await until('window.__cityDev.trains.eastTrack && typeof window.__cityDev.trains.eastClip === "function"');
    expect(await read('window.__cityDev.trains.bounds.maxX')).toBe(3500);
    // The westbound Blue train straddles the edge. Its inside cars must survive
    // both CPU rejection and the actual shader planes, including the east plane.
    const cars = await read(`(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.__cityDev.trains.group.children
        .filter(c => c.visible && c.position.x > 3400 && c.position.x < 3500)
        .map(c => ({
          inside: c.material.clippingPlanes.every(p => p.distanceToPoint(c.position) >= 0),
          edge: c.material.clippingPlanes.find(p => p.normal.x === -1)?.constant,
        }));
    })()`) as { inside: boolean; edge: number }[];
    expect(cars.length).toBeGreaterThanOrEqual(2);
    for (const car of cars) expect(car).toEqual({ inside: true, edge: 3500 });
    // The same test catches a board-sized material clip left on the freight
    // source even if the offline route and section tests all pass. Freight is not in the feed: its
    // place comes from the clock alone, so this date stays fixed.
    await send('Page.navigate', { url: server.resolvedUrls!.local[0] +
      '?view=city&q=low&dev&cam=-605,-1300,6,63,335&t=2026-12-18T17:52:40.600Z&speed=0&clean' });
    await until('new URLSearchParams(location.search).get("cam")?.startsWith("-605,") && window.__cityDev?.areas().has("north-band")');
    const freight = await read(`(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return window.__cityDev.freight.poses.children.filter(c => c.visible &&
        c.material.clippingPlanes.every(p => p.distanceToPoint(c.position) >= 0)).map(c => c.position.z);
    })()`) as number[];
    expect(freight).toHaveLength(16);
    expect(Math.min(...freight)).toBeLessThan(-1450);
    expect(Math.max(...freight)).toBeGreaterThan(-1260);
  } finally {
    socket?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
