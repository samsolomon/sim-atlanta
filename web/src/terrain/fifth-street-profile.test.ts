import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { inConnectorLanes } from './connector-paint';
import { deckAt, FIFTH_LENGTH, FIFTH_PARK, fifthPoint } from './fifth-street-ends';
import { mountRows, stubPage } from './ground-bake.node';

/** midtown-central's scene zero, NAVD88 metres. */
const sceneZero = 323.8;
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
      // The street and walks for 60 m; the lawns for the 15 m they carry onto the land, and the last
      // metre inside the south edge by the abutment, where the ground once fell away early.
      for (const [t, out] of [[0, 60], [7, 60], [-7, 60], [11, 60], [-11, 60], [18.5, 15], [-18.5, 15], [24, 15], [-24, 15], [36, 15], [-31, 3]])
      for (const [end, way] of [[0, -1], [FIFTH_LENGTH, 1]]) {
        const h = Array.from({ length: out + 11 }, (_, i) => top(...fifthPoint(end + way * (i - 10), t)));
        for (let i = 1; i < h.length - 1; i++) {
          const dip = Math.min(Math.max(...h.slice(0, i + 1)), Math.max(...h.slice(i))) - h[i];
          const turn = Math.abs(h[i + 1] - 2 * h[i] + h[i - 1]);
          if (dip > 0.1 || turn > 0.02)
            faults.push(`${way < 0 ? 'east' : 'west'} t${t} d${i - 10}: dip ${dip.toFixed(2)} break ${(100 * turn).toFixed(1)}%`);
        }
      }
      expect(faults).toEqual([]);
      // No lane is humped: under the deck every one keeps its clearance below the tread.
      const humped: string[] = [];
      for (let s = 0; s <= FIFTH_LENGTH; s += 1) for (let t = FIFTH_PARK.south; t <= FIFTH_PARK.north; t += 1) {
        const [x, z] = fifthPoint(s, t);
        if (!inConnectorLanes(x, z)) continue;
        const clear = deckAt(s) - sceneZero - area.groundAt(x, z)!;
        if (clear < 5.2) humped.push(`s${s} t${t.toFixed(0)} ${clear.toFixed(1)}`);
      }
      expect(humped).toEqual([]);
    } finally {
      for (const area of mounted.values()) area.dispose();
      restore();
    }
  }, 120_000);
});
