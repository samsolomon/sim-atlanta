import { Box3, Color, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import {
  BAY, BRICK, createYardsGarage, createYardsGarageFar, GLASS, SCREEN, SCREEN_METAL, STREET, TOP, TOWER, UNDER, VOID, YARDS_FRAME,
} from './yards-garage';

/** The first surface a ray meets in the garage alone. */
function probe(low: boolean, from: [number, number, number], toward: [number, number, number]) {
  const model = createYardsGarage(low);
  model.group.updateMatrixWorld(true);
  const hit = new Raycaster(new Vector3(...from), new Vector3(...toward)).intersectObject(model.group, true)[0];
  const color = hit && new Color().fromBufferAttribute((hit.object as Mesh).geometry.getAttribute('color'), hit.face!.a);
  const is = (hex: string) => !!color && new Color(hex).toArray().every((v, i) => Math.abs(v - color.toArray()[i]) < .02);
  return { at: hit?.point, is };
}

describe('Atlantic Yards garage base in the Model Lab', () => {
  it('stays inside its Low and High budgets, in two draws at both tiers', () => {
    const low = createLandmarkScene('yards-garage', true), high = createLandmarkScene('yards-garage', false);
    for (const model of [low, high]) expect(model.draws).toBe(2);
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    expect(high.triangles).toBeGreaterThanOrEqual(low.triangles * 2);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 5);
    low.dispose();
    high.dispose();
  });

  it.each([true, false])('hangs from the deck to the lower street (low=%s)', low => {
    const { group } = createYardsGarage(low);
    const box = new Box3().setFromObject(group);
    expect(box.min.y).toBeCloseTo(STREET, 2);
    expect(box.max.y).toBeCloseTo(TOWER + .05, 2);
  });

  // City x and z inside each office footprint (OSM ways 943416885 and 1078513137).
  it.each([true, false])('gives both offices a level top at the deck (low=%s)', low => {
    for (const [x, z] of [[-305, -4097], [-265, -4118], [-220, -4110], [-280, -4070], [-230, -4072], [-165, -4060]]) {
      const hit = probe(low, [x - YARDS_FRAME.origin[0], 30, z - YARDS_FRAME.origin[1]], [0, -1, 0]);
      expect(hit.at!.y, `${x}, ${z}`).toBeCloseTo(0, 3);
    }
  });

  it.each([true, false])('screens three levels between brick piers on Fowler (low=%s)', low => {
    const east = TOP[1][0], north = TOP[1][1];
    // Straight at a pier, then at the middle of a bay.
    expect(probe(low, [east + 20, SCREEN + 2, north + 2 * BAY], [-1, 0, 0]).is(BRICK)).toBe(true);
    const seen = new Set<string>();
    for (let y = SCREEN + .1; y < SCREEN + 2.7; y += .05) {
      const hit = probe(low, [east + 20, y, north + 2.45 * BAY], [-1, 0, 0]);
      seen.add(hit.is(SCREEN_METAL) ? 'slat' : hit.is(VOID) ? 'void' : 'other');
    }
    expect(seen.has('slat') && seen.has('void')).toBe(true);
  });

  it.each([true, false])('opens a drive and glazes the storefronts at street level (low=%s)', low => {
    const east = TOP[1][0], north = TOP[1][1];
    const drive = probe(low, [east + 20, STREET + 2, north + 1.5 * BAY], [-1, 0, 0]);
    expect(drive.is(VOID)).toBe(true);
    expect(east - drive.at!.x).toBeCloseTo(7, 1);
    expect(probe(low, [east + 20, STREET + 2, north + 2.45 * BAY], [-1, 0, 0]).is(GLASS)).toBe(true);
  });

  it.each([true, false])('keeps 17th Street decks open beneath their slab (low=%s)', low => {
    const x = (UNDER.west + UNDER.x) / 2, z = UNDER.north + 8;
    expect(probe(low, [x, -8, z], [0, 1, 0]).at!.y).toBeLessThanOrEqual(-1.2);
  });

  it('keeps Low unpainted, lights only at night and keeps the far form cheap', () => {
    const model = createYardsGarage(true);
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    const far = createYardsGarageFar().children[0] as Mesh;
    expect(far.geometry.getAttribute('position').count / 3).toBeLessThan(60);
  });
});
