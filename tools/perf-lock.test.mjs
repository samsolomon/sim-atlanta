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
const python = 'python3';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'perf-lock-test-'));
  const lock = join(dir, 'perf.lock');
  const log = join(dir, 'runs');
  const processes = [];
  function launch(name, command) {
    const child = spawn(python, [script, '--path', lock, 'run', '--name', name, '--', ...command],
      { stdio: ['ignore', 'ignore', 'inherit'] });
    const done = once(child, 'exit');
    processes.push({ child, done });
    return { child, done };
  }
  function run(name, seconds = 0) {
    return launch(name, [python, '-c',
      'import sys,time; open(sys.argv[1], "a").write(sys.argv[2]+"\\n"); time.sleep(float(sys.argv[3]))',
      log, name, String(seconds)]);
  }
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
  return { lock, run, launch, list, until, runs };
}

test('queue lists arrival order with names and times and admits in that order', async t => {
  const { lock, run, list, until, runs } = await fixture(t);
  await mkdir(lock);
  await writeFile(join(lock, 'owner'), 'legacy agent since yesterday\n');
  const first = run('first', 0.8);
  await until(() => list().includes('Waiting: first'));
  const second = run('second');
  await until(() => list().includes('Waiting: second'));
  assert.match(list(), /^Holding: legacy agent since yesterday\nWaiting: first since [^\n]+\nWaiting: second since [^\n]+\n$/);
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
  assert.match(list(), /^Holding: unknown legacy holder\nWaiting: live since [^\n]+\n$/);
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
