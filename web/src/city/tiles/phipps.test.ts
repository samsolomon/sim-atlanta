import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ENTRANCES } from '../../models/landmarks/phipps-street';
import { FITNESS, MALL, NOBU, ONE_PHIPPS } from '../../models/landmarks/phipps-plaza';
import { phippsCityGround, phippsForm, phippsSpec } from './phipps';
import { formCost, StripLandmark } from './strip-landmark';
import { Selection } from './selection';
import { landOriginY } from './upload';

const tiers = ['low', 'high'] as const;

describe('Phipps Plaza on the strip', () => {
  it('holds its forms inside their reservations, the far one under 100 triangles', () => {
    for (const tier of tiers) {
      const spec = phippsSpec(tier);
      for (const [near, room] of [[true, spec.nearCost], [false, spec.farCost]] as const) {
        const { geometry } = phippsForm(tier, near), held = formCost(geometry);
        console.info(tier, near ? 'near' : 'far', held.triangles, 'triangles', held.bytes, 'bytes');
        expect(held.triangles).toBeLessThanOrEqual(room.triangles);
        expect(held.bytes).toBeLessThanOrEqual(room.bytes);
        if (!near) expect(held.triangles).toBeLessThanOrEqual(100);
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

  it('puts a door on the ground at every mapped entrance, on both tiers', () => {
    for (const tier of tiers) {
      const { geometry } = phippsForm(tier, true), p = geometry.attributes.position;
      const v = new Vector3();
      for (const { name, u, v: w } of Object.values(ENTRANCES)) {
        const ground = phippsCityGround(u, w);
        let sill = Infinity;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          // Doors stand within a few metres of the mapped point; wall feet are far below ground.
          if (Math.hypot(v.x - u, v.z - w) < 8 && v.y > ground - .3 && v.y < ground + 3) sill = Math.min(sill, v.y);
        }
        expect(sill - ground, `${tier} ${name}`).toBeGreaterThan(-.3);
        expect(sill - ground, `${tier} ${name}`).toBeLessThan(1.5);
      }
      geometry.dispose();
    }
  });

  it('faces every entrance out of its building', () => {
    const rings = [...MALL.map((m) => m.plan), ONE_PHIPPS, NOBU, FITNESS];
    const inside = (x: number, y: number) => rings.some((ring) => ring.reduce((odd, a, i) => {
      const b = ring[(i + 1) % ring.length];
      return (a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !odd : odd;
    }, false));
    for (const { name, u, v, out } of Object.values(ENTRANCES)) {
      const l = Math.hypot(out[0], out[1]);
      expect(inside(u + out[0] / l * 3, v + out[1] / l * 3), name).toBe(false);
    }
  });
});
