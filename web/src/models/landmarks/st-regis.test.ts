import { Box3, Color, type Group, Mesh, type MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { CHIMNEY_TOP, createStRegisFar, EAVE, REGIS_FRAME, WASH } from './st-regis';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }) {
  const material = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uLabNight;
}

describe('The St. Regis in the Model Lab', () => {
  it('stays inside its Low and High budgets with two draws', () => {
    const low = createLandmarkScene('st-regis', true);
    const high = createLandmarkScene('st-regis', false);
    for (const model of [low, high]) {
      expect(model.draws).toBe(2);
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(CHIMNEY_TOP, 3);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(900);
    expect(low.bytes).toBeLessThanOrEqual(45 * 1024);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('leaves Low unpainted and weights every lit-mesh vertex', () => {
    const model = createLandmarkScene('st-regis', true);
    const [body, lit] = model.group.children as Mesh[];
    expect(body.geometry.getAttribute('aSurface')).toBeUndefined();
    const wash = lit.geometry.getAttribute('aWash');
    expect(wash.count).toBe(lit.geometry.getAttribute('position').count);
    const weights = new Set(Array.from({ length: wash.count }, (_, i) => Number(wash.getX(i).toFixed(2))));
    expect(weights.has(WASH.dark)).toBe(true);
    expect(weights.has(Number(WASH.crown.toFixed(2)))).toBe(true);
    model.dispose();
  });

  it('turns its floodlights and windows on and off with Night at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('st-regis', low);
      const night = nightUniform(model);
      model.setNight(1);
      expect(night.value).toBe(1);
      model.setNight(0);
      expect(night.value).toBe(0);
      model.dispose();
    }
  });

  it('faces north-northeast toward West Paces Ferry Road', () => {
    const [c, s] = REGIS_FRAME.axis;
    // The front normal (local +z) in east/south terms is (-s, c).
    expect(-s).toBeGreaterThan(.2);
    expect(c).toBeLessThan(-.8);
  });

  it.each([true, false])('lights each arched crown window as one opening (low=%s)', low => {
    const model = createLandmarkScene('st-regis', low);
    const [, lit] = model.group.children as Mesh[];
    const position = lit.geometry.getAttribute('position'), wash = lit.geometry.getAttribute('aWash');
    // Where the pavilions' arched heads spring from their panes, both pieces share corners.
    const corners = new Map<string, Set<number>>();
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getY(i) - 79.4) > .02) continue;
      const key = [position.getX(i), position.getZ(i)].map(v => v.toFixed(1)).join();
      corners.set(key, (corners.get(key) ?? new Set()).add(wash.getX(i)));
    }
    expect(corners.size).toBeGreaterThan(10);
    for (const [key, weights] of corners) expect(weights.size, key).toBe(1);
    model.dispose();
  });

  it.each([true, false])('closes both sides of every dormer (low=%s)', low => {
    const model = createLandmarkScene('st-regis', low);
    model.group.updateMatrixWorld(true);
    const [body] = model.group.children as Mesh[];
    // Centre, half width and height of each dormer; Low keeps the small ones on the street side only.
    for (const [x, half, height] of [[-24, 2.6, 4], [-9.4, 1.3, 2.4], [0, 1.3, 2.4], [9.4, 1.3, 2.4], [24, 2.6, 4]]) {
      for (const side of low && half < 2 ? [1] : [1, -1]) {
        // Just behind the front, between the main roof and the dormer's own eave.
        const z = side * 11.2, y = (EAVE + 2 * (12 - 11.2) + EAVE + height) / 2;
        for (const end of [-1, 1]) {
          const from = new Vector3(x + end * (half + .5), y, z);
          const [hit] = new Raycaster(from, new Vector3(-end, 0, 0)).intersectObject(body);
          expect(hit?.distance, `dormer ${x} side ${side} end ${end}`).toBeCloseTo(.5, 3);
        }
      }
    }
    model.dispose();
  });

  it('washes the shaft dimly, about a fifth of the crown, with no step above the base', () => {
    const model = createLandmarkScene('st-regis', true);
    const [, lit] = model.group.children as Mesh[];
    const position = lit.geometry.getAttribute('position'), wash = lit.geometry.getAttribute('aWash');
    /** The stone weights drawn at one height by the walls spanning `from` to `to`. */
    const weights = (from: number, to: number, at: number) => {
      const found: number[] = [];
      for (let i = 0; i < position.count; i += 3) {
        const ys = [0, 1, 2].map(k => position.getY(i + k));
        if (Math.min(...ys) !== from || Math.max(...ys) !== to) continue;
        ys.forEach((y, k) => { if (y === at) found.push(wash.getX(i + k)); });
      }
      return found.reduce((a, b) => a + b, 0) / found.length;
    };
    const crown = weights(71, 83, 71), foot = weights(26, 71, 26), head = weights(26, 71, 71);
    for (const shaft of [foot, head]) {
      expect(shaft / crown).toBeGreaterThan(.18);
      expect(shaft / crown).toBeLessThan(.36);
    }
    expect(Math.abs(weights(0, 26, 26) - foot)).toBeLessThan(.1);
    expect(Math.abs(weights(0, 26, 0))).toBeGreaterThan(Math.abs(weights(0, 26, 26)));
    expect(WASH.lit).toBeGreaterThan(0);
    model.dispose();
  });

  it('closes all four sides of the High fountain basin', () => {
    const model = createLandmarkScene('st-regis', false);
    model.group.updateMatrixWorld(true);
    const body = model.group.children[0] as Mesh;
    // Level with the water, looking out from just above it in each direction.
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const from = new Vector3(dz ? 2.5 : 0, .55, dx ? 33.8 : 32.5);
      const hit = new Raycaster(from, new Vector3(dx, 0, dz), 0, 6).intersectObject(body)[0];
      expect(hit, `${dx},${dz}`).toBeDefined();
    }
    model.dispose();
  });

  it('lays the Low fountain flush with the paving', () => {
    const model = createLandmarkScene('st-regis', true);
    const [body] = model.group.children as Mesh[];
    const position = body.geometry.getAttribute('position'), colors = body.geometry.getAttribute('color');
    const water = new Color('#5f98a8');
    let seen = 0;
    for (let i = 0; i < position.count; i++) {
      if (Math.hypot(colors.getX(i) - water.r, colors.getY(i) - water.g, colors.getZ(i) - water.b) > .01) continue;
      seen++;
      expect(position.getY(i)).toBeLessThan(.11);
    }
    expect(seen).toBeGreaterThan(0);
    model.dispose();
  });

  it('roofs the far form as wide as its walls', () => {
    const position = (createStRegisFar().children[0] as Mesh).geometry.getAttribute('position');
    let x = 0, z = 0;
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(position.getY(i) - EAVE) > .01) continue;
      x = Math.max(x, position.getX(i));
      z = Math.max(z, position.getZ(i));
    }
    const roof = new Set<string>();
    const colors = (createStRegisFar().children[0] as Mesh).geometry.getAttribute('color');
    const slate = new Color('#5c7b80');
    for (let i = 0; i < position.count; i++) {
      if (Math.hypot(colors.getX(i) - slate.r, colors.getY(i) - slate.g, colors.getZ(i) - slate.b) > .02) continue;
      if (Math.abs(position.getY(i) - EAVE) < .01) roof.add(`${Math.abs(position.getX(i))},${Math.abs(position.getZ(i))}`);
    }
    expect([x, z]).toEqual([32, 12]);
    expect([...roof]).toEqual(['32,12']);
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createStRegisFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
