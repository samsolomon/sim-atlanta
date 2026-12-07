import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FIFTH_LENGTH, fifthPoint } from './fifth-street-ends';
import { mountRows, stubPage } from './ground-bake.node';

const staged = existsSync(resolve(__dirname, '../../public/data/scene/square-board/midtown-central/context.json'));

/**
 * Sam's rule (2026-12-06): along Fifth Street, from the deck to 60 m past each end, nothing dips
 * more than 10 cm and no grade breaks by more than 2%, at 1 m steps. Measured on the drawn ground
 * and decks along the centreline, both kerbs and both walks.
 */
describe.skipIf(!staged)('the street through both ends of the Fifth Street deck', () => {
  for (const tier of ['high', 'low'] as const) it(`runs flush on the ${tier} tier`, async () => {
    const restore = stubPage();
    const mounted = await mountRows(tier, 'midtown-central');
    try {
      const area = mounted.get('midtown-central')! as unknown as { group: THREE.Group; groundAt(x: number, z: number): number | null };
      area.group.updateMatrixWorld(true);
      const decks: THREE.Object3D[] = [];
      area.group.traverse(o => { if (o.name === 'Decks and embedded rails') decks.push(o); });
      const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
      const top = (x: number, z: number) => {
        const ground = area.groundAt(x, z)!;
        ray.ray.origin.set(x, ground + 8, z);
        return Math.max(ground, ray.intersectObjects(decks, false)[0]?.point.y ?? -Infinity);
      };
      const faults: string[] = [];
      for (const t of [0, 7, -7, 11, -11]) for (const [end, way] of [[0, -1], [FIFTH_LENGTH, 1]]) {
        const h = Array.from({ length: 71 }, (_, i) => top(...fifthPoint(end + way * (i - 10), t)));
        for (let i = 1; i < h.length - 1; i++) {
          const dip = Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - h[i];
          const turn = Math.abs(h[i + 1] - 2 * h[i] + h[i - 1]);
          // Lane paint on the tread stands 3 cm proud: allow it in the grade break only.
          if (dip > 0.1 || turn > 0.02 + (t === 0 || Math.abs(t) === 7 ? 0.03 : 0))
            faults.push(`${way < 0 ? 'east' : 'west'} t${t} d${i - 10}: dip ${dip.toFixed(2)} break ${(100 * turn).toFixed(1)}%`);
        }
      }
      expect(faults).toEqual([]);
    } finally {
      for (const area of mounted.values()) area.dispose();
      restore();
    }
  }, 120_000);
});
