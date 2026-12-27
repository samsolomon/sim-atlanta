import { expect, it } from 'vitest';
import { CAR_GAP, CAR_LENGTH, CAR_WIDTH, cq400DistantGeometry } from './cq400';

it.each(['distant', 'box'] as const)('keeps the %s car in the shared envelope and submission budget', form => {
  const g = cq400DistantGeometry(form);
  const { position, normal, color, aKind } = g.attributes;
  expect(g.index).toBeNull();
  for (const attribute of [normal, color, aKind]) expect(attribute.count).toBe(position.count);
  expect(position.count % 3).toBe(0);
  for (const attribute of Object.values(g.attributes)) expect(attribute.array.every(Number.isFinite)).toBe(true);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  expect(min.y).toBeCloseTo(0);
  expect(max.y).toBeGreaterThan(3.7);
  expect(max.y).toBeLessThan(4);
  expect(max.x - min.x).toBeCloseTo(CAR_WIDTH, 1);
  expect(max.z).toBeCloseTo(CAR_LENGTH / 2, 1);
  expect(min.z).toBeGreaterThanOrEqual(-(CAR_LENGTH + CAR_GAP) / 2 - 0.001);
  if (form === 'box') {
    expect(position.count / 3).toBe(24);
  } else {
    expect(position.count / 3 * 6).toBeLessThanOrEqual(1664);
    expect(new Set(aKind.array)).toEqual(new Set([0, 3, 5, 6, 8, 9]));
    for (let i = 0; i < position.count; i++) {
      if (aKind.getX(i) === 3) expect(normal.getX(i) * position.getX(i)).toBeGreaterThan(0);
      if (aKind.getX(i) >= 6) expect(normal.getZ(i)).toBeGreaterThan(0);
    }
  }
  g.dispose();
});
