#!/usr/bin/env node
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { appendFile, readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

import { connectCdp, TargetCleanupError, withOwnedTarget } from './device-gate/a16-cdp.mjs';

const execute = promisify(execFile);

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

export function summarize(runId, data = {}, failure = 'timeout') {
  const { result, trail, gaps = [] } = data;
  const phases = result?.phases ?? trail?.phases ?? [];
  const worst = new Map();
  for (const [start, duration] of gaps) {
    const phase = phases.findLast(p => p.ms <= start)?.name ?? 'navigation';
    const top = worst.get(phase) ?? [];
    top.push(Math.round(duration));
    worst.set(phase, top.sort((a, b) => b - a).slice(0, 3));
  }
  return JSON.stringify({
    run: runId,
    status: result ? 'result' : failure,
    fps: result?.summary?.fps ?? result?.fps10s?.fps ?? null,
    readyMs: result?.summary?.readyMs ?? phases.find(p => p.name === 'ready')?.ms ?? null,
    trail: phases.map(({ name, ms }) => [name, ms]),
    worstGapsMs: Object.fromEntries(worst),
  });
}

function validReport(data) {
  if (typeof data?.runId !== 'string' || !Array.isArray(data.gaps)) return false;
  if (!data.gaps.every(g => Array.isArray(g) && g.length === 2 && g.every(Number.isFinite))) return false;
  function validPhases(phases) {
    return Array.isArray(phases) && phases.every(p => typeof p?.name === 'string' && Number.isFinite(p.ms));
  }
  if (data.trail && !validPhases(data.trail.phases)) return false;
  if (data.result && (!data.result.summary || !validPhases(data.result.phases))) return false;
  return Boolean(data.trail || data.result);
}

export async function collector(directory, accept, scriptForRun = () => '') {
  const root = await realpath(directory);
  const [sha, collect] = await Promise.all(['sha.js', 'collect.js'].map(name =>
    readFile(new URL(`./device-gate/${name}`, import.meta.url), 'utf8')));
  const injection = `<script>${sha}</script><script>${collect}</script>`;
  return createServer({ requestTimeout: 30_000 }, async (request, response) => {
    const end = code => response.writeHead(code).end();
    response.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method === 'POST' && url.pathname === '/__result') {
        const chunks = [];
        let size = 0;
        for await (const chunk of request) {
          size += chunk.length;
          if (size <= 1024 * 1024) chunks.push(chunk);
        }
        if (size > 1024 * 1024) return end(413);
        let data;
        try { data = JSON.parse(Buffer.concat(chunks)); } catch { return end(400); }
        if (!validReport(data)) return end(400);
        return end(accept(data) ? 204 : 404);
      }
      if (!['GET', 'HEAD'].includes(request.method)) return end(405);

      let pathname;
      try { pathname = decodeURIComponent(url.pathname); } catch { return end(400); }
      if (pathname.endsWith('/')) pathname += 'index.html';
      const path = await realpath(resolve(root, `.${pathname}`));
      if (!path.startsWith(root + sep)) return end(404);
      const info = await stat(path);
      if (!info.isFile()) return end(404);
      const extension = extname(path);
      response.setHeader('Content-Type', mime[extension] ?? 'application/octet-stream');
      if (extension === '.html' && url.searchParams.has('device-run')) {
        const source = await readFile(path, 'utf8');
        const script = scriptForRun(url.searchParams.get('device-run'));
        const html = source.replace(/<head\b[^>]*>/i, head => head + injection + script);
        response.setHeader('Content-Length', Buffer.byteLength(html));
        return response.end(request.method === 'HEAD' ? undefined : html);
      }
      response.setHeader('Content-Length', info.size);
      if (request.method === 'HEAD') return response.end();
      const stream = createReadStream(path);
      stream.on('error', error => response.destroy(error));
      response.on('close', () => stream.destroy());
      stream.pipe(response);
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return end(404);
      console.error(error);
      end(500);
    }
  });
}

function runUrl(origin, input) {
  const url = new URL(input, origin);
  if (url.origin !== origin) throw new Error(`URL must belong to ${origin}: ${input}`);
  if (!['run', 'silent'].includes(url.searchParams.get('perf'))) url.searchParams.set('perf', 'run');
  const runId = randomUUID();
  url.searchParams.set('device-run', runId);
  return { url, runId };
}

