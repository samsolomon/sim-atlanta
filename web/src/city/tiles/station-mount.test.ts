import { BufferAttribute, Group } from 'three';
import { expect, it } from 'vitest';
import { frames, sites } from './buckhead-stations';
import { cost, limits, Selection } from './selection';
import { stationGeometry, stationGeometryCost, stationIds, stationMount, stationNearCosts } from './station-mount';

it('prices station buffers and index spans on both tiers', () => {
  for (const tier of ['low', 'high'] as const) {
    for (const id of stationIds) {
      for (const form of ['near', 'far'] as const) {
        const built = stationGeometry(id, form, tier);
        const index = built.geometry.index!.array;
        const vertices = built.geometry.attributes.position.count;
        expect(Math.max(...index)).toBeLessThan(vertices);
        for (let i = 0; i < index.length; i += 3)
          expect(new Set(index.slice(i, i + 3)).size).toBe(3);
        const far = tier === 'low'
          ? { buckhead: [286, 134, 16100], lenox: [144, 76, 8400] }
          : { buckhead: [286, 134, 16100], lenox: [152, 80, 8944] };
        if (form === 'far') {
          const [expectedVertices, triangles, bytes] = far[id];
          expect(vertices).toBe(expectedVertices);
          expect(stationGeometryCost(built)).toEqual(cost(bytes, triangles, 1));
        } else {
          expect(stationGeometryCost(built)).toEqual(stationNearCosts[tier][id]);
        }
        built.geometry.dispose();
      }
    }
  }
});

it('retains far scenery on refusal and restores it before releasing an evicted near station', () => {
  const ledger = new Selection('low');
  const root = new Group();
  const index = new BufferAttribute(new Uint16Array([6, 7, 8, 8, 9, 6, 12, 13, 14]), 1);
  const far = [...index.array];
  const near = stationGeometry('lenox', 'near', 'low');
  const charge = stationGeometryCost(near);
  near.geometry.dispose();
  const mount = stationMount('lenox', root, index, 0, 6, ledger);
  const [x, y, z] = frames.lenox.at(0, 0, sites.lenox.level);
  ledger.charge('roads', cost(0, limits.low.triangles, 1));
  mount.update({ x, y, z }, true, 0);
  expect(root.children).toHaveLength(0);
  expect([...index.array]).toEqual(far);
  ledger.release('roads');

  mount.update({ x, y, z }, true, 0);
  expect(ledger.total()).toEqual(charge);
  expect(root.children).toHaveLength(1);
  expect([...index.array]).toEqual([6, 6, 6, 6, 6, 6, 12, 13, 14]);
  mount.update({ x, y: y + 850, z }, true, 1);
  expect(root.children).toHaveLength(1);
  mount.update({ x, y: y + 850, z }, false, 1);
  expect(root.children).toHaveLength(0);
  expect([...index.array]).toEqual(far);
  expect(ledger.total()).toEqual(cost(0));

  mount.update({ x, y, z }, true, 0);
  mount.dispose();
  expect([...index.array]).toEqual(far);
  expect(root.children).toHaveLength(0);
  expect(ledger.total()).toEqual(cost(0));
});
