import assert from 'node:assert/strict';
import { test } from 'node:test';
import { secondBuildGap } from './gap.mjs';

function sample(times) {
  return {
    city: [['r16:build-start', 10], ['r16:built', 500], ['r16:build-start', 1000], ['r16:built', 2500]],
    marks: [{ name: 'follow', near: false, t: 600 }],
    frames: times.map(t => ({ t, near: t >= 2500, z: -6360, phase: 'follow' })),
  };
}

test('returns the first over-250 ms gap starting in build two', () => {
  assert.deepEqual(secondBuildGap(sample([0, 400, 1050, 1300, 1551, 2100, 2600, 3000])), {
    gapMs: 251, phase: 'follow', z: -6360, build: 2, gapStartMs: 1300, hit: true,
  });
});

test('reports the worst second-build gap without calling exactly 250 ms a hit', () => {
  const gap = secondBuildGap(sample([900, 1200, 1450, 1625, 1850, 2090, 2300, 2550, 2900]));
  assert.equal(gap.gapMs, 250);
  assert.equal(gap.hit, false);
});

test('rejects a missing eviction and a second build that never finishes', () => {
  const mounted = sample([1050, 1350, 2501]);
  mounted.marks[0].near = true;
  assert.throws(() => secondBuildGap(mounted), /eviction/);
  const unfinished = sample([1050, 1350, 2501]);
  unfinished.city.pop();
  assert.throws(() => secondBuildGap(unfinished), /completed second/);
});
