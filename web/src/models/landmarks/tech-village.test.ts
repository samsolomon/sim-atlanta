import { Box3, BufferGeometry, Color, Mesh, MeshLambertMaterial, Plane, Raycaster, Vector3 } from 'three';
import { SURFACE_KINDS } from '../../materials';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { BRICK, COLUMNS, createTechVillageFar, DRIVE, GLASS, PENTHOUSE_TOP, ROOF, SILVER, VILLAGE_FRAME } from './tech-village';

describe('Atlanta Tech Village in the Model Lab', () => {
  it('stays inside its Low and High budgets, in two draws at both tiers', () => {
    const low = createLandmarkScene('tech-village', true);
    const high = createLandmarkScene('tech-village', false);
    expect(low.draws).toBe(2);
    expect(high.draws).toBe(2);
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
    // Straight up from inside the drive. Under the building the ceiling is the drive's own; past the
    // glazed face at x = 19.6, out to the brick line, it is the soffit under the lowest silver band.
    for (const [x, z, height] of [[13.5, -8, DRIVE.height], [17, -12, DRIVE.height], [19.3, -8, DRIVE.height],
      [20.2, -3, DRIVE.open], [21, -8, DRIVE.open], [23.5, -14, DRIVE.open]]) {
      const up = probe(low, [x, 2, z], [0, 1, 0]);
      expect(2 + up.distance, `ceiling over ${x}, ${z}`).toBeCloseTo(height, 3);
    }
  });

  it.each([true, false])('opens the drive on the brick side up to the lowest silver band (low=%s)', low => {
    const side = (y: number, z: number) => probe(low, [60, y, z], [-1, 0, 0]);
    // Under the 8 m band, from the corner back to the pier where the drive ends, no brick is left.
    for (const z of [-1, -2.5, -6, -10, -14.5])
      for (const y of [4.7, 6.6, 7.8]) expect(side(y, z).brick, `brick at ${y}, ${z}`).toBe(false);
    // The recessed floors end in a glazed face set in under the overhang, like the front.
    expect(side(6.6, -10).glass).toBe(true);
    expect(side(4.7, -10).silver).toBe(true);
    expect(60 - side(6.6, -10).distance).toBeCloseTo(19.6, 1);
    // Brick still hangs from the band upward, and behind the pier it runs to the ground.
    expect(side(8.6, -10).brick).toBe(true);
    for (const y of [1, 4.7, 8.6]) expect(side(y, -16.2).brick, `pier at ${y}`).toBe(true);
    // A soffit closes the cut at the band's underside, and a silver return edges it.
    for (const [x, z] of [[20.3, -6], [21.5, -10], [23, -14], [20, -2]]) {
      expect(6 + probe(low, [x, 6, z], [0, 1, 0]).distance, `soffit over ${x}, ${z}`).toBeCloseTo(8, 3);
    }
    expect(side(8.15, -10).silver).toBe(true);
    // Nothing is open into the building behind the recess.
    expect(probe(low, [22, 6, -5], [0, 0, -1]).distance).toBeCloseTo(11, 1);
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

  it('paints the silver as library metal at High, in the two ordinary draws, under dark bronze glass', () => {
    const model = createLandmarkScene('tech-village', false);
    const silver = new Color(SILVER), color = new Color(), kind = SURFACE_KINDS.indexOf('metal');
    for (const mesh of model.group.children as Mesh<BufferGeometry, MeshLambertMaterial>[]) {
      expect(mesh.material).toBeInstanceOf(MeshLambertMaterial);
      const colors = mesh.geometry.getAttribute('color'), surface = mesh.geometry.getAttribute('aSurface');
      let painted = 0;
      // Both the bands (body) and the columns (lamps) carry it, and nothing else does.
      for (let i = 0; i < colors.count; i++) {
        if (surface.getX(i) !== kind) continue;
        painted++;
        color.fromBufferAttribute(colors, i);
        if (color.b <= color.r) throw new Error('metal on a warm vertex');
      }
      expect(painted).toBeGreaterThan(100);
    }
    model.dispose();
    expect(silver.b).toBeGreaterThan(silver.r);
    const glass = new Color(GLASS);
    expect(glass.r).toBeGreaterThan(glass.b);
    expect(glass.getHSL({ h: 0, s: 0, l: 0 }, 'srgb').l).toBeLessThan(.21);
  });

  it.each([true, false])('meets the top of every house wall with its roof (low=%s)', low => {
    const model = createLandmarkScene('tech-village', low);
    const vertices: { at: Vector3; white: boolean; metal: boolean }[] = [];
    const color = new Color(), is = (hex: string) => new Color(hex).toArray().every((v, i) => Math.abs(v - color.toArray()[i]) < .02);
    for (const mesh of model.group.children as Mesh[]) {
      const position = mesh.geometry.getAttribute('position'), colors = mesh.geometry.getAttribute('color');
      for (let i = 0; i < position.count; i++) {
        color.fromBufferAttribute(colors, i);
        vertices.push({ at: new Vector3().fromBufferAttribute(position, i), white: is('#e3e4e0'), metal: is('#6f767d') });
      }
    }
    model.dispose();
    const over = (v: Vector3, x: number, z: number) => Math.abs(v.x - x) < .001 && Math.abs(v.z - z) < .001;
    // Each house's walls, and how far its roof hangs past the last one.
    for (const [x0, x1, z0, z1, past] of [[-5, -.5, -23, -14, 0], [-.5, 4, -25, -16, .3], [-19, -14, -14, -9, .3], [11, 15.5, -25, -16, .3]]) {
      // The roof is the plane through its eave corners.
      const eave = [[x0 - .3, z0 - .3], [x0 - .3, z1 + .3], [x1 + past, z1 + .3], [x1 + past, z0 - .3]].map(([x, z]) => {
        const found = vertices.find(v => v.metal && over(v.at, x, z) && v.at.y > ROOF);
        expect(found, `eave corner ${x}, ${z}`).toBeDefined();
        return found!.at;
      });
      const plane = new Plane().setFromCoplanarPoints(eave[0], eave[1], eave[2]);
      expect(Math.abs(plane.distanceToPoint(eave[3])), 'flat roof').toBeLessThan(.01);
      const roofAt = (x: number, z: number) => -(plane.constant + plane.normal.x * x + plane.normal.z * z) / plane.normal.y;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) {
        // Every white vertex above the deck at this corner is the top of one of the house's two walls there.
        const tops = vertices.filter(v => v.white && over(v.at, x, z) && v.at.y > ROOF);
        expect(tops.length, `wall tops at ${x}, ${z}`).toBeGreaterThan(0);
        for (const { at } of tops) expect(Math.abs(at.y - roofAt(x, z)), `wall top ${at.y} at ${x}, ${z}`).toBeLessThan(.01);
      }
    }
  });

  it.each([true, false])('roofs each house with one slope (low=%s)', low => {
    // Heights straight down onto each house, at two points across its fall.
    const roofAt = (x: number, z: number) => 40 - probe(low, [x, 40, z], [0, -1, 0]).distance;
    expect(roofAt(-1, -18)).toBeGreaterThan(roofAt(-4.5, -18) + .5);
    expect(roofAt(3.5, -18)).toBeGreaterThan(roofAt(0, -18) + .5);
    expect(roofAt(-18.5, -11)).toBeGreaterThan(roofAt(-14.5, -11) + .5);
    expect(roofAt(14.8, -20)).toBeGreaterThan(roofAt(11.7, -20) + .5);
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
