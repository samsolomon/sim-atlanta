import { expect, it } from 'vitest';
import { createGenericTrees } from '../trees/generic';
import { inkFoliageCount } from './ink';

// The bare limbs are registered for silhouette-only ink, so an unloaded area must take them back out.
it('unregisters the bare limbs from the foliage ink when a world is disposed', () => {
  const before = inkFoliageCount();
  const trees = createGenericTrees([{ x: 0, z: 0, size: 'mature' }], 'high');
  expect(inkFoliageCount()).toBe(before + 1);
  trees.dispose();
  expect(inkFoliageCount()).toBe(before);
});
