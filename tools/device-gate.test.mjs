import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { collector, summarize } from './device-gate.mjs';

const source = await readFile(new URL('./device-gate/sha.js', import.meta.url), 'utf8');

test('HTTP SHA-256 matches known empty, one-block and multi-block vectors', async () => {
  const crypto = {};
  runInNewContext(source, { crypto });
  for (const [input, expected] of [
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'],
    ['a'.repeat(1_000_000), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'],
  ]) {
    const bytes = new TextEncoder().encode(`x${input}y`);
    const view = new DataView(bytes.buffer, 1, input.length);
    assert.equal(Buffer.from(await crypto.subtle.digest({ name: 'sha-256' }, view)).toString('hex'), expected);
  }
  const subtle = { digest: () => 'native' };
  const secureCrypto = { subtle };
  runInNewContext(source, { crypto: secureCrypto });
  assert.equal(secureCrypto.subtle, subtle);
});

test('summary places each gap in its starting phase and keeps three worst per phase', () => {
  const phases = [{ name: 'city:open', ms: 100 }, { name: 'ready', ms: 500 }];
  const record = {
    result: { fps10s: { fps: 18 }, summary: { readyMs: 500 } },
    trail: { phases },
    gaps: [[0, 120], [125, 250], [499, 460], [500, 100], [610, 550], [1200, 110], [1310, 115]],
  };
  assert.deepEqual(JSON.parse(summarize('abc', record)), {
    run: 'abc', status: 'result', fps: 18, readyMs: 500,
    trail: [['city:open', 100], ['ready', 500]],
    worstGapsMs: { navigation: [120], 'city:open': [460, 250], ready: [550, 115, 110] },
  });
  const timeout = JSON.parse(summarize('abc', { trail: { phases } }));
  assert.equal(timeout.status, 'timeout');
  assert.equal(timeout.fps, null);
  assert.equal(timeout.readyMs, 500);
});

test('collector serves dist, injects before the app and validates incoming reports', async t => {
  const dist = await mkdtemp(join(tmpdir(), 'device-gate-test-'));
  const html = '<html><head><script type="module" src="/assets.js"></script></head></html>';
  await writeFile(join(dist, 'index.html'), html);
  await writeFile(join(dist, 'assets.js'), 'console.log("app")');
  const reports = [];
  const server = await collector(dist, report => {
    if (report.runId !== 'active') return false;
    reports.push(report);
    return true;
  });
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await rm(dist, { recursive: true, force: true });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal(await (await fetch(base)).text(), html);
  const injected = await (await fetch(base + '/?device-run=active')).text();
  assert.match(injected, /<head><script>/);
  assert.ok(injected.indexOf('globalThis.crypto') < injected.indexOf('src="/assets.js"'));
  assert.equal((await fetch(base + '/assets.js')).headers.get('content-type'), 'text/javascript; charset=utf-8');
  const post = data => fetch(base + '/__result', { method: 'POST', body: JSON.stringify(data) });
  assert.equal((await post({ result: {} })).status, 400);
  assert.equal((await post({ runId: 'other', trail: { phases: [] }, gaps: [] })).status, 404);
  const terminal = { runId: 'active', result: { phases: [], summary: {} }, gaps: [] };
  assert.equal((await post(terminal)).status, 204);
  assert.deepEqual(reports, [terminal]);
});

test('manual mode prints one URL at a time and writes one summary per run', async t => {
  const dist = await mkdtemp(join(tmpdir(), 'device-gate-cli-test-'));
  await writeFile(join(dist, 'index.html'), '<html><head></head></html>');
  const report = join(dist, 'results.jsonl');
  const script = fileURLToPath(new URL('./device-gate.mjs', import.meta.url));
  const child = spawn(process.execPath, [script, '--dist', dist, '--port', '0',
    '--timeout', '3', '--output', report, '/?q=low', '/?q=high&perf=silent']);
  const closed = once(child, 'close');
  const runs = createInterface({ input: child.stderr })[Symbol.asyncIterator]();
  const summaries = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.kill();
    await closed;
    await rm(dist, { recursive: true, force: true });
  });
  for (const [quality, perf] of [['low', 'run'], ['high', 'silent']]) {
    const url = new URL((await runs.next()).value);
    assert.equal(url.searchParams.get('q'), quality);
    assert.equal(url.searchParams.get('perf'), perf);
    const runId = url.searchParams.get('device-run');
    const response = await fetch(new URL('/__result', url), {
      method: 'POST',
      body: JSON.stringify({ runId, result: { summary: { fps: 24 }, phases: [] }, gaps: [] }),
    });
    assert.equal(response.status, 204);
    assert.equal(JSON.parse((await summaries.next()).value).run, runId);
  }
  assert.deepEqual(await closed, [0, null]);
  assert.equal((await summaries.next()).done, true);
  assert.equal((await readFile(report, 'utf8')).trim().split('\n').length, 2);
});

