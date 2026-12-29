import { Box3, Color, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { measureLandmark } from '../landmark-scene';
import {
  BRICK, CREST, createDillards, createDillardsFar, createDillardsLab, createDillardsPlatform, GLASS, PAVILION, PLAN, PLATFORM,
} from './dillards';

/** The first surface a ray meets: how far off it is and whether it is glass or the plain east brick. */
function probe(low: boolean, from: [number, number, number], toward: [number, number, number]) {
  const model = createDillards(low);
  model.group.updateMatrixWorld(true);
  const hit = new Raycaster(new Vector3(...from), new Vector3(...toward)).intersectObject(model.group, true)[0];
  const color = new Color().fromBufferAttribute((hit.object as Mesh).geometry.getAttribute('color'), hit.face!.a);
  const is = (hex: string) => new Color(hex).toArray().every((v, i) => Math.abs(v - color.toArray()[i]) < .02);
  return { at: hit.point, glass: is(GLASS), eastBrick: is(BRICK) };
}

/** The height of the platform straight under a plan point, or null where there is none. */
function platformTop(low: boolean, x: number, z: number) {
  const { group } = createDillardsPlatform(low);
  group.updateMatrixWorld(true);
  return new Raycaster(new Vector3(x, 30, z), new Vector3(0, -1, 0)).intersectObject(group, true)[0]?.point.y ?? null;
}

describe('Atlantic Station department store in the Model Lab', () => {
  it('stays inside its Low and High budgets', () => {
    const low = measureLandmark(createDillardsLab(true));
    const high = measureLandmark(createDillardsLab(false));
    // Body and lamps of the store, and the platform's one mesh. The stage is not counted.
    for (const model of [low, high]) expect(model.draws).toBe(3);
    expect(low.triangles).toBeLessThanOrEqual(1_800);
    expect(low.bytes).toBeLessThanOrEqual(100_000);
    expect(high.triangles).toBeLessThanOrEqual(7_500);
    low.dispose();
    high.dispose();
  });

  it.each([true, false])('starts the store at the deck and tops it at the bay crest (low=%s)', low => {
    const { group } = createDillards(low);
    const box = new Box3().setFromObject(group);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(CREST + .25, 1);
    expect(box.max.x - box.min.x).toBeLessThan(112);
    expect(box.max.z - box.min.z).toBeLessThan(104);
  });

  it('keeps Low unpainted and lights only at night', () => {
    const model = createDillards(true);
    for (const mesh of model.group.children as Mesh[]) expect(mesh.geometry.getAttribute('aSurface')).toBeUndefined();
    const lamps = (model.group.children[1] as Mesh).material as MeshLambertMaterial;
    expect(lamps.emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(lamps.emissiveIntensity).toBeGreaterThan(0);
  });

  it.each([true, false])('arches the Market, 17 1/2 Street and apron bays (low=%s)', low => {
    const middle = (PAVILION.north[0] + PAVILION.north[1]) / 2;
    // High draws a window grid, so probe a little off the middle.
    expect(probe(low, [-120, 11, PAVILION.west + .5], [1, 0, 0]).glass).toBe(true);
    expect(probe(low, [PAVILION.south + .5, 11, 120], [0, 0, -1]).glass).toBe(true);
    const apron = probe(low, [middle + .5, 11, -120], [0, 0, 1]);
    expect(apron.glass).toBe(true);
    expect(apron.at.z).toBeCloseTo(PLAN.north, 0);
  });

  // Above each springing line, where only the curved head can be glass.
  it.each([true, false])('rounds the heads of the Market, 17 1/2 Street, apron and Fowler windows (low=%s)', low => {
    const north = (PAVILION.north[0] + PAVILION.north[1]) / 2;
    const heads: [string, [number, number, number], [number, number, number]][] = [
      ['Market', [-120, 14.2, PAVILION.west + .5], [1, 0, 0]],
      ['17 1/2 Street', [PAVILION.south + .5, 14.2, 120], [0, 0, -1]],
      ['apron', [north + .5, 14.2, -120], [0, 0, 1]],
      ['Fowler bay', [120, 14.7, PAVILION.east + .4], [-1, 0, 0]],
      ['Fowler small', [120, 14.2, PAVILION.east - 9.4 + .4], [-1, 0, 0]],
    ];
    // Listed together, so a failure names every face that lost its head.
    expect(heads.filter(([, from, dir]) => !probe(low, from, dir).glass).map(([name]) => name)).toEqual([]);
  });

  it.each([true, false])('sets the small arched windows back above the Fowler strip (low=%s)', low => {
    // Above the strip: the raised bay in the middle and a window either side of it, on the store wall.
    for (const z of [PAVILION.east + .4, PAVILION.east - 9.4 + .4, PAVILION.east + 9.4 + .4]) {
      const hit = probe(low, [120, 13, z], [-1, 0, 0]);
      expect(hit.glass, `glass at ${z}`).toBe(true);
      expect(hit.at.x).toBeCloseTo(PLAN.mid, 0);
    }
    // The bay sits south of the wall's middle, with the longer run of windows to the north.
    expect(probe(low, [120, 13, PAVILION.east - 32.2 + .4], [-1, 0, 0]).glass).toBe(true);
    expect(probe(low, [120, 13, PAVILION.east + 20], [-1, 0, 0]).glass).toBe(false);
    // Below it: plain brick on the strip's face, from the deck up.
    for (const z of [-5, PAVILION.east, 40]) {
      for (const y of [1.5, 3.5, 5]) {
        const hit = probe(low, [120, y, z], [-1, 0, 0]);
        expect(hit.eastBrick, `brick at ${y}, ${z}`).toBe(true);
        expect(hit.at.x).toBeCloseTo(PLAN.east, 1);
      }
    }
  });

  it.each([true, false])('stands the platform below the deck, outside the wall (low=%s)', low => {
    const box = new Box3().setFromObject(createDillardsPlatform(low).group);
    expect(box.max.y).toBeCloseTo(PLATFORM.top + 1, 3);
    expect(box.min.y).toBeCloseTo(PLATFORM.ground, 3);
    expect(box.min.x).toBeGreaterThan(PLAN.east - .75);
    expect(box.max.z).toBeLessThanOrEqual(PLAN.south);
  });

  it.each([true, false])('has a level deck with an opening, sloping down to the north (low=%s)', low => {
    expect(platformTop(low, 68, 40)).toBeCloseTo(PLATFORM.top, 2);
    expect(platformTop(low, 58, 38), 'the opening').toBeNull();
    const north = platformTop(low, 56, 2)!, near = platformTop(low, 56, 16)!;
    expect(north).toBeLessThan(near - 1);
    expect(near).toBeLessThan(PLATFORM.top);
    expect(north).toBeGreaterThan(PLATFORM.northTop - .01);
  });

  it.each([true, false])('puts no rim across the join of the slope and the level deck (low=%s)', low => {
    const { group } = createDillardsPlatform(low);
    group.updateMatrixWorld(true);
    // A level ray just above the deck, both ways across the join at z = PLATFORM.turn.
    for (const x of [54.5, 56.5, 58.5]) {
      for (const [from, dir] of [[PLATFORM.turn - 3, 1], [PLATFORM.turn + 3, -1]]) {
        const ray = new Raycaster(new Vector3(x, PLATFORM.top + .5, from), new Vector3(0, 0, dir), 0, 6);
        expect(ray.intersectObject(group, true), `x ${x}, heading ${dir}`).toHaveLength(0);
      }
    }
  });

  it.each([true, false])('closes the back and top of all four raised parapets (low=%s)', low => {
    const inset = .2;
    const bays: [string, number, number][] = [
      ['Market', PLAN.west + inset, PAVILION.west + .3],
      ['17 1/2 Street', PAVILION.south + .3, PLAN.south - inset],
      ['apron', (PAVILION.north[0] + PAVILION.north[1]) / 2 + .3, PLAN.north + inset],
      ['Fowler', PLAN.mid - inset, PAVILION.east + .3],
    ];
    const open = bays.filter(([, x, z]) => !(probe(low, [x, 40, z], [0, -1, 0]).at.y > CREST));
    expect(open.map(([name]) => name)).toEqual([]);
  });

  it.each([true, false])('leaves open bays between columns under the platform (low=%s)', low => {
    const { group } = createDillardsPlatform(low);
    group.updateMatrixWorld(true);
    const hits = (z: number) => new Raycaster(new Vector3(120, -9, z), new Vector3(-1, 0, 0)).intersectObject(group, true);
    expect(hits(31)).toHaveLength(0);
    expect(hits(41).length).toBeGreaterThan(0);
    expect(createDillardsPlatform(low).group.children).toHaveLength(1);
  });

  it.each([true, false])('builds only finite triangles with an area (low=%s)', low => {
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (const { group } of [createDillards(low), createDillardsPlatform(low)]) {
      for (const mesh of group.children as Mesh[]) {
        const position = mesh.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i += 3) {
          a.fromBufferAttribute(position, i);
          b.fromBufferAttribute(position, i + 1);
          c.fromBufferAttribute(position, i + 2);
          const area = b.sub(a).cross(c.sub(a)).length() / 2;
          expect(Number.isFinite(area) && area > 1e-4, `${mesh.name} triangle ${i / 3}: ${area}`).toBe(true);
        }
      }
    }
  });

  it('has a far form under 100 triangles', () => {
    const mesh = createDillardsFar().children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(100);
  });
});
