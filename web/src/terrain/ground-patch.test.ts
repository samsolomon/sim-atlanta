import { expect, it } from 'vitest';
import { decodePatch, patchPrint } from './ground-patch';
import type { GroundYield } from './surface-build';

const ring = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;

it('reads a dev server\'s index.html, or a cut-short file, as no patch', () => {
  const yields: GroundYield[] = [{ grade: true, ring, floor: () => 5 }];
  expect(decodePatch(new TextEncoder().encode('<!doctype html><html><body>City</body></html>'), yields)).toBeNull();
  expect(decodePatch(new Uint8Array([200, 0, 0, 0, 123]), yields)).toBeNull();
  expect(decodePatch(new Uint8Array(0), yields)).toBeNull();
});

it('prints a floor that eases the original ground differently from one that eases it less', () => {
  const half: GroundYield = { grade: true, ring, floor: (_x, _z, o) => (o ?? 10) * 0.5 };
  const most: GroundYield = { grade: true, ring, floor: (_x, _z, o) => (o ?? 10) * 0.75 };
  expect(patchPrint([half])).not.toBe(patchPrint([most]));
  expect(patchPrint([half])).toBe(patchPrint([{ ...half }]));
});
