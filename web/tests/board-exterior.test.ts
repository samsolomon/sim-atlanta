import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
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
const staged = existsSync('public/data/scene/square-board/brookwood-station/ground.i16');
const placeholderStaged = existsSync('public/data/scene/placeholder/board.bin.gz');

// The opening full board is beyond the far-colour range. Both east batches
// stay white, even if one of their western neighbours failed to mount.
const eastWhite = existsSync('public/data/scene/placeholder/east.bin.gz') ? [
  'batch east-s1+east-s2+east-s3+east-s4+east-s5+east-s6',
  'batch east-s7+east-s8+east-s9+east-s10+east-s11',
] : [];

// Use an isolated localhost origin so Web Crypto can verify the real row assets.
// The second case withholds the northmost row: canopy must stop at the mounted edge, not the finished one.
it.skipIf(!chrome || !staged).each([
  { name: 'all thirteen areas', withhold: undefined, north: -6500, ready: "label === 'Frame the full board'", white: ['summerhill-north'] },
  // The placeholder keeps the rows that could not mount white (a failed row and the one beyond it).
  // Streaming's south row stays white in both: the full board view does not load it.
  { name: 'brookwood-station withheld', withhold: '/square-board/brookwood-station/', north: -4900,
    ready: "label?.includes('(11/13 areas loaded)')", white: ['brookwood-station', 'r16', 'summerhill-north'] },
])('keeps City scenery and shadows inside the plinth in the morning render with $name', async ({ withhold, north, ready, white }) => {
  const dir = mkdtempSync(join(tmpdir(), 'city-exterior-'));
  let report: (value: string) => void;
  const result = new Promise<string>(resolve => { report = resolve; });
  const server = await createServer({
    configFile: false, define: buildFlags, cacheDir: join(dir, 'vite'), logLevel: 'error',
    server: await localServer(),
    plugins: [{
      name: 'board-exterior-test',
      transformIndexHtml() {
        return [{ tag: 'script', attrs: { type: 'module' }, children: `
          import { assertBoardExterior } from '/tests/board-exterior.js';
          async function check() {
            let result;
            try {
              let button;
              while (!(button = document.querySelector('#city-info button:last-child')))
                await new Promise(resolve => setTimeout(resolve, 100));
              button.click();
              for (let label; label = document.querySelector('#city-info button:last-child')?.textContent, !(${ready});)
                await new Promise(resolve => setTimeout(resolve, 100));
              await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              result = JSON.stringify(await assertBoardExterior({ north: ${north} }));
            } catch (e) { result = String(e); }
            await fetch('/__exterior-result', {method: 'POST', body: result});
          }
          check();
        ` }];
      },
      configureServer(dev) {
        if (withhold) dev.middlewares.use((req, res, next) => {
          if (!req.url?.includes(withhold)) return next();
          res.statusCode = 404;
          res.end();
        });
        dev.middlewares.use('/__exterior-result', async (req, res) => {
          let body = '';
          for await (const chunk of req) body += chunk;
          report(body);
          res.end();
        });
      },
    }],
  });
  let browser: ReturnType<typeof spawn> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await server.listen();
    const url = server.resolvedUrls!.local[0] + '?view=city&q=high&t=2026-11-23T08:50:00-05:00&speed=0&open=board';
    browser = spawn(chrome!, ['--headless=new', '--no-first-run', '--disable-background-timer-throttling',
      '--user-data-dir=' + join(dir, 'profile'), url], { stdio: 'ignore' });
    browser.once('error', error => report(error.message));
    browser.once('exit', code => report('Chrome exited ' + code));
    timer = setTimeout(() => report('Timed out waiting for the mounted City render'), 80000);
    const message = await result;
    expect(message, message).toMatch(/"outside":0\b/);
    // With the placeholder staged (pnpm data:bake), the rows not mounted must be white;
    // without it (older data) City has none, and the probe reports null.
    const shown = (JSON.parse(message) as { white: string[] | null }).white;
    if (placeholderStaged) expect(shown?.sort()).toEqual([...white, ...eastWhite].sort());
    else expect(shown).toBeNull();
  } finally {
    clearTimeout(timer);
    if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
      const stopped = new Promise(resolve => browser!.once('exit', resolve));
      browser.kill();
      await stopped;
    }
    await server.close();
    await rm(dir, {recursive: true, force: true, maxRetries: 3});
  }
}, 90000);
