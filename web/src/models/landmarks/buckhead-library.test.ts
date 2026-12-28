import { Box3, Color, type Group, Mesh, type MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { CANOPY, createBuckheadLibraryFar, JOINT, LIBRARY_FRAME, PINS, SAIL_TOP, sailPoint, SLATE, WASH } from './buckhead-library';

/** The night value the lit mesh's shader is actually handed. */
function nightUniform(model: { group: Group }) {
  const material = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
  const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
  material.onBeforeCompile(shader as never, null as never);
  return shader.uniforms.uLabNight;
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
    expect(weights.has(WASH.path)).toBe(true);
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

  /** OSM way 267772928 as mapped: east and south metres from its centroid. */
  const OSM: [number, number][] = [[20.3, -18.7], [10.9, 4.8], [12, 12.8], [6.5, 11.8], [4.4, 18.6], [2, 18.1], [-7.9, 51.3],
    [-26.1, 50.4], [-14.4, 10.9], [-18.8, 9.6], [-12.8, -17.7], [-10.3, -16.8], [-8.7, -22.2], [-10.9, -23.7], [6.2, -25.1],
    [6.5, -25.6], [20.6, -19.6]];

  /**
   * How far (m) the plan under the built roofs strays from the outline: the farthest any ground that
   * is in one and not the other lies from the outline. `flip` -1 mirrors the model east to west.
   */
  function stray(low: boolean, flip: 1 | -1) {
    const [c, s] = LIBRARY_FRAME.axis;
    const ring = OSM.map(([e, south]) => [e * c + south * s, -e * s + south * c]);
    const model = createLandmarkScene('buckhead-library', low);
    const body = model.group.children[0] as Mesh;
    const position = body.geometry.getAttribute('position'), colors = body.geometry.getAttribute('color');
    const color = new Color(), roofs: number[][][] = [];
    for (let i = 0; i < position.count; i += 3) {
      color.fromBufferAttribute(colors, i);
      const flat = (y: number, hex: string) => [0, 1, 2].every(k => Math.abs(position.getY(i + k) - y) < .05)
        && new Color(hex).toArray().every((v, k) => Math.abs(v - color.toArray()[k]) < .01);
      if (flat(7.5, '#d8d9d6') || flat(6.2, '#9aa1a4')) roofs.push([0, 1, 2].map(k => [position.getX(i + k), position.getZ(i + k)]));
    }
    model.dispose();
    const side = (a: number[], b: number[], x: number, z: number) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const covered = (x: number, z: number) => roofs.some(([a, b, d]) => {
      const turns = [side(a, b, x, z), side(b, d, x, z), side(d, a, x, z)];
      return turns.every(t => t >= 0) || turns.every(t => t <= 0);
    });
    let worst = 0;
    for (let x = -28; x <= 28; x += .4) {
      for (let z = -62; z <= 32; z += .4) {
        let mapped = false, near = Infinity;
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
          if ((a[1] > z) !== (b[1] > z) && x < a[0] + (z - a[1]) / dz * dx) mapped = !mapped;
          const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
          near = Math.min(near, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
        });
        if (covered(x * flip, z) !== mapped) worst = Math.max(worst, near);
      }
    }
    return worst;
  }

  it.each([true, false])('keeps the walls on the mapped outline, the right way round (low=%s)', low => {
    expect(stray(low, 1)).toBeLessThan(1.6);
    expect(stray(low, -1)).toBeGreaterThan(3);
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
    for (const [x, z] of PINS) {
      // Steel has to end on the underside of the upper sail, not merely near it.
      let head = 0;
      for (let i = 0; i < position.count; i++) {
        color.fromBufferAttribute(colors, i);
        if (Math.abs(color.r - steel.r) + Math.abs(color.g - steel.g) + Math.abs(color.b - steel.b) > .01) continue;
        if (Math.hypot(position.getX(i) - x, position.getZ(i) - z) < .4) head = Math.max(head, position.getY(i));
      }
      const hits = new Raycaster(new Vector3(x, 4, z), new Vector3(0, 1, 0)).intersectObject(lit);
      expect(hits.length, `sail over ${x}`).toBeGreaterThan(0);
      expect(Math.abs(hits[hits.length - 1].point.y - head), `support at ${x}`).toBeLessThan(.02);
    }
    model.dispose();
  });

  it('spreads each sail as a fan with an arched far edge', () => {
    const model = createLandmarkScene('buckhead-library', false);
    model.group.updateMatrixWorld(true);
    const lit = model.group.children[1] as Mesh;
    /** The highest sail drawn above a point of the upper sail. */
    const height = (t: number, u: number) => {
      const [x, , z] = sailPoint(0, t, u);
      const hits = new Raycaster(new Vector3(x, 4.3, z), new Vector3(0, 1, 0)).intersectObject(lit);
      return hits[hits.length - 1].point.y;
    };
    expect(height(.97, 0)).toBeGreaterThan((height(.97, -.45) + height(.97, .45)) / 2 + .8);
    const width = (t: number) => {
      const [a, , c] = sailPoint(0, t, -.5), [d, , f] = sailPoint(0, t, .5);
      return Math.hypot(d - a, f - c);
    };
    expect(width(1)).toBeGreaterThan(8 * width(0));
    model.dispose();
  });

  it('walls itself in one dark blue-grey slate with diagonal joints', () => {
    const slate = new Color(SLATE), joint = new Color(JOINT);
    expect(slate.b).toBeGreaterThan(slate.r);
    for (const low of [true, false]) {
      const model = createLandmarkScene('buckhead-library', low);
      const body = model.group.children[0] as Mesh;
      const position = body.geometry.getAttribute('position'), colors = body.geometry.getAttribute('color');
      const is = (i: number, c: Color) => Math.hypot(colors.getX(i) - c.r, colors.getY(i) - c.g, colors.getZ(i) - c.b) < .01;
      let joints = 0;
      for (let i = 0; i < position.count; i += 3) {
        // Every upright face of the two slate blocks is slate or joint: no scattered tiles.
        const ys = [0, 1, 2].map(k => position.getY(i + k));
        const behind = [0, 1, 2].every(k => position.getZ(i + k) < -9.5 && position.getY(i + k) <= 6.2);
        const upright = Math.max(...ys) - Math.min(...ys) > .2;
        if (behind && upright) expect(is(i, slate) || is(i, joint)).toBe(true);
        if (!is(i, joint)) continue;
        joints++;
        expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(.1);
      }
      if (low) expect(joints).toBe(0);
      else expect(joints).toBeGreaterThan(200);
      model.dispose();
    }
  });

  it('glows pale and cool under the sails, not amber', () => {
    const model = createLandmarkScene('buckhead-library', true);
    const lit = model.group.children[1] as Mesh;
    const position = lit.geometry.getAttribute('position'), colors = lit.geometry.getAttribute('color'), wash = lit.geometry.getAttribute('aWash');
    let sails = 0;
    for (let i = 0; i < position.count; i++) {
      // Everything lit above head height and out from the wall is sail or canopy.
      if (position.getY(i) < 3.4 || position.getZ(i) < 26) continue;
      sails++;
      expect(wash.getX(i)).toBeLessThan(0);
      expect(colors.getZ(i)).toBeGreaterThan(colors.getX(i));
    }
    expect(sails).toBeGreaterThan(20);
    model.dispose();
  });

  it('stands the sails beyond the east end of the building, leaving the street front clear', () => {
    // Local +x is west. The low tip is at the east frame's end, the wide end well past the wall at x = -14.
    const [tipX] = sailPoint(0, 0, 0), [endX] = sailPoint(0, 1, 0);
    expect(tipX).toBeLessThanOrEqual(-13);
    expect(endX).toBeLessThan(-24);
    // Nothing lit hangs over the facade or either frame, apart from the entrance canopy.
    const model = createLandmarkScene('buckhead-library', false);
    model.group.updateMatrixWorld(true);
    const lit = model.group.children[1] as Mesh;
    for (let x = -12; x <= 18; x += 2) {
      if (Math.abs(x - CANOPY.x) <= CANOPY.half + .2) continue;
      for (const z of [26, 28, 30, 32, 34]) {
        const hits = new Raycaster(new Vector3(x, 3.4, z), new Vector3(0, 1, 0)).intersectObject(lit);
        expect(hits.length, `${x},${z}`).toBe(0);
      }
    }
    model.dispose();
  });

  it.each([true, false])('shades the door with a V canopy running out to the street (low=%s)', low => {
    const model = createLandmarkScene('buckhead-library', low);
    model.group.updateMatrixWorld(true);
    const lit = model.group.children[1] as Mesh;
    const under = (x: number, z: number) =>
      new Raycaster(new Vector3(x, 2, z), new Vector3(0, 1, 0)).intersectObject(lit)[0]?.point.y ?? 0;
    for (const z of [26, 32, 38]) {
      const middle = under(CANOPY.x + .2, z), west = under(CANOPY.x + 4.2, z), east = under(CANOPY.x - 4.2, z);
      expect(middle).toBeGreaterThan(3);
      expect(west).toBeGreaterThan(middle + .8);
      expect(east).toBeGreaterThan(middle + .8);
    }
    model.dispose();
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createBuckheadLibraryFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
