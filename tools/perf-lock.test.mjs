import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./perf-lock.py', import.meta.url));
// Byte-for-byte snapshot from git show 0307dce5e:tools/perf-lock.py for shallow CI checkouts.
const oldScript = fileURLToPath(new URL('./fixtures/perf-lock-0307dce5e.py', import.meta.url));
const python = 'python3';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'perf-lock-test-'));
  const lock = join(dir, 'perf.lock');
  const log = join(dir, 'runs');
  const processes = [];
  function launch(name, command, { timed = true, old = false } = {}) {
    const flags = timed && !old ? ['--timed'] : [];
    const child = spawn(python, [old ? oldScript : script, '--path', lock, 'run', '--name', name, ...flags, '--', ...command],
      { stdio: ['ignore', 'ignore', 'inherit'] });
    const done = once(child, 'exit');
    processes.push({ child, done });
    return { child, done };
  }
  function run(name, seconds = 0, options) {
    return launch(name, [python, '-c',
      'import sys,time; open(sys.argv[1], "a").write(sys.argv[2]+"\\n"); time.sleep(float(sys.argv[3]))',
      log, name, String(seconds)], options);
  }
  const untimed = (name, seconds) => run(name, seconds, { timed: false });
  const old = (name, seconds) => run(name, seconds, { old: true });
  t.after(async () => {
    for (const { child } of processes) child.kill();
    await Promise.all(processes.map(p => p.done));
    await rm(dir, { recursive: true, force: true });
  });
  function list() {
    return execFileSync(python, [script, '--path', lock, 'list'], { encoding: 'utf8' });
  }
  async function until(condition) {
    for (let attempt = 0; attempt < 120; attempt++) {
      if (await condition()) return;
      await sleep(25);
    }
    assert.fail(`condition was never met, queue status:\n${list()}`);
  }
  async function runs() {
    return (await readFile(log, 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return '';
    })).trim().split('\n').filter(Boolean);
  }
  return { lock, run, old, untimed, launch, list, until, runs };
}

test('queue lists arrival order with names and times and admits in that order', async t => {
  const { lock, run, list, until, runs } = await fixture(t);
  await mkdir(lock);
  await writeFile(join(lock, 'owner'), 'legacy agent since yesterday\n');
  const first = run('first', 0.8);
  await until(() => list().includes('Waiting: first'));
  const second = run('second');
  await until(() => list().includes('Waiting: second'));
  assert.match(list(), /^Holding: legacy agent since yesterday \[exclusive \(legacy\)\]\nWaiting: first since [^\n]+ \[timed\]\nWaiting: second since [^\n]+ \[timed\]\n$/);
  assert.deepEqual(await runs(), []);
  await rm(lock, { recursive: true });
  await until(() => list().includes('Holding: first since'));
  await assert.rejects(mkdir(lock), { code: 'EEXIST' });
  assert.deepEqual(await first.done, [0, null]);
  assert.deepEqual(await second.done, [0, null]);
  assert.deepEqual(await runs(), ['first', 'second']);
  assert.equal(list(), 'Holding: none\n');
});

test('a killed wrapper stops its command and the next waiter recovers the lock', async t => {
  const { run, list, until, runs } = await fixture(t);
  const holder = run('holder', 20);
  await until(async () => (await runs()).includes('holder'));
  holder.child.kill('SIGSTOP');
  const next = run('next');
  await until(() => list().includes('Waiting: next'));
  const last = run('last');
  await until(() => list().includes('Waiting: last'));
  assert.match(list(), /^Holding: holder since /);
  holder.child.kill('SIGKILL');
  assert.deepEqual(await holder.done, [null, 'SIGKILL']);
  assert.deepEqual(await next.done, [0, null]);
  assert.deepEqual(await last.done, [0, null]);
  assert.deepEqual(await runs(), ['holder', 'next', 'last']);
  assert.equal(list(), 'Holding: none\n');
});

test('dead waiters are pruned and an empty legacy lock stays held', async t => {
  const { lock, run, list, until, runs } = await fixture(t);
  await mkdir(lock);
  const dead = run('dead');
  await until(() => list().includes('Waiting: dead'));
  const live = run('live');
  await until(() => list().includes('Waiting: live'));
  dead.child.kill('SIGKILL');
  await dead.done;
  assert.match(list(), /^Holding: unknown legacy holder \[exclusive \(legacy\)\]\nWaiting: live since [^\n]+ \[timed\]\n$/);
  assert.deepEqual(await runs(), []);
  await rm(lock, { recursive: true });
  assert.deepEqual(await live.done, [0, null]);
  assert.deepEqual(await runs(), ['live']);
});

for (const [signal, status] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  test(`${signal} releases a holder`, async t => {
    const { run, list, until, runs } = await fixture(t);
    const holder = run('holder', 20);
    await until(async () => (await runs()).includes('holder'));
    holder.child.kill(signal);
    assert.deepEqual(await holder.done, [status, null]);
    assert.equal(list(), 'Holding: none\n');
  });
}

