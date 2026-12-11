#!/usr/bin/env node
// Mount profiling runs with a CPU profile (branch mount-profile only).
//   node tools/mount-profile/run.mjs --mode studio|android --dist DIR --port N --output F.jsonl
//        [--profile DIR] [--cpu 6] [--adb PATH] [--serial S] URL...
// Same collector and JSONL shape as tools/device-gate.mjs. studio: a private headless Chrome at the
// A16's canvas, CPU throttled. android: the phone's Chrome over adb (used for --profile runs).
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs, promisify } from 'node:util';
import { collector, summarize } from '../device-gate.mjs';

const { values: v, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: 'string', default: 'studio' }, dist: { type: 'string' }, port: { type: 'string', default: '5420' },
    output: { type: 'string' }, profile: { type: 'string' }, cpu: { type: 'string', default: '6' },
    adb: { type: 'string', default: 'adb' }, serial: { type: 'string' }, timeout: { type: 'string', default: '600' },
  },
});
if (!v.dist || !v.output || !positionals.length) throw Error('need --dist, --output and URL arguments');
const android = v.mode === 'android';
const port = Number(v.port);
const execute = promisify(execFile);
const adb = (...args) => execute(v.adb, [...(v.serial ? ['-s', v.serial] : []), ...args], { timeout: 15_000 });

let current;
const server = await collector(v.dist, data => {
  if (current?.runId !== data.runId) return false;
  current.data = data;
  if (data.result) current.finish();
  return true;
});
await new Promise((done, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', done); });

async function connect(wsUrl) {
  const socket = new WebSocket(wsUrl);
  await new Promise((done, fail) => { socket.addEventListener('open', done, { once: true }); socket.addEventListener('error', () => fail(Error('CDP socket failed')), { once: true }); });
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    pending.get(m.id)?.(m);
    pending.delete(m.id);
  });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    const n = ++id;
    const timer = setTimeout(() => fail(Error(`${method} timed out`)), 120_000);
    pending.set(n, m => { clearTimeout(timer); m.error ? fail(Error(`${method}: ${m.error.message}`)) : done(m.result); });
    socket.send(JSON.stringify({ id: n, method, params, sessionId }));
  });
  return { send, close: () => socket.close() };
}

// Just after Chrome starts, adb accepts the connection and drops it: ask until the socket is up.
async function devtoolsVersion(devtoolsPort) {
  const deadline = Date.now() + 15_000;
  for (;;) {
    try {
      return await (await fetch(`http://127.0.0.1:${devtoolsPort}/json/version`, { signal: AbortSignal.timeout(2000) })).json();
    } catch (error) {
      if (Date.now() >= deadline) throw error;
      await sleep(500);
    }
  }
}

let reversed = false, forwarded;
const cleanup = async () => {
  server.close();
  if (reversed) await adb('reverse', '--remove', `tcp:${port}`).catch(() => {});
  if (forwarded) await adb('forward', '--remove', `tcp:${forwarded}`).catch(() => {});
};
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => void cleanup().then(() => process.exit(1)));

try {
  if (android) {
    await adb('reverse', '--no-rebind', `tcp:${port}`, `tcp:${port}`);
    reversed = true;
    await adb('shell', 'am start -W -S -a android.intent.action.VIEW -d about:blank com.android.chrome');
    forwarded = (await adb('forward', 'tcp:0', 'localabstract:chrome_devtools_remote')).stdout.trim();
  }
  if (v.profile) await mkdir(v.profile, { recursive: true });
  let index = 0;
  for (const input of positionals) {
    const url = new URL(input, `http://127.0.0.1:${port}`);
    const runId = randomUUID();
    url.searchParams.set('device-run', runId);
    let browser, cdp, targetId;
    try {
      if (android) {
        const info = await devtoolsVersion(forwarded);
        const ws = new URL(info.webSocketDebuggerUrl ?? `ws://127.0.0.1/devtools/browser`);
        ws.host = `127.0.0.1:${forwarded}`;
        cdp = await connect(String(ws));
      } else {
        const { launchChrome } = await import('../../scripts/chrome-cdp.mjs');
        browser = await launchChrome('mount-profile-chrome-', ['--headless=new', '--enable-precise-memory-info', '--ignore-gpu-blocklist']);
        const info = await devtoolsVersion(browser.port);
        cdp = await connect(info.webSocketDebuggerUrl);
      }
      ({ targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' }));
      const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
      await cdp.send('Target.activateTarget', { targetId });
      await cdp.send('Page.enable', {}, sessionId);
      await cdp.send('Performance.enable', {}, sessionId);
      if (!android) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 384, height: 692, deviceScaleFactor: 1, mobile: true }, sessionId);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(v.cpu) }, sessionId);
      }
      if (v.profile) {
        await cdp.send('Profiler.enable', {}, sessionId);
        await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }, sessionId);
        await cdp.send('Profiler.start', {}, sessionId);
      }
      let finish;
      const done = new Promise(r => { finish = r; });
      current = { runId, finish };
      console.error(url.href);
      await cdp.send('Page.navigate', { url: url.href }, sessionId);
      const timer = setTimeout(finish, Number(v.timeout) * 1000);
      await done;
      clearTimeout(timer);
      let cpuprofile;
      if (v.profile) {
        const { profile } = await cdp.send('Profiler.stop', {}, sessionId);
        const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics', {}, sessionId)).metrics.map(m => [m.name, m.value]));
        // Profile timestamps (µs) and NavigationStart (s) share Chrome's monotonic clock.
        profile.navigationStartUs = metrics.NavigationStart * 1e6;
        cpuprofile = resolve(join(v.profile, `${index}-${runId.slice(0, 8)}.cpuprofile`));
        await writeFile(cpuprofile, JSON.stringify(profile));
      }
      const summary = summarize(runId, current.data);
      console.log(summary);
      await appendFile(v.output, JSON.stringify({ ...JSON.parse(summary), requestedUrl: url.href, data: current.data, cpuprofile, mode: v.mode }) + '\n');
      if (!current.data?.result) process.exitCode = 1;
    } finally {
      current = undefined;
      if (targetId) await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
      cdp?.close();
      await browser?.close();
    }
    index++;
    if (android) await sleep(3000);
  }
} finally {
  await cleanup();
}
