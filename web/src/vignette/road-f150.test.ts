import { describe, expect, it } from 'vitest';
import { roadF150Geometry } from './road-f150';

describe('2027 4×4 pickup', () => {
  for (const trim of ['xlt', 'xl'] as const)
    for (const near of [true, false]) {
      it(`keeps the ${trim} envelope and budget at near=${near}`, () => {
        const g = roadF150Geometry({ trim, near });
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!;
        const length = trim === 'xlt' ? 5.893 : 5.794;
        expect(min.y).toBeCloseTo(0, 4);
        expect(max.y).toBeCloseTo(trim === 'xlt' ? 1.958 : 1.948, 4);
        expect(min.z).toBeCloseTo(-length / 2, 4);
        expect(max.z).toBeCloseTo(length / 2, 4);
        const pos = g.getAttribute('position');
        let width = 0;
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) < 1.25) width = Math.max(width, 2 * Math.abs(pos.getX(i)));
        }
        expect(width).toBeCloseTo(2.029, 4);
        expect(g.index!.count / 3).toBeLessThanOrEqual(near ? 4500 : 1000);
        expect(new Set(g.getAttribute('aKind').array)).toEqual(new Set([0, 1, 2, 3, 4, 5]));
        // Only mirrors may be omitted from the shadow draw. Check actual
      // positions so reordering the kit cannot silently hide a body panel.
      const indices = g.index!;
      const shadowCount = g.userData.shadowCount;
      expect(shadowCount).toBe(near ? indices.count - 6 * 36 : indices.count);
      for (let i = shadowCount; i < indices.count; i++) {
        const vertex = indices.getX(i);
        expect(Math.abs(pos.getX(vertex))).toBeGreaterThan(0.86);
        expect(pos.getY(vertex)).toBeGreaterThan(1.28);
        expect(length / 2 - pos.getZ(vertex)).toBeCloseTo(1.85, 0);
      }
      g.dispose();
      });
    }
});