for (const scenario of ['result', 'launch-error', 'timeout', 'SIGINT', 'SIGTERM', 'external redirect',
  'cleanup failure with trail', 'cleanup failure with result', 'reconnect',
  'lingers after retry', 'gone after retry', 'empty URL orphan',
  'HTTP listing 500', 'HTTP listing disconnected', 'HTTP listing timed out', 'last listing timed out']) {
  test(`Android handles ${scenario} and releases its adb mappings`, { timeout: 8000 }, async t => {
    const dist = await mkdtemp(join(tmpdir(), 'device-gate-adb-test-'));
    t.after(() => rm(dist, { recursive: true, force: true }));
    await writeFile(join(dist, 'index.html'), '<html><head></head></html>');
    const log = join(dist, 'adb.log');
    const output = join(dist, 'results.jsonl');
    const driver = join(dist, 'driver.mjs');
    const adb = join(dist, 'adb');
    const gate = new URL('./device-gate.mjs', import.meta.url).href;
    await writeFile(driver, `
import { main } from ${JSON.stringify(gate)};
let connections = 0;
function connect(port) {
  const connection = ++connections;
  let closed = false;
  return {
    close() { closed = true; },
    reconnect: () => connect(port),
    async listPages(timeout) {
      const response = await fetch('http://127.0.0.1:' + port + '/json/list', {
        signal: AbortSignal.timeout(timeout),
      });
      if (!response.ok) throw Error('/json/list returned HTTP ' + response.status);
      return response.json();
    },
    async send(method, params, sessionId) {
      if (closed) throw Error('CDP disconnected');
      const response = await fetch('http://127.0.0.1:' + port, {
        method: 'POST', body: JSON.stringify({ method, params, sessionId, connection }),
      });
      if (!response.ok) throw Error(await response.text());
      return response.json();
    },
  };
}
await main(process.argv.slice(2), connect).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
`);
    const initial = [
      { targetId: 'pre-existing-blank', type: 'page', url: 'about:blank' },
      { targetId: 'pre-existing-empty', type: 'page', url: '' },
      { targetId: 'foreign-local', type: 'page', url: 'http://localhost:5306/' },
      { targetId: 'foreign-external', type: 'page', url: 'https://example.com' },
    ];
    const targets = new Map(initial.map(target => [target.targetId, target]));
    const closedTargets = [];
    const errors = [];
    const cleanupFails = scenario.startsWith('cleanup failure');
    const retriesClose = ['lingers after retry', 'gone after retry', 'last listing timed out'].includes(scenario);
    const listingFails = scenario.startsWith('HTTP listing');
    const postsResult = scenario === 'result' || cleanupFails || scenario === 'reconnect' ||
      retriesClose || listingFails || scenario === 'empty URL orphan';
    const phases = [{ name: 'ready', ms: 100 }];
    let created = 0;
    let disconnected;
    let staleListing;
    let pollsAfterClose = 0;
    let cdpChecksAfterClose = 0;
    let marker;
    let child;
    const endpoint = createServer(async (request, response) => {
      const reply = value => response.end(JSON.stringify(value));
      try {
        if (request.url === '/json/list') {
          if (scenario === 'HTTP listing 500') return response.writeHead(500).end();
          if (scenario === 'HTTP listing disconnected') return request.socket.destroy();
          if (scenario === 'HTTP listing timed out') return;
          if (scenario === 'last listing timed out' && closedTargets.length && ++pollsAfterClose === 2) return;
          return reply([...targets.values(), ...(staleListing ? [staleListing] : [])]
            .map(page => page.targetId === 'orphan' ? { ...page, url: marker } : page));
        }
        assert.equal(request.method, 'POST');
        assert.equal(request.url, '/');
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const { method, params, sessionId, connection } = JSON.parse(Buffer.concat(chunks));
        if (connection === disconnected) return response.writeHead(500).end('CDP disconnected');
        const activeId = () => `created-${created}`;
        switch (method) {
          case 'Target.createTarget':
            created++;
            assert.match(params.url, /^about:blank#device-gate-[\w-]+$/);
            marker = params.url;
            targets.set(activeId(), { targetId: activeId(), type: 'page', url: params.url });
            if (scenario === 'empty URL orphan') targets.set('orphan', { targetId: 'orphan', type: 'page', url: '' });
            return reply({ targetId: activeId() });
          case 'Target.attachToTarget':
            assert.equal(params.targetId, activeId());
            return reply({ sessionId: 'session' });
          case 'Target.activateTarget':
            assert.equal(params.targetId, activeId());
            return reply({});
          case 'Target.getTargets':
            if (cleanupFails) return response.writeHead(500).end('CDP unavailable');
            if (closedTargets.length) cdpChecksAfterClose++;
            return reply({ targetInfos: [...targets.values()] });
          case 'Target.closeTarget':
            closedTargets.push(params.targetId);
            pollsAfterClose = 0;
            if (retriesClose) {
              if (closedTargets.length === 1) {
                staleListing = targets.get(params.targetId);
                targets.delete(params.targetId);
              } else if (scenario === 'gone after retry') {
                staleListing = undefined;
              }
              return reply({ success: true });
            }
            return reply({ success: targets.delete(params.targetId) });
          case 'Page.navigate': {
            assert.equal(sessionId, 'session');
            const url = new URL(params.url);
            assert.equal(url.hostname, '127.0.0.1');
            assert.equal(url.searchParams.get('q'), 'low');
            const target = targets.get(activeId());
            if (scenario === 'launch-error') return response.writeHead(500).end('navigation failed');
            target.url = scenario === 'external redirect' ? 'https://example.org' : url.href;
            if (postsResult) {
              const payload = scenario === 'cleanup failure with trail' ? { trail: { phases } }
                : { result: { summary: { fps: 24 }, phases } };
              const report = { runId: url.searchParams.get('device-run'), ...payload, gaps: [] };
              const posted = await fetch(new URL('/__result', url), { method: 'POST', body: JSON.stringify(report) });
              assert.equal(posted.status, 204);
            }
            if (scenario === 'reconnect' && created === 1) disconnected = connection;
            if (scenario.startsWith('SIG')) child.kill(scenario);
            return reply({});
          }
          default: throw Error(`Unexpected CDP method ${method}`);
        }
      } catch (error) {
        errors.push(error);
        response.writeHead(500).end(error.message);
      }
    });
    endpoint.listen(0, '127.0.0.1');
    await once(endpoint, 'listening');
    t.after(() => { endpoint.close(); endpoint.closeAllConnections(); });
    const cdpPort = endpoint.address().port;
    await writeFile(adb, `#!/usr/bin/env node
const { appendFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(log)}, JSON.stringify(args) + '\\n');
if (args[2] === 'forward' && args[3] === 'tcp:0') console.log(${cdpPort});
`, { mode: 0o700 });
    const urls = scenario === 'reconnect' || cleanupFails ? ['/?q=low', '/?q=low'] : ['/?q=low'];
    child = spawn(process.execPath, [driver, '--dist', dist, '--mode', 'android', '--adb', adb,
      '--serial', 'example', '--port', '0', '--timeout', '0.1', '--output', output, ...urls]);
    const closed = once(child, 'close');
    t.after(() => { child.kill(); return closed; });
    let stderr = '';
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    const lines = createInterface({ input: child.stdout });
    const summaries = [];
    for await (const line of lines) summaries.push(JSON.parse(line));
    const status = scenario.startsWith('SIG') ? 'interrupted' :
      scenario === 'external redirect' || scenario === 'cleanup failure with trail' ? 'timeout' :
      postsResult ? 'result' : scenario;
    assert.deepEqual(summaries.map(summary => summary.status),
      scenario === 'reconnect' ? ['result', 'result'] : [status]);
    const code = { result: 0, reconnect: 0, 'gone after retry': 0, 'empty URL orphan': 0,
      SIGINT: 130, SIGTERM: 143 }[scenario] ?? 1;
    assert.deepEqual(await closed, [code, null]);
    const rows = (await readFile(output, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
    assert.equal(rows.length, summaries.length);
    if (cleanupFails) {
      assert.match(stderr, /Run data was kept in stdout and the JSONL output/);
      assert.match(rows[0].cleanupError, /CDP unavailable/);
      assert.deepEqual(summaries[0].trail, [['ready', 100]]);
      assert.deepEqual(rows[0].data.result ?? rows[0].data.trail,
        scenario === 'cleanup failure with result' ? { summary: { fps: 24 }, phases } : { phases });
    }
    if (['lingers after retry', 'last listing timed out'].includes(scenario)) {
      assert.match(rows[0].cleanupError, /Targets still listed after retry: created-1/);
    }
    if (listingFails) {
      assert.match(rows[0].cleanupError, /Could not check \/json\/list/);
      assert.ok(cdpChecksAfterClose > 0, 'verified the close using CDP');
    }
    assert.deepEqual(errors, []);
    const expectedCloses = retriesClose ? ['created-1', 'created-1']
      : scenario === 'empty URL orphan' ? ['created-1', 'orphan']
      : scenario === 'reconnect' ? ['created-1', 'created-2']
      : cleanupFails || scenario === 'external redirect' ? [] : ['created-1'];
    assert.deepEqual(closedTargets, expectedCloses);
    assert.deepEqual([...targets.values()].slice(0, initial.length), initial);
    assert.equal(targets.size, initial.length + (expectedCloses.length ? 0 : 1));
    if (scenario === 'external redirect') assert.equal(targets.get('created-1').url, 'https://example.org');
    const commands = (await readFile(log, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
    const reversePort = commands[0][4];
    assert.match(reversePort, /^tcp:\d+$/);
    assert.deepEqual(commands, [
      ['-s', 'example', 'reverse', '--no-rebind', reversePort, reversePort],
      ['-s', 'example', 'forward', 'tcp:0', 'localabstract:chrome_devtools_remote'],
      ['-s', 'example', 'forward', '--remove', `tcp:${cdpPort}`],
      ['-s', 'example', 'reverse', '--remove', reversePort],
    ]);
  });
}
