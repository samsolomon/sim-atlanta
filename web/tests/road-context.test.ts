// The far GA 400 road after a real context loss in City itself. It needs a strip build in camera-test mode, so CI
// skips it. docs/handoffs/strip-road-release.md has the build; then:
//   CITY_STRIP_APP=<its folder> npx vitest run tests/road-context.test.ts
import { existsSync } from 'node:fs';
import { preview } from 'vite';
import { expect, it, vi } from 'vitest';
import { localServer } from './local-server';

const chrome = process.env.SKIP_BROWSER_TESTS === '1' ? undefined : [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(path => path && existsSync(path));
const app = process.env.CITY_STRIP_APP;

it.skipIf(!chrome || !app)('draws the far road again in City after a lost context, without a reload', async () => {
  process.env.CHROME = chrome;
  const { launchChrome } = await import(/* @vite-ignore */ new URL('../../scripts/chrome-cdp.mjs', import.meta.url).href);
  const { connectAuditCdp } = await import(/* @vite-ignore */ new URL('../../scripts/ground-audit-cdp.mjs', import.meta.url).href);
  const { host, port } = await localServer();
  const server = await preview({ configFile: false, build: { outDir: app }, logLevel: 'error', preview: { host, port, open: false } });
  let browser, page: Awaited<ReturnType<typeof connectAuditCdp>>;
  try {
    browser = await launchChrome('road-context-', ['--headless=new', '--window-size=1100,800']);
    page = await connectAuditCdp(browser.wsUrl);
    const read = async (expression: string) => {
      const r = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, 60_000);
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    // The slow clock holds the picture still.
    await page.send('Page.navigate', { url: server.resolvedUrls!.local[0] +
      '?view=city&q=low&clean&weather=clear&speed=0.001&t=2027-01-08T14:04:00-05:00&cam=2197,-10498,60,60,240' });
    await vi.waitFor(async () => expect(await read(`(() => {
      const rt = window.stripTest?.bridge?.runtime, road = rt?.atlas?.road;
      return !!road && !!rt.detail && Object.values(road.mesh.geometry.attributes).every(a => a.array.byteLength === 0);
    })()`)).toBe(true), { timeout: 60_000, interval: 250 });
    await read(`(() => {
      const { bridge, renderer } = window.stripTest, rt = bridge.runtime, gl = renderer.getContext();
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.roadCheck = { rt, gl, wait, page: Math.random(), lose: gl.getExtension('WEBGL_lose_context'), road: () => rt.atlas.road,
        kept: () => Object.values(rt.atlas.road.mesh.geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0) };
      if (!window.roadCheck.lose) throw Error('WEBGL_lose_context unavailable');
    })()`);
    const mark = await read('roadCheck.page');
    const shot = async (name: string) => {
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      await read(`(async () => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,${data}')).blob());
        const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
        c.drawImage(image, 0, 0);
        (roadCheck.shots ??= {})['${name}'] = c.getImageData(0, 0, image.width, image.height).data;
      })()`);
    };
    // Mean difference over the pixels the road covers: those that change when it is hidden.
    const changed = (a: string, b: string) => read(`(() => {
      const s = roadCheck.shots, far = (p, q, i) => Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
      let n = 0, sum = 0;
      for (let i = 0; i < s.whole.length; i += 4) if (far(s.whole, s.without, i) > 60) { n++; sum += far(s['${a}'], s['${b}'], i); }
      return { n, mean: sum / n };
    })()`) as Promise<{ n: number; mean: number }>;
    await read('roadCheck.wait(2500)');
    await shot('whole');
    await read('roadCheck.road().mesh.visible = false; roadCheck.wait(400)');
    await shot('without');
    await read('roadCheck.road().mesh.visible = true; roadCheck.wait(400)');
    const before = await read('roadCheck.rt.selection.total().bytes');
    const cover = await changed('whole', 'without');
    expect(cover.n).toBeGreaterThan(20_000);

    await read(`(async () => {
      const canvas = roadCheck.gl.canvas, next = name => new Promise(r => canvas.addEventListener(name, r, { once: true }));
      const lost = next('webglcontextlost'), back = next('webglcontextrestored');
      roadCheck.lose.loseContext();
      await lost;
      await roadCheck.wait(300);
      roadCheck.lose.restoreContext();
      await back;
    })()`);
    await vi.waitFor(async () => {
      expect(await read('roadCheck.road().mesh.visible && roadCheck.kept() === 0 && !!roadCheck.rt.detail')).toBe(true);
    }, { timeout: 20_000, interval: 250 });
    await read('roadCheck.wait(3000)');
    await shot('after');
    const after = await changed('whole', 'after');
    console.log('road pixels', cover.n, 'hidden', cover.mean.toFixed(1), 'after the loss', after.mean.toFixed(1));
    expect(await read('roadCheck.page')).toBe(mark);
    expect(after.mean).toBeLessThan(cover.mean / 5);
    expect(await read('roadCheck.rt.selection.charged("road-restore")')).toBe(false);
    expect(await read('roadCheck.rt.selection.total().bytes')).toBe(before);
    expect(await read('roadCheck.gl.getError()')).toBe(0);
  } finally {
    page?.close();
    await browser?.close();
    await server.close();
  }
}, 180_000);
