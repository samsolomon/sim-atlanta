import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { connectCdp, withOwnedTarget } from './gate/a16-cdp.mjs';
import { exercise } from './gate/actions.mjs';
import { probe } from './gate/page.mjs';
import { secondBuildGap } from './gap.mjs';
import { watchPages } from './pages.mjs';
import { headless, phone, record, serve } from './runtime.mjs';
import { viewportCheck } from './viewport.mjs';

const cleanup = [];
const interrupt = new AbortController();
const { signal } = interrupt;
let exitSignal;
function stop(sig) {
  exitSignal ??= sig;
  interrupt.abort(Error(`Interrupted by ${sig}`));
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

let out, dimensions, startupTabs, attempted = 0, valid = 0, cdp, found, failure;
try {
  const { values } = parseArgs({ options: {
    port: { type: 'string', default: '5584' },
    viewport: { type: 'string' },
    url: { type: 'string' },
    site: { type: 'string', default: resolve(import.meta.dirname, 'site') },
    out: { type: 'string' },
    loads: { type: 'string', default: '8' },
    headless: { type: 'boolean' },
  } });
  const port = Number(values.port);
  const loads = Number(values.loads);
  if (!Number.isInteger(port) || port < (values.headless ? 0 : 1) || port > 65535 ||
      [5580, 5585, 9336].includes(port)) throw Error('Choose a dedicated trace-kit port (default 5584)');
  if (!Number.isInteger(loads) || loads < 1 || loads > 8) throw Error('--loads must be from 1 through 8');
  dimensions = viewportCheck(values.viewport);
  if (values.headless && !dimensions.selected) throw Error('--headless requires --viewport 636 or --viewport 692');
  const results = resolve(values.out ?? `r16-traces-${new Date().toISOString().replaceAll(':', '-')}`);
  mkdirSync(results);
  out = results;
  const sitePort = values.url ? undefined : await serve(values.site, port, cleanup);
  const url = new URL(values.url ?? `http://127.0.0.1:${sitePort}/`);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw Error('Use an HTTP(S) site URL without credentials');
  for (const [key, value] of Object.entries({
    view: 'city', clean: '1', east: '1', q: 'low', speed: '0', t: '2026-11-20T13:20:00-05:00',
    tiles: 'candidate', cam: '2650,-6100,-90,53,540', trace: 'r16',
  })) url.searchParams.set(key, value);
  if ([5580, 5585, 9336].includes(Number(url.port))) throw Error('Choose a dedicated trace-kit URL');
  signal.throwIfAborted();
  const debugPort = values.headless ? await headless(cleanup, signal) : phone(sitePort, cleanup);
  cleanup.push(() => cdp?.close());
  const deadline = Date.now() + 20000;
  for (;;) {
    signal.throwIfAborted();
    try { cdp = await connectCdp(debugPort); break; }
    catch (error) {
      if (Date.now() >= deadline) throw error;
      await sleep(250, undefined, { signal });
    }
  }

  async function listPages() {
    const [{ targetInfos }, pages] = await Promise.all([
      cdp.send('Target.getTargets'), cdp.listPages(5000),
    ]);
    return [...targetInfos, ...pages];
  }
  const tabs = watchPages(await listPages());
  startupTabs = tabs.startupCount;
  async function discoverPages() {
    const unlisten = cdp.listen(({ method, params }) => {
      if (method === 'Target.targetCreated' || method === 'Target.targetInfoChanged') tabs.observe(params.targetInfo);
    });
    cleanup.push(unlisten);
    await cdp.send('Target.setDiscoverTargets', { discover: true });
  }
  await discoverPages();
  let watchingConnection = cdp;
  const checkPages = async ownedId => tabs.check(await listPages(), ownedId, url.origin);
  function line(result) {
    const json = JSON.stringify({ ...result, viewport: dimensions.selected });
    appendFileSync(resolve(out, 'results.jsonl'), json + '\n');
    console.log(json);
  }
  for (let load = 1; load <= loads; load++) {
    signal.throwIfAborted();
    attempted = load;
    const trace = resolve(out, `load-${String(load).padStart(2, '0')}.json.gz`);
    let gap;
    try {
      await checkPages();
      gap = await withOwnedTarget(cdp, url.origin, async (id, targetId) => {
        tabs.claim(targetId);
        const send = (method, params) => {
          signal.throwIfAborted();
          tabs.assertUnchanged();
          return cdp.send(method, params, id);
        };
        const ev = async expression => {
          const value = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
          if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description ?? value.exceptionDetails.text);
          return value.result.value;
        };
        const until = async (what, expression, ms = 90000) => {
          const end = Date.now() + ms;
          do {
            if (await ev(expression)) return;
            await sleep(100, undefined, { signal });
          } while (Date.now() < end);
          throw Error(`Timed out waiting for ${what}`);
        };
        const checkViewport = async () => dimensions.check(await ev('[innerWidth, innerHeight, devicePixelRatio]'));
        for (const domain of ['Runtime', 'Page', 'Network']) await send(domain + '.enable');
        if (values.headless) {
          const { width, height, dpr } = dimensions.selected;
          await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
        }
        await ev(`new Promise(done => {
          const meta = document.createElement('meta');
          meta.name = 'viewport';
          meta.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
          document.head.append(meta);
          setTimeout(done, 150);
        })`);
        await checkViewport();
        await send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await send('Network.emulateNetworkConditions', {
          offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
        });
        await send('Network.setCacheDisabled', { cacheDisabled: true });
        await send('Network.setBypassServiceWorker', { bypass: true });
        const finish = await record(cdp, trace);
        try {
          const nav = await send('Page.navigate', { url: url.href });
          if (nav.errorText) throw Error(`Navigation failed: ${nav.errorText}`);
          await until('South page', `location.href === ${JSON.stringify(url.href)} && !!document.body`, 15000);
          await checkViewport();
          await checkPages(targetId);
          await until('City', '!!window.__cityDev && !!window.__studyCity?.follow && !!window.strip?.ready', 120000);
          await ev(`(${probe})(false); true`);
          await exercise('south', send, ev, until, false, () => ev('q.begin(); true'));
          await ev('q.stop(); true');
          await checkViewport();
          await checkPages(targetId);
          return secondBuildGap(await ev('q.result()'));
        } finally { await finish(); }
      }, replacement => {
        cdp.close();
        cdp = replacement;
      });
      if (cdp !== watchingConnection) {
        await discoverPages();
        watchingConnection = cdp;
      }
      await checkPages();
    } catch (error) {
      const saved = existsSync(trace) ? trace : existsSync(trace + '.partial') ? trace + '.partial' : null;
      line({ load, gapMs: null, z: null, phase: null, build: null, trace: saved, error: error.message });
      throw error;
    }
    valid++;
    line({ load, ...gap, trace });
    if (gap.hit) { found = load; break; }
  }
} catch (error) {
  failure = error.message;
} finally {
  const cleanupErrors = [];
  for (const undo of cleanup.reverse()) {
    try { await undo(); }
    catch (error) { cleanupErrors.push(error.message); }
  }
  if (signal.aborted) failure ??= signal.reason.message;
  console.log(JSON.stringify({
    summary: failure || cleanupErrors.length ? 'error' : found ? 'captured' : 'no qualifying gap',
    attempted, valid, firstHit: found ?? null, out: out ?? null, viewport: dimensions?.selected ?? null,
    startupTabs: startupTabs ?? null, error: failure ?? null, cleanupErrors,
  }));
  process.exitCode = exitSignal === 'SIGINT' ? 130 : exitSignal === 'SIGTERM' ? 143 : failure || cleanupErrors.length ? 1 : 0;
  process.off('SIGINT', stop);
  process.off('SIGTERM', stop);
}
