import { MeshLambertMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import { loadingGround } from './loading-ground';
import { cost, Selection } from './selection';

it('borrows the plinth program and returns the grid reservation when the plinth changes', () => {
  const material = new MeshLambertMaterial();
  const ledger = new Selection('low');
  const key = material.customProgramCacheKey();
  const grid = loadingGround(material,[-1000,-11300,3500,-6500],ledger)!;
  expect(grid.isLineSegments).toBe(true);
  expect(material.customProgramCacheKey()).toBe(key);
  expect(grid.material).toBeInstanceOf(MeshLambertMaterial);
  expect(grid.material.customProgramCacheKey()).toBe(key);
  const bytes = Object.values(grid.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0);
  expect(ledger.total()).toEqual(cost(2*bytes,0,1));
  const dispose = vi.spyOn(grid.geometry,'dispose');
  material.dispose();
  expect(dispose).toHaveBeenCalledOnce();
  expect(ledger.total()).toEqual(cost(0));
});
