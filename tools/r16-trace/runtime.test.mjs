import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { record } from './runtime.mjs';

test('records JS and GPU with the phone flush limit and 1 MiB reads', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'r16-record-test-'));
  t.after(() => rm(folder, { recursive: true }));
  const path = join(folder, 'load.json.gz');
  const calls = [];
  let listener;
  const chunks = [Buffer.from([31, 139]), Buffer.from([4, 5])];
  const cdp = {
    listen(fn) {
      listener = fn;
      return () => { listener = undefined; };
    },
    async send(method, params, session, timeout) {
      calls.push({ method, params, session, timeout });
      if (method === 'Tracing.end') listener({
        method: 'Tracing.tracingComplete', params: { stream: 'trace', dataLossOccurred: false },
      });
      if (method === 'IO.read') return {
        data: chunks.shift().toString('base64'), base64Encoded: true, eof: chunks.length === 0,
      };
    },
  };
  const finish = await record(cdp, path);
  await finish();
  const categories = calls[0].params.categories.split(',');
  assert.ok(categories.includes('disabled-by-default-v8.cpu_profiler') && categories.includes('gpu'));
  assert.ok(!categories.some(category => /v8-source-rundown|gpu\.service|screenshot/.test(category)));
  assert.equal(calls.find(call => call.method === 'Tracing.end').timeout, 240_000);
  assert.deepEqual(calls.filter(call => call.method === 'IO.read').map(call => call.params.size), [1048576, 1048576]);
  assert.deepEqual(await readFile(path), Buffer.from([31, 139, 4, 5]));
  assert.equal(listener, undefined);
});
