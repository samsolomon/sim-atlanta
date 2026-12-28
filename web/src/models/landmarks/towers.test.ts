import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { createLandmarkScene, LANDMARKS, type LandmarkKind } from '../landmark-scene';
import { BUCKHEAD_GRAND_HEIGHT, buckheadGrandFar } from './buckhead-grand';
import { PARAMOUNT_HEIGHT, paramountFar } from './paramount';
import { PARK_AVENUE_HEIGHT, parkAvenueFar } from './park-avenue';
import { RITZ_HEIGHT, ritzResidencesFar } from './ritz-residences';
import { waldorfFar, WALDORF_HEIGHT } from './waldorf';

// [id, height, Low triangles ceiling, Low bytes ceiling]
const TOWERS: [LandmarkKind, number, number, number][] = [
  ['waldorf', WALDORF_HEIGHT, 1_500, 60_000],
  ['ritz-residences', RITZ_HEIGHT, 1_500, 60_000],
  ['park-avenue', PARK_AVENUE_HEIGHT, 1_500, 60_000],
  ['paramount', PARAMOUNT_HEIGHT, 1_500, 60_000],
  ['buckhead-grand', BUCKHEAD_GRAND_HEIGHT, 1_500, 60_000],
];

describe.each(TOWERS)('%s in the Model Lab', (id, height, triangles, bytes) => {
  it('keeps its height, two draws and the tier budgets', () => {
    const low = createLandmarkScene(id, true), high = createLandmarkScene(id, false);
    console.log(`${id}: low ${low.triangles} tris ${low.bytes} B, high ${high.triangles} tris ${high.bytes} B`);
    for (const model of [low, high]) {
      expect(new Box3().setFromObject(model.group).max.y).toBeCloseTo(height, 1);
      expect(model.draws).toBe(2);
    }
    expect(low.triangles).toBeLessThanOrEqual(triangles);
    expect(low.bytes).toBeLessThanOrEqual(bytes);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 8);
    low.dispose();
    high.dispose();
  });

  it('keeps lit panes dark until night and uses no textures', () => {
    const model = createLandmarkScene(id, true);
    const materials = model.group.children.map(mesh => (mesh as Mesh).material as MeshLambertMaterial);
    expect(materials.every(material => material.map === null && material.emissiveMap === null)).toBe(true);
    expect(materials[1].emissiveIntensity).toBe(0);
    model.setNight(1);
    expect(materials[1].emissiveIntensity).toBeGreaterThan(0);
    model.dispose();
  });
});

describe('the far form every tower shares', () => {
  it('is one 12-triangle box in the landmark material, reused by all five', () => {
    const forms = [waldorfFar, ritzResidencesFar, parkAvenueFar, paramountFar, buckheadGrandFar]
      .map(far => far().children[0] as Mesh);
    for (const mesh of forms) {
      expect(mesh.geometry).toBe(forms[0].geometry);
      expect(mesh.material).toBeInstanceOf(StaticLandmarkMaterial);
    }
    expect(forms[0].geometry.getAttribute('position').count / 3).toBe(12);
    const bytes = Object.values(forms[0].geometry.attributes).reduce((n, attribute) => n + attribute.array.byteLength, 0);
    expect(bytes).toBe(648);
  });
});

describe('the five towers together', () => {
  it('stay at the documented Low triangles and inside the 250 KB cap', () => {
    const forms = TOWERS.map(([id]) => createLandmarkScene(id, true));
    const total = (key: 'triangles' | 'bytes') => forms.reduce((sum, form) => sum + form[key], 0);
    // The figure in the handoffs. A change here must change them too.
    expect(total('triangles')).toBe(3_953);
    expect(total('bytes')).toBeLessThanOrEqual(250_000);
    forms.forEach(form => form.dispose());
  });

  it('offer only views the Lab has buttons for, with the photo angle as the opening view', () => {
    for (const [id] of TOWERS) expect(Object.keys(LANDMARKS[id].views)).toEqual(Object.keys(LANDMARKS.sovereign.views));
  });
});

/** The first surface a level ray meets, fired from 40 m out along a tower's own axis (before its turn). */
function firstHit(id: LandmarkKind, turn: number, from: [number, number], y: number, low: boolean) {
  const model = createLandmarkScene(id, low);
  model.group.updateMatrixWorld(true);
  const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180);
  const world = ([x, z]: [number, number], h: number) => new Vector3(x * c - z * s, h, x * s + z * c);
  const length = Math.hypot(...from);
  const direction = world([-from[0] / length, -from[1] / length], 0);
  const [hit] = new Raycaster(world(from, y), direction).intersectObjects(model.group.children);
  return { distance: hit.distance, lit: hit.object === model.group.children[1], dispose: model.dispose };
}

describe.each([true, false])('surfaces that must be seen (low: %s)', low => {
  it('shows the lit Paramount entrance in front of its podium wall', () => {
    const hit = firstHit('paramount', -27, [-40, 0], 4, low);
    expect(hit.lit).toBe(true);
    expect(hit.distance).toBeCloseTo(40 - 16.2, 1);
    hit.dispose();
  });

  it('closes the back of the round head on the Park Avenue crown', () => {
    const hit = firstHit('park-avenue', 33, [0, -40], 145.5, low);
    expect(hit.distance).toBeCloseTo(40 - 8, 1);
    hit.dispose();
  });
});

/**
 * A floor line stands a few centimetres in front of the panes, so one that crosses a lit bay splits it
 * in two. Recesses and balconies stand further out (0.2 m or more) and may hide a pane.
 */
describe.each(['ritz-residences', 'paramount'] as const)('%s lit bays', id => {
  it.each([true, false])('are not split by a floor line (low: %s)', low => {
    const model = createLandmarkScene(id, low);
    model.group.updateMatrixWorld(true);
    const panes = (model.group.children[1] as Mesh).geometry.getAttribute('position');
    const ray = new Raycaster();
    let split = 0;
    for (let i = 0; i < panes.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => new Vector3().fromBufferAttribute(panes, i + k));
      const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize();
      const centre = a.clone().add(b).add(c).divideScalar(3);
      const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y);
      for (let k = 1; k < 10; k++) {
        const at = centre.clone().setY(lo + (hi - lo) * k / 10);
        ray.set(at.addScaledVector(normal, 5), normal.clone().negate());
        const [hit] = ray.intersectObjects(model.group.children);
        if (hit && hit.object !== model.group.children[1] && hit.distance > 4.9 && hit.distance < 4.999) { split++; break; }
      }
    }
    expect(split).toBe(0);
    model.dispose();
  });
});
