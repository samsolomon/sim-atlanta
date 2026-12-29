import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ENTRANCES } from '../../models/landmarks/phipps-street';
import { FITNESS, MALL, NOBU, ONE_PHIPPS } from '../../models/landmarks/phipps-plaza';
import { phippsCityGround, phippsForm, phippsSpec } from './phipps';
import { formCost, StripLandmark } from './strip-landmark';
import { Selection } from './selection';
import { landOriginY } from './upload';

const tiers = ['low', 'high'] as const;

const inside = (x: number, y: number, ring: number[][]) => ring.reduce((odd, a, i) => {
  const b = ring[(i + 1) % ring.length];
  return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !odd : odd;
}, false);

describe('Phipps Plaza on the strip', () => {
  it('holds its forms inside their reservations, the far one under 110 triangles', () => {
    for (const tier of tiers) {
      const spec = phippsSpec(tier);
      for (const [near, room] of [[true, spec.nearCost], [false, spec.farCost]] as const) {
        const { geometry } = phippsForm(tier, near), held = formCost(geometry);
        console.info(tier, near ? 'near' : 'far', held.triangles, 'triangles', held.bytes, 'bytes');
        expect(held.triangles).toBeLessThanOrEqual(room.triangles);
        expect(held.bytes).toBeLessThanOrEqual(room.bytes);
        if (!near) expect(held.triangles).toBeLessThanOrEqual(110);
        geometry.dispose();
      }
    }
  });

  // The 39-vertex generic ring in leaf 0/41/26 that this replaces.
  it('stands on the footprint it replaces', () => {
    const spec = phippsSpec('low'), selection = new Selection('low');
    const landmark = new StripLandmark(spec, { value: 0 }, selection, null);
    landmark.updateMatrixWorld(true);
    const camera = new PerspectiveCamera();
    camera.position.set(spec.origin[0], 200, spec.origin[2]);
    landmark.update(camera);
    const near = landmark.children.find(child => child.visible)!;
    near.updateMatrixWorld(true);
    const box = new Box3().setFromObject(near, true);
    expect(box.min.x).toBeLessThan(2593.4);
    expect(box.max.x).toBeGreaterThan(2849);
    expect(box.min.z).toBeLessThan(-11100);
    expect(box.max.z).toBeGreaterThan(-10858);
    // Roofs are absolute 3DEP heights; the walls reach below every point of the site.
    expect(box.min.y).toBeCloseTo(landOriginY + 294 - 6, 1);
    landmark.dispose();
  });

  it('lights the far form too, so the site stays lit beyond the swap', () => {
    const { geometry, lit } = phippsForm('low', false);
    expect(lit.length).toBe(13 * 6);
    geometry.dispose();
  });

  // Its baked shell is skipped, so the far form must draw something there too.
  it('keeps the restaurant wing in the far form', () => {
    const { geometry } = phippsForm('low', false), p = geometry.attributes.position, v = new Vector3();
    let corners = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (Math.abs(v.x + 163) <= 13.1 && Math.abs(v.z + 18) <= 14.1 && Math.abs(v.y - 3.5) < .1) corners++;
    }
    expect(corners).toBeGreaterThan(0);
    geometry.dispose();
  });

  it('shows door glass at every mapped entrance, standing on the ground and outside the walls', () => {
    const rings = [...MALL.map((m) => m.plan), ONE_PHIPPS, NOBU, FITNESS];
    for (const tier of tiers) {
      const { geometry, lit } = phippsForm(tier, true), p = geometry.attributes.position, index = geometry.index;
      const glass = new Set(Array.from(lit)), corners = index ? index.count : p.count;
      for (const { name, u, v, out } of Object.values(ENTRANCES)) {
        const l = Math.hypot(out[0], out[1]), n = [out[0] / l, out[1] / l], ground = phippsCityGround(u, v);
        // A door is a tall glass triangle in front of the mapped point, reaching the ground.
        const door: Vector3[][] = [];
        for (let i = 0; i < corners; i += 3) {
          const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
          if (!ids.every((id) => glass.has(id))) continue;
          const points = ids.map((id) => new Vector3().fromBufferAttribute(p, id));
          const along = points.map((q) => (q.z - v) * n[0] - (q.x - u) * n[1]);
          const proud = points.map((q) => (q.x - u) * n[0] + (q.z - v) * n[1]);
          const low = Math.min(...points.map((q) => q.y)), high = Math.max(...points.map((q) => q.y));
          if (Math.min(...along) < -.5 && Math.max(...along) > .5 && Math.max(...along.map(Math.abs)) < 8 &&
            Math.min(...proud) > -.5 && Math.max(...proud) < 5 &&
            low > ground - .3 && low < ground + 1.5 && high - low > 2.5) door.push(points);
        }
        expect(door.length, `${tier} ${name}: no door`).toBeGreaterThan(0);
        // Sample across each triangle: no part of the glass may be behind a wall.
        let buried = 0;
        for (const [a, b, c] of door) {
          for (let i = 0; i <= 16; i++) for (let j = 0; i + j <= 16; j++) {
            const x = a.x + (b.x - a.x) * i / 16 + (c.x - a.x) * j / 16;
            const z = a.z + (b.z - a.z) * i / 16 + (c.z - a.z) * j / 16;
            if (rings.some((ring) => inside(x, z, ring))) buried++;
          }
        }
        expect(buried, `${tier} ${name}: glass inside a wall`).toBe(0);
      }
      geometry.dispose();
    }
  });

  it('faces every entrance out of its building', () => {
    const rings = [...MALL.map((m) => m.plan), ONE_PHIPPS, NOBU, FITNESS];
    for (const { name, u, v, out } of Object.values(ENTRANCES)) {
      const l = Math.hypot(out[0], out[1]);
      const x = u + out[0] / l * 3, y = v + out[1] / l * 3;
      expect(rings.some((ring) => inside(x, y, ring)), name).toBe(false);
    }
  });
});