export async function main(args = process.argv.slice(2), connect = connectCdp) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      mode: { type: 'string', default: 'manual' },
      bind: { type: 'string', default: '127.0.0.1' },
      port: { type: 'string', default: '5306' },
      host: { type: 'string', default: '127.0.0.1' },
      dist: { type: 'string', default: 'web/dist' },
      timeout: { type: 'string', default: '600' },
      adb: { type: 'string', default: 'adb' },
      serial: { type: 'string' },
      output: { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log('Usage: node tools/device-gate.mjs [--mode android|manual] [--dist DIR] [--bind IP] [--host PHONE_VISIBLE_IP] [--port PORT] [--timeout SECONDS] [--adb PATH] [--serial SERIAL] [--output JSONL] URL...');
    return;
  }
  const port = Number(values.port);
  const timeout = Number(values.timeout) * 1000;
  if (!Number.isInteger(port) || port < 0 || port > 65535 || !Number.isFinite(timeout) || timeout < 1 || timeout > 2147483647
    || !positionals.length || !['manual', 'android'].includes(values.mode)) {
    throw new Error('Supply URL arguments, a valid mode, TCP port and positive timeout. See --help.');
  }
  const android = values.mode === 'android';
  await stat(resolve(values.dist, 'index.html'));
  const adb = (...args) => execute(values.adb, [...(values.serial ? ['-s', values.serial] : []), ...args],
    { timeout: 15_000 });

  let current;
  const server = await collector(values.dist, data => {
    if (current?.runId !== data.runId) return false;
    if (!current.data?.result) current.data = data;
    if (data.result) current.finish();
    return true;
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(port, values.bind, done);
  });
  const actualPort = server.address().port;
  const socket = `tcp:${actualPort}`;

  let mapped = false;
  let forwardPort;
  let cdp;
  let interrupted;
  const stop = signal => {
    interrupted = signal;
    current?.finish();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    const origin = new URL(`http://${android ? '127.0.0.1' : values.host}:${actualPort}`).origin;
    const runs = positionals.map(input => runUrl(origin, input));
    if (android) {
      await adb('reverse', '--no-rebind', socket, socket);
      mapped = true;
      if (interrupted) return;
      const forwarded = await adb('forward', 'tcp:0', 'localabstract:chrome_devtools_remote');
      const port = Number(forwarded.stdout.trim());
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('adb did not return a CDP forwarding port');
      forwardPort = port;
      if (interrupted) return;
      cdp = await connect(forwardPort);
    }
    for (const run of runs) {
      if (interrupted) break;
      current = run;
      const completion = new Promise(done => { run.finish = done; });
      let timer;
      let launchError;
      let cleanupError;
      try {
        console.error(run.url.href);
        async function waitForReport() {
          timer = setTimeout(run.finish, timeout);
          await completion;
        }

        if (cdp) {
          await withOwnedTarget(cdp, origin, async sessionId => {
            if (interrupted) return;
            const navigation = await cdp.send('Page.navigate', { url: run.url.href }, sessionId);
            if (navigation.errorText) throw Error(navigation.errorText);
            await waitForReport();
          }, replacement => {
            cdp.close();
            cdp = replacement;
          });
        } else {
          await waitForReport();
        }
      } catch (error) {
        if (error instanceof TargetCleanupError) {
          cleanupError = error;
        } else {
          launchError = error.message;
          console.error(launchError);
        }
      } finally {
        clearTimeout(timer);
        current = undefined;
      }
      const failure = launchError ? 'launch-error' : interrupted ? 'interrupted' : 'timeout';
      const summary = summarize(run.runId, run.data, failure);
      console.log(summary);
      if (values.output) await appendFile(values.output, JSON.stringify({
        ...JSON.parse(summary), requestedUrl: run.url.href, data: run.data, launchError, cleanupError: cleanupError?.message,
      }) + '\n');
      if (cleanupError) {
        const destination = values.output ? 'stdout and the JSONL output' : 'stdout';
        throw new TargetCleanupError(`${cleanupError.message}. Run data was kept in ${destination}.`, { cause: cleanupError });
      }
      if (!run.data?.result) process.exitCode = 1;
    }
  } finally {
    try {
      cdp?.close();
      if (forwardPort) await adb('forward', '--remove', `tcp:${forwardPort}`);
    } finally {
      try {
        if (mapped) await adb('reverse', '--remove', socket);
      } finally {
        await new Promise(done => {
          server.close(done);
          server.closeAllConnections();
        });
        process.off('SIGINT', stop);
        process.off('SIGTERM', stop);
        if (interrupted) process.exitCode = interrupted === 'SIGINT' ? 130 : 143;
      }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
