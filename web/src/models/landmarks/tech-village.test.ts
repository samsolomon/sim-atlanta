import { Box3, Color, Mesh, MeshLambertMaterial, MeshPhongMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { BRICK, COLUMNS, createTechVillageFar, DRIVE, GLASS, PENTHOUSE_TOP, ROOF, SILVER, VILLAGE_FRAME } from './tech-village';

describe('Atlanta Tech Village in the Model Lab', () => {
  it('stays inside its Low and High budgets, with a third draw for the silver at High', () => {
    const low = createLandmarkScene('tech-village', true);
    const high = createLandmarkScene('tech-village', false);
    expect(low.draws).toBe(2);
    expect(high.draws).toBe(3);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(PENTHOUSE_TOP, 3);
      model.dispose();
    }
    expect(low.triangles).toBeLessThanOrEqual(1_300);
    expect(low.bytes).toBeLessThanOrEqual(72_000);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('keeps Low unpainted and lights only at night', () => {
    const model = createLandmarkScene('tech-village', true);
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });

  it('stands the roof shade on posts at both tiers', () => {
    for (const low of [true, false]) {
      const model = createLandmarkScene('tech-village', low);
      const position = (model.group.children[0] as Mesh).geometry.getAttribute('position');
      const feet = new Set<string>();
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), z = position.getZ(i);
        if (Math.abs(position.getY(i) - (ROOF - .7)) < .01 && Math.abs(Math.abs(x - 5) - .12) < .01) feet.add(z.toFixed(1));
      }
      expect(feet.size).toBeGreaterThanOrEqual(4);
      model.dispose();
    }
  });

  /** The colour of the first surface a ray meets, and how far off it is. */
  function probe(low: boolean, from: [number, number, number], toward: [number, number, number]) {
    const model = createLandmarkScene('tech-village', low);
    model.group.updateMatrixWorld(true);
    const hit = new Raycaster(new Vector3(...from), new Vector3(...toward)).intersectObject(model.group, true)[0];
    const colors = (hit.object as Mesh).geometry.getAttribute('color');
    const color = new Color().fromBufferAttribute(colors, hit.face!.a);
    model.dispose();
    const is = (hex: string) => new Color(hex).toArray().every((v, i) => Math.abs(v - color.toArray()[i]) < .02);
    return { distance: hit.distance, silver: is(SILVER), glass: is(GLASS), brick: is(BRICK) };
  }

  it.each([true, false])('carries the bands and ribbon glass down the whole Lenox side (low=%s)', low => {
    for (const z of [-30, -24, -15]) {
      const at = (y: number) => probe(low, [-45, y, z], [1, 0, 0]);
      for (const y of [4.7, 8.6, 12.7, 16.8]) expect(at(y).silver, `band ${y} at ${z}`).toBe(true);
      for (const y of [2.1, 6.6, 10.7, 14.8, 18.8]) expect(at(y).glass, `glass ${y} at ${z}`).toBe(true);
    }
  });

  it('names the building on the Lenox side as well as the front', () => {
    const model = createLandmarkScene('tech-village', false);
    const position = (model.group.children[0] as Mesh).geometry.getAttribute('position');
    let marks = 0;
    for (let i = 0; i < position.count; i++) {
      if (position.getX(i) < -27.7 && position.getY(i) > 20.2 && position.getY(i) < 21.4) marks++;
    }
    expect(marks).toBeGreaterThan(100);
    model.dispose();
  });

  it.each([true, false])('drives in under the southeast end past a round column (low=%s)', low => {
    for (const x of [13.5, 17]) {
      const through = probe(low, [x, 2, 20], [0, 0, -1]);
      expect(20 - through.distance, `open to the back at ${x}`).toBeLessThanOrEqual(DRIVE.z + .1);
      expect(through.brick).toBe(false);
    }
    const [x, z] = COLUMNS[COLUMNS.length - 1];
    const column = probe(low, [x, 2, 20], [0, 0, -1]);
    expect(column.silver).toBe(true);
    expect(20 - column.distance).toBeCloseTo(z + (low ? .48 : .48 * Math.sin(Math.PI * .4)), 0);
  });

  it.each([true, false])('roofs the whole drive, out to the slanting southeast wall (low=%s)', low => {
    // Straight up from inside the drive; (21, -8) and (23.5, -14) lie between x = 19.6 and that wall.
    for (const [x, z] of [[13.5, -8], [17, -12], [21, -8], [23.5, -14], [20.2, -3]]) {
      const up = probe(low, [x, 2, z], [0, 1, 0]);
      expect(2 + up.distance, `ceiling over ${x}, ${z}`).toBeCloseTo(DRIVE.height, 3);
    }
  });

  it.each([true, false])('keeps brick to the southeast side and the back (low=%s)', low => {
    expect(probe(low, [0, 6.6, -60], [0, 0, 1]).glass).toBe(true);
    expect(probe(low, [0, 8.6, -60], [0, 0, 1]).brick).toBe(true);
    expect(probe(low, [60, 8.6, -30], [-1, 0, 0]).brick).toBe(true);
    const model = createLandmarkScene('tech-village', low);
    const brick = new Color(BRICK), color = new Color();
    for (const mesh of model.group.children as Mesh[]) {
      const position = mesh.geometry.getAttribute('position'), colors = mesh.geometry.getAttribute('color');
      for (let i = 0; i < position.count; i++) {
        color.fromBufferAttribute(colors, i);
        if (Math.hypot(color.r - brick.r, color.g - brick.g, color.b - brick.b) > .02) continue;
        expect(position.getX(i) > 19 || position.getZ(i) < -31).toBe(true);
      }
    }
    model.dispose();
  });

  it('finishes the silver as a matte metal under dark bronze glass', () => {
    const model = createLandmarkScene('tech-village', false);
    const metal = (model.group.children[2] as Mesh).material as MeshPhongMaterial;
    expect(metal).toBeInstanceOf(MeshPhongMaterial);
    expect(metal.shininess).toBeLessThan(20);
    model.dispose();
    const glass = new Color(GLASS);
    expect(glass.r).toBeGreaterThan(glass.b);
    expect(glass.getHSL({ h: 0, s: 0, l: 0 }, 'srgb').l).toBeLessThan(.21);
  });

  it('faces southwest toward Piedmont Road', () => {
    const [c, s] = VILLAGE_FRAME.axis;
    // The front normal (local +z) in east/south terms is (-s, c).
    expect(-s).toBeLessThan(-.5);
    expect(c).toBeGreaterThan(.7);
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createTechVillageFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
