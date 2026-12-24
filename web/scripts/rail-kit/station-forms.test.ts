import { expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { loadFixture } from './preview';

for (const station of ['buckhead', 'lenox', 'lindbergh']) {
  it('shows the ' + station + ' mass and a separate CQ400 in both studies', async () => {
    for (const section of [false, true]) {
      const q = new URLSearchParams('view=models&dev&kit=' + station);
      if (section) q.set('section', '');
      const fixture = (await loadFixture(q))!;
      const { meshes } = fixture(q, false, { value: 0 });
      try {
        const [shell, car] = meshes;
        expect(car.name).toBe('Scale CQ400');
        const box = new Box3().setFromObject(shell);
        expect(box.containsPoint(car.position)).toBe(true);
        const size = box.getSize(new Vector3());
        expect(size.y).toBeGreaterThan(10);
        expect(size.y).toBeLessThan(16);
        expect(size.x).toBeLessThan(74);
        expect(size.z).toBe(station === 'buckhead' ? 450 : station === 'lenox' ? 600 : 260);
        expect(shell.geometry.attributes.position.count / 3).toBeLessThan(1800);
      } finally {
        for (const m of meshes) {
          m.geometry.dispose();
          for (const mat of [m.material].flat()) mat.dispose();
        }
      }
    }
  });
}
