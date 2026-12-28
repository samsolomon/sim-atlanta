import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { GABLES, MALL, NOBU, ONE_PHIPPS, PATCHES, PYRAMIDS, TOWER_TOPS } from './phipps-plaza';
import { pointInRing } from '../../vignette/geom';

const price = (id: 'phipps-plaza' | 'phipps-plaza-far', low: boolean) => {
  const scene = createLandmarkScene(id, low);
  const out = { triangles: scene.triangles, draws: scene.draws, bytes: scene.bytes };
  scene.dispose();
  return out;
};

describe('Phipps Plaza lab group', () => {
  it('stays under the Low ceilings, with High at most six times Low', () => {
    const low = price('phipps-plaza', true), high = price('phipps-plaza', false);
    expect(low.triangles).toBeLessThanOrEqual(3500);
    expect(low.draws).toBeLessThanOrEqual(4);
    expect(low.bytes).toBeLessThanOrEqual(180_000);
    expect(high.draws).toBeLessThanOrEqual(4);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('has a far form under 100 triangles in one draw', () => {
    const far = price('phipps-plaza-far', true);
    expect(far.triangles).toBeLessThan(100);
    expect(far.draws).toBe(1);
  });

  it('stands every rooflight on a roof, never above it', () => {
    for (const [u0, v0, u1, v1, y] of [...PYRAMIDS, ...GABLES]) {
      for (const u of [u0 + .1, (u0 + u1) / 2, u1 - .1]) for (const v of [v0 + .1, (v0 + v1) / 2, v1 - .1]) {
        const roof = Math.max(...[...MALL, ...PATCHES].filter(({ plan }) => pointInRing(u, v, plan)).map(block => block.top));
        expect(y, `rooflight ${u0},${v0} at ${u},${v}`).toBeLessThanOrEqual(roof);
      }
    }
  });

  it('keeps the office tower taller than the hotel and the two footprints apart', () => {
    expect(TOWER_TOPS.onePhipps).toBeGreaterThan(TOWER_TOPS.nobu);
    const span = (ring: [number, number][]) => [Math.min(...ring.map(p => p[0])), Math.max(...ring.map(p => p[0]))];
    expect(span(NOBU)[1]).toBeLessThan(span(ONE_PHIPPS)[0] + 2);
  });
});
