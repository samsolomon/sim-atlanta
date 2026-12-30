import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene, type LandmarkKind } from '../landmark-scene';
import { ATLANTA_PLAZA_HEIGHT, ATLANTA_PLAZA_STEPS, MONARCH_HEIGHT, RESURGENS_HEIGHT, TOWER_PLACE_HEIGHT,
  atlantaPlazaFar, monarchTowerFar, resurgensPlazaFar, towerPlaceFar, towerPlacePlan } from './buckhead-offices';

const TOWERS: [LandmarkKind, number][] = [
  ['atlanta-plaza', ATLANTA_PLAZA_HEIGHT], ['tower-place-100', TOWER_PLACE_HEIGHT],
  ['monarch-tower', MONARCH_HEIGHT], ['resurgens-plaza', RESURGENS_HEIGHT],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height) => {
  it('keeps its height, two draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 1);
      expect(model.draws).toBe(2);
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

  it('lights Tower Place’s vertical strips green without adding a draw', () => {
    const model = createLandmarkScene('tower-place-100', true);
    const lamps = model.group.children[1] as Mesh;
    const material = lamps.material as MeshLambertMaterial;
    const count = material.userData.greenVertices as number;
    // 4 flat faces x 3 strips and 4 long faces x 4 strips, two triangles each.
    expect(count).toBe(28 * 6);
    const at = lamps.geometry.getAttribute('position');
    for (let i = 0; i < count; i++) expect(at.getY(i)).toBeGreaterThanOrEqual(24);
    expect(model.draws).toBe(2);
    model.dispose();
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
