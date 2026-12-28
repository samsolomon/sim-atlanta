import { execFileSync, spawn } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdtemp, open, readFile, rename, rm, stat } from 'node:fs/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.map': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png',
};

export async function serve(site, port, cleanup) {
  const root = resolve(site);
  if (!(await stat(join(root, 'index.html'))).isFile()) throw Error('Missing trace kit index.html');
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
      if (!file.startsWith(root + sep)) return res.writeHead(403).end();
      const info = await stat(file);
      if (!info.isFile()) return res.writeHead(404).end();
      res.writeHead(200, {
        'Content-Type': mime[extname(file)] ?? 'application/octet-stream',
        'Content-Length': info.size, 'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') return res.end();
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  cleanup.push(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });
  return server.address().port;
}

export function phone(sitePort, cleanup) {
  const sdkAdb = join(homedir(), 'Library/Android/sdk/platform-tools/adb');
  const adb = process.env.ADB ?? (existsSync(sdkAdb) ? sdkAdb : 'adb');
  const run = (...args) => execFileSync(adb, args, {
    // Let the command return its mapping receipt even when Ctrl-C reaches the runner.
    detached: true, encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  const serial = process.env.ANDROID_SERIAL || run('-d', 'get-serialno');
  const device = (...args) => run('-s', serial, ...args);
  const settings = (...args) => device('shell', 'settings', ...args);
  for (const [key, value] of [['accelerometer_rotation', '0'], ['user_rotation', '0']]) {
    const original = settings('get', 'system', key);
    if (!/^(?:[0-3]|null)$/.test(original)) throw Error(`Unexpected Android setting ${key}`);
    if (original === value) continue;
    cleanup.push(() => original === 'null' ? settings('delete', 'system', key) : settings('put', 'system', key, original));
    settings('put', 'system', key, value);
  }
  if (sitePort !== undefined) {
    const socket = `tcp:${sitePort}`;
    device('reverse', '--no-rebind', socket, socket);
    cleanup.push(() => {
      const mappings = device('reverse', '--list').split('\n').map(line => line.trim().split(/\s+/));
      if (mappings.some(([, remote, local]) => remote === socket && local === socket))
        device('reverse', '--remove', socket);
    });
  }
  const chromeSocket = 'localabstract:chrome_devtools_remote';
  const port = Number(device('forward', '--no-rebind', 'tcp:0', chromeSocket));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('ADB did not return a CDP port');
  cleanup.push(() => {
    const local = `tcp:${port}`;
    const mappings = device('forward', '--list').split('\n').map(line => line.trim().split(/\s+/));
    if (mappings.some(([id, from, to]) => id === serial && from === local && to === chromeSocket))
      device('forward', '--remove', local);
  });
  device('shell', 'am', 'start', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER',
    'com.android.chrome/com.google.android.apps.chrome.Main');
  return port;
}

export async function headless(cleanup, signal) {
  const profile = await mkdtemp(join(tmpdir(), 'r16-trace-chrome-'));
  cleanup.push(() => rm(profile, { recursive: true }));
  const binary = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const chrome = spawn(binary, [
    '--headless=new', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--no-first-run',
    '--no-default-browser-check', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, 'about:blank',
  ], { detached: true, stdio: 'ignore' });
  let launchError;
  chrome.on('error', error => { launchError = error; });
  const closed = new Promise(done => chrome.once('close', done));
  cleanup.push(async () => {
    if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
      chrome.kill('SIGTERM');
      await Promise.race([closed, sleep(3000, undefined, { ref: false })]);
      if (chrome.exitCode === null && chrome.signalCode === null) chrome.kill('SIGKILL');
    }
    await closed;
  });
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    if (launchError) throw launchError;
    if (chrome.exitCode !== null || chrome.signalCode !== null) throw Error('Headless Chrome exited during startup');
    const port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    });
    if (Number(port.split('\n')[0])) return Number(port.split('\n')[0]);
    await sleep(100, undefined, { signal });
  }
  throw Error('Headless Chrome did not publish its CDP port');
}

// DevTools Performance records renderer tasks and JS samples. Include GPU service and compositor
// activity, User Timing, and frame attribution. Omit screenshots and optional metrics collection.
const categories = [
  '-*', 'blink.console', 'blink.user_timing', 'loading', 'navigation', 'rail', 'toplevel',
  'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-devtools.timeline.stack', 'disabled-by-default-devtools.target-rundown',
  'disabled-by-default-devtools.v8-source-rundown', 'disabled-by-default-devtools.v8-source-rundown-sources',
  'v8', 'v8.execute', 'disabled-by-default-v8.cpu_profiler', 'gpu', 'disabled-by-default-gpu.service', 'viz',
];

export async function record(cdp, path) {
  const complete = Promise.withResolvers();
  const unlisten = cdp.listen(message => {
    if (message.method === 'Tracing.tracingComplete') complete.resolve(message.params);
  });
  try {
    await cdp.send('Tracing.start', {
      categories: categories.join(','), transferMode: 'ReturnAsStream', streamFormat: 'json', streamCompression: 'gzip',
    });
  } catch (error) {
    unlisten();
    throw error;
  }
  return async () => {
    try {
      await cdp.send('Tracing.end');
      const { stream, dataLossOccurred } = await Promise.race([complete.promise, sleep(30000, undefined, { ref: false }).then(() => {
        throw Error('Trace did not finish flushing');
      })]);
      if (!stream) throw Error('Chrome returned no trace stream');
      try {
        const file = await open(path + '.partial', 'wx');
        try {
          for (;;) {
            const { data, base64Encoded, eof } = await cdp.send('IO.read', { handle: stream, size: 65536 });
            if (data) await file.writeFile(Buffer.from(data, base64Encoded ? 'base64' : 'utf8'));
            if (eof) break;
          }
        } finally { await file.close(); }
        await rename(path + '.partial', path);
      } finally { await cdp.send('IO.close', { handle: stream }); }
      if (dataLossOccurred) throw Error('Chrome reported dropped trace events');
    } finally { unlisten(); }
  };
}
