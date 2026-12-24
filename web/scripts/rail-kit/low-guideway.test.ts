import { describe, expect, it } from 'vitest';
import { Group, Raycaster, Vector3, type Mesh } from 'three';
import { farForms } from '../../src/terrain/far-form';
import { cq400Geometry, LINE_COLORS } from '../../src/vignette/cq400';
import median from './median.preview';
import { medianFixture } from './median.fixture';
import { medianProfile } from './median';

const triangles = (m: Mesh) => m.visible ? Math.min(m.geometry.attributes.position.count, m.geometry.drawRange.count) / 3 : 0;
const bytes = (m: Mesh) => Object.values(m.geometry.attributes).reduce((n, a) => n + a.array.byteLength, 0);

function study(shape: string, check: (parts: Mesh[], camera: (y: number, night?: number) => void) => void) {
  const old = farForms().length;
  const night = { value: 0 };
  const { meshes, update } = median(new URLSearchParams('whole&case=' + shape), true, night);
  const parts = meshes.slice(0, 3);
  new Group().add(...parts);
  try {
    check(parts, (y, glow = 0) => {
      night.value = glow;
      update!(new Vector3(0, y, 0));
    });
  } finally {
    for (const m of meshes) {
      m.geometry.dispose();
      for (const material of [m.material].flat()) material.dispose();
    }
  }
  expect(farForms().length).toBe(old);
}

describe.each(['straight', 'skew', 'curved'] as const)('%s Low median', shape => {
  it('keeps both railheads at gauge and the pavement clear at the full soffit height', () => {
    const input = medianFixture(shape);
    const { profile } = medianProfile(input);
    study(shape, parts => {
      for (const line of input.tracks) {
        for (let u = 0.5; u < line.length; u += 3) {
          const p = line.at(u), h = profile.at(line, u);
          for (const offset of [-0.7175, 0.7175]) {
            const eye = new Vector3(p.x + p.nx * offset, h + 1, p.z + p.nz * offset);
            const hit = new Raycaster(eye, new Vector3(0, -1, 0), 0, 1).intersectObject(parts[0])[0];
            expect(hit?.point.y).toBeCloseTo(h + 0.07, 2);
          }
        }
      }
      const road = input.roads[0];
      const p = road.axis.at(0);
      for (const o of [-5.9, 0, 5.9]) {
        const start = new Vector3(p.x + p.nx * o, road.top + 4.89, p.z + p.nz * o);
        expect(new Raycaster(start, new Vector3(p.dx, 0, p.dz), 0, road.axis.length).intersectObjects(parts)).toHaveLength(0);
      }
    });
  });

  it('uses the same buffers through the Low distance band and preserves the deck and night lamp', () => {
    study(shape, (parts, camera) => {
      const count = () => parts.reduce((n, m) => n + triangles(m), 0);
      const occupied = () => parts.reduce((n, m) => n + bytes(m), 0);
      const near = count(), memory = occupied();
      expect(near).toBeLessThanOrEqual(2820);
      expect(memory).toBeLessThanOrEqual(152280);
      camera(715);
      expect(count()).toBe(near);
      camera(900);
      const far = count();
      expect(far).toBeLessThan(near / 2);
      expect(parts[2].visible).toBe(false);
      // Both concrete parapets must survive the distance switch.
      for (const side of [-1, 1]) {
        const edge = new Raycaster(new Vector3(0.35, 8.2, side * 6), new Vector3(0, 0, -side), 0, 1.2);
        expect(edge.intersectObject(parts[0])).toHaveLength(1);
      }
      const down = new Raycaster(new Vector3(0, 15, 0), new Vector3(0, -1, 0));
      expect(down.intersectObject(parts[0])[0].point.y).toBeCloseTo(7.7, 1);
      camera(715, 1);
      expect(count()).toBe(far + 12);
      camera(150);
      expect(count()).toBe(near);
      expect(occupied()).toBe(memory);
    });
  });
});

it('checks the planned strip against 5A Low at R16 and with the strip loaded', () => {
  const cars = [true, false].map(cab => cq400Geometry({ cab, u0: 0, u1: 1 }, LINE_COLORS.red));
  const consist = cars.reduce((n, g, i) => n + (i ? 4 : 2) * g.attributes.position.count / 3, 0);
  const shared = 2 * cars.reduce((n, g) => n + Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, 0), 0);
  cars.forEach(g => g.dispose());
  // Design allowances, not measured station or turnout costs. See low-budget.md.
  const staticTriangles = 8000 * 4.7 + 3 * 1800 + 5000 + 1500;
  expect(1393466 + staticTriangles + 4 * consist).toBeLessThanOrEqual(1500000);
  const usable = 98 * 1024 ** 2;
  expect(90570274 + staticTriangles * 54 + shared + 1024 ** 2).toBeLessThanOrEqual(usable);
  // No strip leaves at the R16 peak. Limit carry here, sharing R16's existing train pool.
  expect(102581080 + 152280 + 24 * 1024).toBeLessThanOrEqual(usable);
  expect(102581080 + staticTriangles * 54).toBeGreaterThan(usable);
});

it('draws one outer face through the flush slab join and closes both girder ends', () => {
  study('straight', parts => {
    const side = new Raycaster(new Vector3(3.37, 7.62, 6), new Vector3(0, 0, -1), 0, 1.2);
    expect(side.intersectObjects(parts)).toHaveLength(1);
    for (const sign of [-1, 1]) {
      // Start inside the hollow box, beyond the last pier and just
      // inside the end wall, which sits 20 cm behind the girder.
      const ray = new Raycaster(new Vector3(sign * 79.6, 5.1, 0), new Vector3(sign, 0, 0), 0, 0.5);
      expect(ray.intersectObject(parts[0])).toHaveLength(1);
    }
  });
});
