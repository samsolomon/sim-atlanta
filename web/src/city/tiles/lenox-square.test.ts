import { describe, expect, it } from 'vitest';
import { formCost } from './strip-landmark';
import { lenoxFooting, lenoxForm, lenoxSpec } from './lenox-square';
import { LENOX_BLOCKS } from '../../models/landmarks/lenox-square';
import { lowestGround } from '../../models/landmarks/mall-kit';
import { stripLandmarks } from './strip-landmarks';

describe.each(['low', 'high'] as const)('Lenox Square on the strip, %s', tier => {
  const spec = lenoxSpec(tier);
  it('is registered and fits both reservations', () => {
    expect(stripLandmarks(tier).map(s => s.id)).toContain('lenox-square');
    const far = lenoxForm(tier, false), near = lenoxForm(tier, true);
    const a = formCost(far.geometry, 1), b = formCost(near.geometry);
    console.log(tier, 'far', a, 'near', b, 'lit vertices', near.lit.length);
    expect(a.triangles).toBeLessThanOrEqual(100);
    for (const [built, held] of [[a, spec.farCost], [b, spec.nearCost]]) {
      expect(built.triangles).toBeLessThanOrEqual(held.triangles);
      expect(built.bytes).toBeLessThanOrEqual(held.bytes);
    }
    expect(near.lit.length).toBeGreaterThan(0);
    expect(far.lit.length).toBe(0);
  });
  it('runs every block wall of the near form down to the City footing, under unmoved roofs', () => {
    const position = lenoxForm(tier, true).geometry.attributes.position;
    const heights = (u: number, v: number) => {
      const out: number[] = [];
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(position.getX(i) - u) < .01 && Math.abs(position.getZ(i) - v) < .01) out.push(position.getY(i));
      }
      return out;
    };
    for (const { plan, top } of LENOX_BLOCKS) {
      const base = lowestGround(lenoxFooting, plan);
      for (const [u, v] of plan) {
        const y = heights(u, v);
        // Blocks share some corners, so a neighbour may reach lower or higher there.
        expect(y.some(h => Math.abs(h - base) < .01)).toBe(true);
        expect(y.some(h => Math.abs(h - top) < .01)).toBe(true);
      }
    }
  });
  it('stands at the model frame origin', () => {
    expect(spec.origin[0]).toBeCloseTo(2684.8, 0);
    expect(spec.origin[1]).toBeCloseTo(-34.3, 1);
    expect(spec.origin[2]).toBeCloseTo(-10281.1, 0);
  });
});
