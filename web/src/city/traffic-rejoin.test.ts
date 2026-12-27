import { expect, it } from 'vitest';
import type { Build } from '../core/slice';
import { LatestBuild } from './traffic-rejoin';

/** Next-task resolvers the test releases by hand. */
function stage() {
  const waiting: (() => void)[] = [];
  const applied: string[] = [], ran: string[] = [];
  // A budget of 0 ms hands back after every step.
  const latest = new LatestBuild(() => 0, () => new Promise<void>(resolve => waiting.push(resolve)));
  const build = (name: string) => function* (): Build<void> {
    ran.push(`${name}:1`);
    yield;
    ran.push(`${name}:2`);
    yield;
    applied.push(name);
  };
  const next = async () => { waiting.splice(0).forEach(r => r()); await new Promise(r => setTimeout(r, 0)); };
  const drain = async () => { for (let i = 0; i < 10; i++) await next(); };
  return { latest, build, next, drain, applied, ran };
}

it('starts in a later task and applies once its steps are through', async () => {
  const { latest, build, drain, applied, ran, next } = stage();
  void latest.start(build('a'));
  expect(ran).toEqual([]);
  await next();
  expect(ran).toEqual(['a:1']);
  expect(applied).toEqual([]);
  await drain();
  expect(applied).toEqual(['a']);
});

it('stops a build a newer one replaces, and never applies it', async () => {
  const { latest, build, next, drain, applied, ran } = stage();
  void latest.start(build('a'));
  await next();
  void latest.start(build('b'));
  await drain();
  expect(ran).toEqual(['a:1', 'b:1', 'b:2']);
  expect(applied).toEqual(['b']);
});

it('never applies a cancelled build, whether or not it had started', async () => {
  const { latest, build, next, drain, applied, ran } = stage();
  void latest.start(build('a'));
  latest.cancel();
  await drain();
  expect(ran).toEqual([]);
  void latest.start(build('b'));
  await next();
  await next();
  expect(ran).toEqual(['b:1', 'b:2']);
  latest.cancel();
  await drain();
  expect(applied).toEqual([]);
});

it('says whether a build since a time stands, so a deferred rebuild does not restart one under way', async () => {
  const { latest, build, next } = stage();
  const before = performance.now();
  expect(latest.startedSince(before)).toBe(false);
  void latest.start(build('a'));
  // Still under way.
  await next();
  expect(latest.startedSince(before)).toBe(true);
  expect(latest.startedSince(performance.now() + 1)).toBe(false);
  latest.cancel();
  expect(latest.startedSince(before)).toBe(false);
});

it('runs at once without a budget (?slice=0, Node)', () => {
  const applied: number[] = [];
  void new LatestBuild(null).start(function* () { yield; applied.push(1); });
  expect(applied).toEqual([1]);
});

it('closes a build it stops part way, so the build frees what it made', async () => {
  const { latest, next, drain } = stage();
  const freed: string[] = [];
  const owning = (name: string) => function* (): Build<void> {
    let done = false;
    try { yield; yield; done = true; } finally { if (!done) freed.push(name); }
  };
  void latest.start(owning('replaced'));
  await next();
  void latest.start(owning('cancelled'));
  await next();
  await next();
  latest.cancel();
  await drain();
  expect(freed.sort()).toEqual(['cancelled', 'replaced']);
  void latest.start(owning('finished'));
  await drain();
  expect(freed).toHaveLength(2);
});
