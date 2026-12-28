import { Box3, type Group, Mesh, MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { BLADE_TOP, createBuckheadTheatreFar, HALF_FRONT, PARK, SCULPTURE_AT, THEATRE_FRAME, TOWER_TOP, WASH } from './buckhead-theatre';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }, mesh: number) {
  const material = (model.group.children[mesh] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uAuburnNight;
}

describe('Buckhead Theatre in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('buckhead-theatre', true);
    const high = createLandmarkScene('buckhead-theatre', false);
    expect(low.draws).toBe(2);
    expect(high.draws).toBe(2);
    expect(low.triangles).toBeLessThanOrEqual(1_800);
    expect(low.bytes).toBeLessThanOrEqual(100_000);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
    for (const model of [low, high]) {
      const box = new Box3().setFromObject(model.group);
      expect(box.max.y).toBeCloseTo(TOWER_TOP, 3);
      expect(box.max.y).toBeGreaterThan(BLADE_TOP);
      model.dispose();
    }
  });

  it('keeps Low unpainted so it carries no surface attribute', () => {
    const model = createLandmarkScene('buckhead-theatre', true);
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    model.dispose();
  });

  it('washes the front, keeps most shop glass dark and lights the entrance and signs', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('buckhead-theatre', low);
      const lamps = model.group.children[1] as Mesh;
      const weight = lamps.geometry.getAttribute('aWash');
      expect(weight.count).toBe(lamps.geometry.getAttribute('position').count);
      const used = new Set(Array.from({ length: weight.count }, (_, i) => Math.round(weight.getX(i) * 10) / 10));
      expect([...used].sort((a, b) => a - b)).toEqual([WASH.dark, WASH.wall, WASH.sign, WASH.door]);
      // No uniform glow: that would light every shopfront alike.
      expect((lamps.material as MeshLambertMaterial).emissive.getHex()).toBe(0);
      model.dispose();
    }
  });

  it('turns the wash, signs and entrance on and off with Night at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('buckhead-theatre', low);
      const night = nightUniform(model, 1);
      expect(night.value).toBe(0);
      model.setNight(1);
      expect(night.value).toBe(1);
      model.setNight(0);
      expect(night.value).toBe(0);
      model.dispose();
    }
  });

  it('has a frontage frame matching the OSM east wall', () => {
    const [c, s] = THEATRE_FRAME.axis;
    expect(Math.hypot(c, s)).toBeCloseTo(1, 2);
    expect(HALF_FRONT * 2).toBeCloseTo(Math.hypot(42.8 - 33.7, -7.8 - 21.3), 1);
  });

  it('faces the street, with the park across it', () => {
    // The frontage normal is local +z: it must point east (toward Roswell Road) in world terms.
    const [c, s] = THEATRE_FRAME.axis;
    expect(-s).toBeGreaterThan(.9);
    expect(c).toBeGreaterThan(0);
    for (const [, v] of [...PARK, SCULPTURE_AT]) expect(v).toBeGreaterThan(10);
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createBuckheadTheatreFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
