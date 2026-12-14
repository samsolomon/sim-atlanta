import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createGenericTrees } from '../trees/generic';
import { inkFoliageCount } from './ink';

// The bare limbs are registered for silhouette-only ink. The registry holds them strongly, so a world
// that is never drawn (a cancelled build) must add nothing, and a disposed one must take them out.
it('registers the bare limbs when first drawn and unregisters them on dispose', () => {
  const before = inkFoliageCount();
  const trees = createGenericTrees([{ x: 0, z: 0, size: 'mature' }], 'high');
  expect(inkFoliageCount()).toBe(before);
  const draw = () => trees.group.traverse(o => {
    if (o instanceof THREE.InstancedMesh) (o.onBeforeRender as () => void)();
  });
  draw();
  draw();
  expect(inkFoliageCount()).toBe(before + 1);
  trees.dispose();
  expect(inkFoliageCount()).toBe(before);
});
