import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { pointInRing } from '../../vignette/geom';
import { createLandmarkScene, type LandmarkKind } from '../landmark-scene';
import { BOTTOM, createAtlanticArena, CREST, HALF_LENGTH, HALF_WIDTH, SPRING, vaultAt } from './atlantic-arena';
import { createAtlanticHotel, PARAPET, WING } from './atlantic-hotel';
import { createAtlanticLofts, createAtlanticLoftsFar, loftParts, type LoftsId } from './atlantic-lofts';

const BUDGETS: [LandmarkKind, number, number][] = [['atlantic-arena', 1_000, 4_500], ['atlantic-hotel', 1_500, 7_500],
  ['atlantic-17th-lofts', 1_500, 7_500], ['atlantic-district-lofts', 1_500, 7_500], ['atlantic-market-blocks', 2_500, 12_000]];

describe.each(BUDGETS)('%s in the Model Lab', (id, lowMax, highMax) => {
  it('stays inside its budgets, in two draws, with a one-draw far form', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    for (const model of [low, high]) expect(model.draws).toBe(2);
    expect(low.triangles).toBeLessThanOrEqual(lowMax);
    expect(high.triangles).toBeGreaterThan(low.triangles * 1.8);
    expect(high.triangles).toBeLessThanOrEqual(Math.min(highMax, low.triangles * 5));
    const far = createLandmarkScene(`${id}-far` as LandmarkKind, true);
    expect(far.draws).toBe(1);
    expect(far.triangles).toBeLessThan(700);
    for (const model of [low, high, far]) model.dispose();
  });

  it('lights only at night', () => {
    const model = createLandmarkScene(id, true);
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });
});

/** The height straight down onto a model. */
function roofAt(group: Parameters<Box3['setFromObject']>[0], x: number, z: number) {
  group.updateMatrixWorld(true);
  return new Raycaster(new Vector3(x, 60, z), new Vector3(0, -1, 0)).intersectObject(group, true)[0]?.point.y;
}

describe('the arena vault', () => {
  it.each([true, false])('rises from the eaves to a rounded crest (low=%s)', low => {
    const { group } = createAtlanticArena(low);
    expect(new Box3().setFromObject(group).max.y).toBeCloseTo(CREST, 0);
    expect(roofAt(group, 1, 0)).toBeCloseTo(CREST, 0);
    expect(roofAt(group, 1, HALF_WIDTH - .2)!).toBeLessThan(SPRING + 4);
    expect(roofAt(group, 1, -HALF_WIDTH * .6)!).toBeGreaterThan(SPRING + 6);
    expect(vaultAt(1)).toBeCloseTo(SPRING, 5);
  });

  it.each([true, false])('stands the mapped 26 m from the low ground to the crest (low=%s)', low => {
    const box = new Box3().setFromObject(createAtlanticArena(low).group);
    expect(box.min.y).toBeCloseTo(BOTTOM, 2);
    expect(box.max.y - box.min.y).toBeCloseTo(26, 0);
  });

  it.each([true, false])('closes both ends under the vault (low=%s)', low => {
    const { group } = createAtlanticArena(low);
    group.updateMatrixWorld(true);
    for (const s of [-1, 1]) for (const [y, z] of [[BOTTOM + 1, 20], [2, 0], [12, 0], [6, 24], [15, 4]]) {
      const hit = new Raycaster(new Vector3(s * 80, y, z), new Vector3(-s, 0, 0)).intersectObject(group, true)[0];
      expect(Math.abs(hit.point.x), `end ${s} at ${y}, ${z}`).toBeGreaterThan(HALF_LENGTH - .5);
    }
  });
});

describe('the hotel', () => {
  it.each([true, false])('is six storeys round a single-storey wing (low=%s)', low => {
    const { group } = createAtlanticHotel(low);
    expect(new Box3().setFromObject(group).min.y).toBeCloseTo(0, 2);
    // City (-620, -4095) is in the wing, (-640, -4095) in the main block.
    expect(roofAt(group, 9.5, -2.2)).toBeCloseTo(WING, 2);
    expect(roofAt(group, -10.5, -2.2)!).toBeGreaterThan(PARAPET - 2);
  });
});

describe.each(['lofts17', 'district', 'market'] as LoftsId[])('%s roofs', id => {
  it('stands each part at its surveyed height', () => {
    const { group } = createAtlanticLofts(id, true);
    const parts = loftParts(id);
    const tallest = Math.max(...parts.map(p => p.h));
    const box = new Box3().setFromObject(group);
    expect(box.min.y).toBeCloseTo(0, 2);
    expect(box.max.y).toBeCloseTo(tallest, 2);
    for (const p of parts) {
      const x = p.ring.reduce((a, q) => a + q[0], 0) / p.ring.length, z = p.ring.reduce((a, q) => a + q[1], 0) / p.ring.length;
      expect(roofAt(group, x, z)!).toBeGreaterThan(p.h - .7);
    }
  });
});

describe.each(['lofts17', 'district', 'market'] as LoftsId[])('%s walls', id => {
  it.each([['near', () => createAtlanticLofts(id, true).group], ['far', () => createAtlanticLoftsFar(id)]] as const)('leaves no gap in the %s form', (_, build) => {
    const group = build();
    group.updateMatrixWorld(true);
    // The low porches are left out of the distant form.
    const parts = loftParts(id).filter(p => p.h > 5);
    for (const p of parts) p.ring.forEach((a, i) => {
      const b = p.ring[(i + 1) % p.ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      let n = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
      if (pointInRing(mid[0] + n[0] * .05, mid[1] + n[1] * .05, p.ring)) n = [-n[0], -n[1]];
      // A wall against a part at least as tall is hidden, and may be left out.
      if (parts.some(q => q !== p && q.h >= p.h && pointInRing(mid[0] + n[0] * .6, mid[1] + n[1] * .6, q.ring))) return;
      const ray = new Raycaster(new Vector3(mid[0] + n[0] * 1.5, p.h - 1, mid[1] + n[1] * 1.5), new Vector3(-n[0], 0, -n[1]));
      expect(ray.intersectObject(group, true)[0]?.distance, `wall ${i} of the part ${p.h.toFixed(1)} m high`).toBeLessThan(1.6);
    });
  });
});
