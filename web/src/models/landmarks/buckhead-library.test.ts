import { Box3, Color, type Group, Mesh, type MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { createBuckheadLibraryFar, LIBRARY_FRAME, SAIL_TOP, WASH } from './buckhead-library';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }) {
  const material = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uAuburnNight;
}

describe('Buckhead Library in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('buckhead-library', true);
    const high = createLandmarkScene('buckhead-library', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(SAIL_TOP, 0);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(600);
    expect(low.bytes).toBeLessThanOrEqual(30 * 1024);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('leaves Low unpainted and weights every lit-mesh vertex', () => {
    const model = createLandmarkScene('buckhead-library', true);
    const [body, lit] = model.group.children as Mesh[];
    expect(body.geometry.getAttribute('aSurface')).toBeUndefined();
    const wash = lit.geometry.getAttribute('aWash');
    expect(wash.count).toBe(lit.geometry.getAttribute('position').count);
    const weights = new Set(Array.from({ length: wash.count }, (_, i) => Number(wash.getX(i).toFixed(2))));
    expect(weights.has(WASH.lamp)).toBe(true);
    expect(weights.has(Number(WASH.canopy.toFixed(2)))).toBe(true);
    model.dispose();
  });

  it('turns its canopies, glass and lamps on and off with Night at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('buckhead-library', low);
      const night = nightUniform(model);
      model.setNight(1);
      expect(night.value).toBe(1);
      model.setNight(0);
      expect(night.value).toBe(0);
      model.dispose();
    }
  });

  it('faces north-northeast toward Buckhead Avenue', () => {
    const [c, s] = LIBRARY_FRAME.axis;
    // The front normal (local +z) in east/south terms is (-s, c).
    expect(-s).toBeGreaterThan(.2);
    expect(c).toBeLessThan(-.8);
  });

  it.each([true, false])('carries the sails on every portal (low=%s)', low => {
    const model = createLandmarkScene('buckhead-library', low);
    model.group.updateMatrixWorld(true);
    const [body, lit] = model.group.children as Mesh[];
    const position = body.geometry.getAttribute('position'), colors = body.geometry.getAttribute('color');
    const steel = new Color('#25272a'), color = new Color();
    for (const x of [-17.4, -8.4, .6]) {
      // The highest steel at the portal head, and the highest sail underside above that spot.
      let head = 0;
      for (let i = 0; i < position.count; i++) {
        color.fromBufferAttribute(colors, i);
        if (Math.abs(color.r - steel.r) + Math.abs(color.g - steel.g) + Math.abs(color.b - steel.b) > .01) continue;
        if (Math.hypot(position.getX(i) - x, position.getZ(i) - 32.5) < .4) head = Math.max(head, position.getY(i));
      }
      const hits = new Raycaster(new Vector3(x, 4, 32.5), new Vector3(0, 1, 0)).intersectObject(lit);
      expect(hits.length, `sail over ${x}`).toBeGreaterThan(0);
      expect(Math.abs(hits[hits.length - 1].point.y - head), `support at ${x}`).toBeLessThan(.35);
    }
    model.dispose();
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createBuckheadLibraryFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
