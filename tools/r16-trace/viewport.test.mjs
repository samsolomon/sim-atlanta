import assert from 'node:assert/strict';
import { test } from 'node:test';
import { viewportCheck } from './viewport.mjs';

for (const height of [636, 692]) {
  test(`detects 384 × ${height} and holds it for the rest of the run`, () => {
    const dimensions = viewportCheck();
    assert.equal(dimensions.selected, null);
    dimensions.check([384, height, 2.8125]);
    dimensions.check([384, height, 2.8125]);
    assert.deepEqual(dimensions.selected, { width: 384, height, dpr: 2.8125 });
    assert.throws(() => dimensions.check([384, height === 636 ? 692 : 636, 2.8125]), /Wrong viewport/);
  });
}

test('rejects a mismatched explicit height, width, or DPR', () => {
  const dimensions = viewportCheck('692');
  assert.throws(() => viewportCheck('640'), /636 or 692/);
  assert.throws(() => dimensions.check([384, 636, 2.8125]), /Expected 384 x 692/);
  assert.throws(() => dimensions.check([383, 692, 2.8125]), /Wrong viewport/);
  assert.throws(() => dimensions.check([384, 692, 3]), /Wrong viewport/);
});