test('the guarded command cannot leak the lease to a detached process', async t => {
  const { lock, launch } = await fixture(t);
  const probe = `
import os
import sys

lease = os.stat(sys.argv[1])
for name in os.listdir("/dev/fd"):
    try:
        entry = os.fstat(int(name))
    except OSError:
        continue
    assert not os.path.samestat(entry, lease), "lease inherited by command"
`;
  const holder = launch('descriptor probe', [python, '-c', probe, join(lock, 'lease')]);
  assert.deepEqual(await holder.done, [0, null]);
});

test('three untimed holders can run, and a queued timed run takes priority over untimed waiters', async t => {
  const { lock, run, untimed, list, until, runs } = await fixture(t);
  const holders = [];
  for (const name of ['a', 'b', 'c']) {
    holders.push(untimed(name, 20));
    await until(async () => (await runs()).includes(name));
  }
  const next = untimed('d', 20);
  await until(() => list().includes('Waiting: d since'));
  const last = untimed('e');
  await until(() => list().includes('Waiting: e since'));
  assert.equal(list().match(/^Holding: .* \[untimed\]$/gm)?.length, 3);
  assert.deepEqual(await runs(), ['a', 'b', 'c']);
  await assert.rejects(mkdir(lock), { code: 'EEXIST' });
  holders[2].child.kill();
  await until(async () => (await runs()).includes('d'));
  assert.deepEqual(await runs(), ['a', 'b', 'c', 'd']);
  assert.match(list(), /^Waiting: e since /m);
  const exclusive = run('timed', 20);
  await until(() => list().includes('Waiting: timed since'));
  for (const holder of holders.slice(0, 2)) holder.child.kill();
  await Promise.all(holders.slice(0, 2).map(holder => holder.done));
  assert.deepEqual(await runs(), ['a', 'b', 'c', 'd']);
  assert.match(list(), /^Holding: d since .* \[untimed\]/);
  next.child.kill();
  await until(async () => (await runs()).includes('timed'));
  assert.deepEqual(await runs(), ['a', 'b', 'c', 'd', 'timed']);
  assert.match(list(), /^Holding: timed since .* \[timed\]/);
  exclusive.child.kill();
  assert.deepEqual(await last.done, [0, null]);
  assert.deepEqual(await runs(), ['a', 'b', 'c', 'd', 'timed', 'e']);
});

test('a shared holder can die without releasing the anchor of the other holders', async t => {
  const { lock, old, untimed, list, until, runs } = await fixture(t);
  const first = untimed('first shared', 20);
  await until(async () => (await runs()).includes('first shared'));
  const last = untimed('last shared', 20);
  await until(async () => (await runs()).includes('last shared'));
  const exclusive = old('old exclusive');
  await until(() => list().includes('Waiting: old exclusive since'));
  first.child.kill('SIGKILL');
  await first.done;
  await until(() => !list().includes('first shared'));
  assert.match(list(), /^Holding: last shared since .* \[untimed\]/);
  assert.deepEqual(await runs(), ['first shared', 'last shared']);
  await assert.rejects(mkdir(lock), { code: 'EEXIST' });
  last.child.kill('SIGKILL');
  await last.done;
  // Poll the command log so the old process must reclaim the anchor itself.
  await until(async () => (await runs()).includes('old exclusive'));
  assert.deepEqual(await exclusive.done, [0, null]);
  assert.deepEqual(await runs(), ['first shared', 'last shared', 'old exclusive']);
  assert.equal(list(), 'Holding: none\n');
});

test('an old holder and old waiters exclude new shared holders and share the timed FIFO', async t => {
  const { old, run, untimed, list, until, runs } = await fixture(t);
  const holder = old('old holder', 20);
  await until(async () => (await runs()).includes('old holder'));
  const shared = untimed('new shared');
  await until(() => list().includes('Waiting: new shared'));
  const oldWaiter = old('old waiter', 20);
  await until(() => list().includes('Waiting: old waiter'));
  const timed = run('new timed', 20);
  await until(() => list().includes('Waiting: new timed'));
  assert.match(list(), /^Holding: old holder since .* \[exclusive \(old copy\)\]/);
  holder.child.kill();
  await until(async () => (await runs()).includes('old waiter'));
  assert.deepEqual(await runs(), ['old holder', 'old waiter']);
  oldWaiter.child.kill();
  await until(async () => (await runs()).includes('new timed'));
  assert.deepEqual(await runs(), ['old holder', 'old waiter', 'new timed']);
  timed.child.kill();
  assert.deepEqual(await shared.done, [0, null]);
  assert.deepEqual(await runs(), ['old holder', 'old waiter', 'new timed', 'new shared']);
});

test('an untimed caller waits for legacy mkdir and excludes it while holding', async t => {
  const { lock, untimed, list, until, runs } = await fixture(t);
  await mkdir(lock);
  const shared = untimed('shared', 20);
  await until(() => list().includes('Waiting: shared since'));
  assert.deepEqual(await runs(), []);
  await rm(lock, { recursive: true });
  await until(async () => (await runs()).includes('shared'));
  await assert.rejects(mkdir(lock), { code: 'EEXIST' });
  shared.child.kill();
  await shared.done;
  await mkdir(lock);
});
