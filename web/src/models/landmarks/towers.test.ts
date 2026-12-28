import { Box3, Mesh, MeshLambertMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { StaticLandmarkMaterial } from '../../materials/landmark-batch';
import { createLandmarkScene, LANDMARKS, type LandmarkKind } from '../landmark-scene';
import { BUCKHEAD_GRAND_HEIGHT, buckheadGrandFar } from './buckhead-grand';
import { PARAMOUNT_HEIGHT, paramountFar } from './paramount';
import { PARK_AVENUE_HEIGHT, parkAvenueFar } from './park-avenue';
import { RITZ_HEIGHT, ritzResidencesFar } from './ritz-residences';
import { waldorfFar, WALDORF_HEIGHT, WALDORF_WINGS } from './waldorf';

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
    expect(total('triangles')).toBe(4_551);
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
describe.each(['ritz-residences', 'paramount', 'buckhead-grand'] as const)('%s lit bays', id => {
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
      if (hi - lo > 8) continue; // a mast or strut, not a bay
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

/** The first surface a ray meets on a tower, in the tower's own axes (before its turn). */
function probe(id: LandmarkKind, turn: number, low: boolean) {
  const model = createLandmarkScene(id, low);
  model.group.updateMatrixWorld(true);
  const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180);
  const world = (x: number, y: number, z: number) => new Vector3(x * c - z * s, y, x * s + z * c);
  return {
    model,
    hit: (from: [number, number, number], toward: [number, number, number]) =>
      new Raycaster(world(...from), world(...toward)).intersectObjects(model.group.children)[0],
    local: (p: Vector3) => ({ x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c }),
  };
}

describe.each([true, false])('Buckhead Grand as photographed (low: %s)', low => {
  it('has a one-sided roof: flat on the high end, sloping to a low bowed end', () => {
    const { model, hit } = probe('buckhead-grand', -27, low);
    const roof = (x: number) => hit([x, 200, 5.5], [0, -1, 0]).point.y;
    expect(roof(-14)).toBeCloseTo(124, 0);
    expect(roof(-7)).toBeCloseTo(124, 0);
    expect(roof(5)).toBeCloseTo(116, 0);
    expect(roof(18)).toBeCloseTo(108, 0);
    model.dispose();
  });

  it('has flat main faces', () => {
    const { model, hit } = probe('buckhead-grand', -27, low);
    for (const side of [-1, 1]) {
      // Between the balcony columns and clear of the mullions' few centimetres.
      const depths = [-12, -1.5, 11].map(x => hit([x, 50, side * 60], [0, 0, -side]).distance);
      for (const depth of depths) expect(Math.abs(depth - depths[0])).toBeLessThan(.2);
    }
    model.dispose();
  });

  it('carries the tip of its frame on the mast at the outer edge of the high end', () => {
    const { model, local } = probe('buckhead-grand', -27, low);
    const tip = new Vector3();
    for (const mesh of model.group.children as Mesh[]) {
      const at = mesh.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) if (at.getY(i) > tip.y) tip.fromBufferAttribute(at, i);
    }
    expect(local(tip).x).toBeLessThan(-16);
    model.dispose();
  });
});

describe.each([true, false])('Ritz-Carlton crown and base (low: %s)', low => {
  /** How far the first surface stands out from the west wall, at height y. */
  const proud = (hit: ReturnType<typeof probe>['hit'], y: number, z: number) => -21 - hit([-40, y, z], [1, 0, 0]).point.x;

  it('runs the glass wall and its floor lines up into the point, with no band', () => {
    const { model, hit } = probe('ritz-residences', 0, low);
    const heights = Array.from({ length: 60 }, (_, i) => 126 + i * .25);
    for (const y of heights.filter(y => y < 133)) expect(proud(hit, y, -2)).toBeLessThan(.17);
    const above = heights.filter(y => y > 133.5 && y < 141).map(y => proud(hit, y, -2));
    expect(above.some(out => out > .11)).toBe(true);
    model.dispose();
  });

  it('brings the glass down almost to the street', () => {
    const { model, hit } = probe('ritz-residences', 0, low);
    expect(proud(hit, 5, -23.8)).toBeGreaterThan(.02);
    model.dispose();
  });

  it('has the dark balcony column on the south face', () => {
    const { model, hit } = probe('ritz-residences', 0, low);
    for (const y of [90, 105, 120]) expect(hit([-11.5, y, 40], [0, 0, -1]).point.z).toBeGreaterThan(3.19);
    model.dispose();
  });
});

describe.each([true, false])('Waldorf entrance canopy (low: %s)', low => {
  it('springs from the podium wall', () => {
    const model = createLandmarkScene('waldorf', low);
    const at = (model.group.children[0] as Mesh).geometry.getAttribute('position');
    let hubs = 0;
    for (let i = 0; i < at.count; i++) {
      if (Math.abs(at.getY(i) - 6.2) > .01) continue;
      hubs++;
      const gap = Math.min(...WALDORF_WINGS.map(([ax, az], k) => {
        const [bx, bz] = WALDORF_WINGS[(k + 1) % WALDORF_WINGS.length];
        const t = Math.max(0, Math.min(1, ((at.getX(i) - ax) * (bx - ax) + (at.getZ(i) - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
        return Math.hypot(at.getX(i) - ax - (bx - ax) * t, at.getZ(i) - az - (bz - az) * t);
      }));
      expect(gap).toBeLessThan(.1);
    }
    expect(hubs).toBeGreaterThan(0);
    model.dispose();
  });
});

describe.each([true, false])('Buckhead Grand night colours (low: %s)', low => {
  it('glows white on the frame and roof lamps only, in the same two draws', () => {
    const model = createLandmarkScene('buckhead-grand', low);
    const lamps = model.group.children[1] as Mesh;
    const material = lamps.material as MeshLambertMaterial;
    const count = material.userData.frameVertices as number;
    const at = lamps.geometry.getAttribute('position');
    // The frame and lamps come first and reach the mast tip; every window after them is under the low roof.
    for (let i = 0; i < at.count; i++) {
      if (i < count) expect(at.getY(i)).toBeGreaterThanOrEqual(100);
      else expect(at.getY(i)).toBeLessThanOrEqual(108);
    }
    const shader = {
      uniforms: {} as Record<string, { value: number }>,
      vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <emissivemap_fragment>',
    };
    material.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.uFrameVertices.value).toBe(count);
    expect(shader.fragmentShader).toContain('if (vFrame > .5)');
    expect(model.draws).toBe(2);
    model.dispose();
  });
});
