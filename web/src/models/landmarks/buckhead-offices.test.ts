import { Box3, Group, Material, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { batchLandmarks } from '../../materials/landmark-batch';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, type LandmarkKind } from '../landmark-scene';
import { ATLANTA_PLAZA_HEIGHT, ATLANTA_PLAZA_MAIN, ATLANTA_PLAZA_OSM, ATLANTA_PLAZA_STEPS, MONARCH_GLAZING, MONARCH_HEIGHT, MONARCH_LOGGIA, MONARCH_PLAN, RESURGENS_HEIGHT, TOWER_PLACE_HEIGHT,
  atlantaPlazaFar, monarchTowerFar, resurgensPlazaFar, towerPlaceFar, towerPlacePlan } from './buckhead-offices';

const TOWERS: [LandmarkKind, number][] = [
  ['atlanta-plaza', ATLANTA_PLAZA_HEIGHT], ['tower-place-100', TOWER_PLACE_HEIGHT],
  ['monarch-tower', MONARCH_HEIGHT], ['resurgens-plaza', RESURGENS_HEIGHT],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height) => {
  it('keeps its height, draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 1);
      expect(model.draws).toBe(id === 'tower-place-100' ? 3 : 2);
    }
    expect(low.triangles).toBeLessThanOrEqual(1_500);
    // The ceiling the condominium towers keep (towers.test.ts).
    expect(low.bytes).toBeLessThanOrEqual(60_000);
    expect(high.triangles).toBeGreaterThanOrEqual(low.triangles * 1.9);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 5);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night and uses no textures', () => {
    const model = createLandmarkScene(id, true);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.every(m => m.map === null && m.emissiveMap === null)).toBe(true);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });
});

describe('the office towers as measured', () => {
  /** Height of the first surface under a point given in Atlanta Plaza's own axes. */
  const roofAt = (x: number, z: number) => {
    const model = createLandmarkScene('atlanta-plaza', true);
    model.group.updateMatrixWorld(true);
    const c = Math.cos(57.5 * Math.PI / 180), s = Math.sin(57.5 * Math.PI / 180);
    const [hit] = new Raycaster(new Vector3(x * c - z * s, 300, x * s + z * c), new Vector3(0, -1, 0)).intersectObjects(model.group.children);
    model.dispose();
    return hit.point.y;
  };

  it('steps the south end of Atlanta Plaza down a floor per bay', () => {
    for (const step of ATLANTA_PLAZA_STEPS) expect(roofAt(step.from + 2.7, 16)).toBeCloseTo(step.roof, 1);
    expect(roofAt(-35, 15)).toBeCloseTo(126, 1);
  });

  it.each([true, false])('keeps Tower Place’s green strips in City’s static batch (low: %s)', low => {
    const model = createLandmarkScene('tower-place-100', low);
    const strips = model.group.children[2] as Mesh;
    const material = strips.material as MeshLambertMaterial;
    // 4 flat faces x 3 strips and 4 long faces x 4 strips, two triangles each, and no shader hook.
    expect(strips.geometry.getAttribute('position').count).toBe(28 * 6);
    expect(material.onBeforeCompile).toBe(Material.prototype.onBeforeCompile);
    model.setNight(1);
    expect(material.emissive.g).toBeGreaterThan(material.emissive.r * 5);
    expect(material.emissiveIntensity).toBeGreaterThan(0);

    const container = new Group().add(model.group);
    const batches = batchLandmarks([{ group: model.group, setNight: model.setNight }], container, { syncFar: true });
    // Body, warm lamps and green strips: one draw by day and by night.
    expect(batches.stats).toMatchObject({ merged: 3, litWalls: 1, dayDraws: 1, nightDraws: 1, skipped: {} });
    // After City's night switch, one glow range of that draw is still green.
    model.setNight(1);
    batches.sync();
    const rgb = [...batches.cells.values()].flatMap(cell => cell.groups).flatMap(group => [...group.glow!.table.rgb.value]);
    const green = rgb.some((r, i) => i % 3 === 0 && rgb[i + 1] > .1 && rgb[i + 1] > r * 5 && rgb[i + 1] > rgb[i + 2] * 2);
    expect(green).toBe(true);
  });

  it('takes Atlanta Plaza’s plan from the mapped tower, way 536676279', () => {
    expect(ATLANTA_PLAZA_OSM.way).toBe(536676279);
    const xs = ATLANTA_PLAZA_OSM.ring.map(p => p[0]), zs = ATLANTA_PLAZA_OSM.ring.map(p => p[1]);
    const corners = [...ATLANTA_PLAZA_MAIN, ...ATLANTA_PLAZA_STEPS.map(s => [s.from, s.z])];
    for (const [x, z] of corners) {
      expect(x).toBeGreaterThanOrEqual(Math.min(...xs) - .5);
      expect(x).toBeLessThanOrEqual(Math.max(...xs) + .5);
      expect(z).toBeGreaterThanOrEqual(Math.min(...zs) - 1);
      expect(z).toBeLessThanOrEqual(Math.max(...zs) + .5);
    }
    // The stepped end reaches the mapped southern tip.
    expect(ATLANTA_PLAZA_STEPS.at(-1)!.from + 5.4).toBeCloseTo(Math.max(...xs), 0);
  });

  it('runs Monarch’s glazing and loggia nearly the length of its northeast face', () => {
    const along = (plan: [number, number][]) => Math.max(...plan.map(p => p[0])) - Math.min(...plan.map(p => p[0]));
    expect(along(MONARCH_GLAZING)).toBeGreaterThan(along(MONARCH_PLAN) * .75);
    expect(along(MONARCH_LOGGIA)).toBeGreaterThan(along(MONARCH_PLAN) * .7);
    // The glass stands proud of the stone all along.
    const stoneAt = (x: number) => -16 - 4 * (x + 25) / 37;
    for (const [x, z] of MONARCH_GLAZING.slice(0, 3)) expect(z).toBeLessThan(stoneAt(x));
  });

  it('cuts Tower Place’s long faces into teeth on High only', () => {
    expect(towerPlacePlan(true)).toHaveLength(8);
    expect(towerPlacePlan(false).length).toBeGreaterThan(40);
  });

  it('shares the one-box far form', () => {
    const forms = [atlantaPlazaFar, towerPlaceFar, monarchTowerFar, resurgensPlazaFar].map(far => far().children[0] as Mesh);
    for (const mesh of forms) expect(mesh.geometry).toBe(forms[0].geometry);
  });
});
