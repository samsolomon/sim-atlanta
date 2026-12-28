import { Color, InstancedMesh, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createLandmarkScene } from '../landmark-scene';
import { GABLES, MALL, NOBU, ONE_PHIPPS, PATCHES, PYRAMIDS, TOWER_TOPS } from './phipps-plaza';
import { pointInRing } from '../../vignette/geom';

const price = (id: 'phipps-plaza' | 'phipps-plaza-far', low: boolean) => {
  const scene = createLandmarkScene(id, low);
  const out = { triangles: scene.triangles, draws: scene.draws, bytes: scene.bytes };
  scene.dispose();
  return out;
};

describe('Phipps Plaza lab group', () => {
  it('stays under the Low ceilings, with High at most six times Low', () => {
    const low = price('phipps-plaza', true), high = price('phipps-plaza', false);
    expect(low.triangles).toBeLessThanOrEqual(3500);
    expect(low.draws).toBeLessThanOrEqual(4);
    expect(low.bytes).toBeLessThanOrEqual(180_000);
    expect(high.draws).toBeLessThanOrEqual(4);
    expect(high.triangles).toBeLessThanOrEqual(low.triangles * 6);
  });

  it('has a far form under 100 triangles in one draw', () => {
    const far = price('phipps-plaza-far', true);
    expect(far.triangles).toBeLessThan(100);
    expect(far.draws).toBe(1);
  });

  it('builds every rooflight with its kerb resting on the roof beneath', () => {
    const rooflights = [
      ...PYRAMIDS.map(light => ({ light, glass: ['#62809a', '#7d98ab'] })),
      ...GABLES.map(light => ({ light, glass: ['#617f97', '#829cae'] })),
    ];
    for (const low of [true, false]) {
      const scene = createLandmarkScene('phipps-plaza', low);
      const vertices: { u: number; y: number; v: number; colour: Color }[] = [];
      scene.group.traverse(object => {
        if (!(object instanceof Mesh) || object instanceof InstancedMesh || object.userData.labOnly) return;
        const at = object.geometry.getAttribute('position'), colour = object.geometry.getAttribute('color');
        for (let i = 0; i < at.count; i++) vertices.push({
          u: at.getX(i), y: at.getY(i), v: at.getZ(i), colour: new Color(colour.getX(i), colour.getY(i), colour.getZ(i)),
        });
      });
      scene.dispose();
      const painted = (hexes: string[], [u0, v0, u1, v1]: number[]) => {
        const wanted = hexes.map(hex => new Color(hex));
        return vertices.filter(({ u, v, colour }) => u > u0 - 1 && u < u1 + 1 && v > v0 - 1 && v < v1 + 1
          && wanted.some(w => Math.abs(w.r - colour.r) + Math.abs(w.g - colour.g) + Math.abs(w.b - colour.b) < .012));
      };
      for (const { light, glass } of rooflights) {
        const name = `rooflight at ${light[0]},${light[1]}`;
        const kerb = painted(['#dad9d2'], light), panes = painted(glass, light);
        expect(kerb.length, `${name} kerb`).toBeGreaterThan(0);
        expect(panes.length, `${name} glass`).toBeGreaterThan(0);
        const foot = Math.min(...kerb.map(p => p.y));
        expect(Math.min(...panes.map(p => p.y)), `${name} glass above its kerb foot`).toBeGreaterThan(foot);
        const span = (values: number[]) => {
          const lo = Math.min(...values) + .05, hi = Math.max(...values) - .05;
          return Array.from({ length: 9 }, (_, i) => lo + (hi - lo) * i / 8);
        };
        for (const u of span(kerb.map(p => p.u))) for (const v of span(kerb.map(p => p.v))) {
          const roof = Math.max(...[...MALL, ...PATCHES].filter(({ plan }) => pointInRing(u, v, plan)).map(block => block.top));
          expect(foot, `${name} over the roof at ${u.toFixed(1)},${v.toFixed(1)}`).toBeCloseTo(roof, 3);
        }
      }
    }
  });

  it('closes both ends of every gabled rooflight above its eaves', () => {
    for (const low of [true, false]) {
      const scene = createLandmarkScene('phipps-plaza', low);
      scene.group.rotation.set(0, 0, 0); // cast in the mall's own frame
      scene.group.updateMatrixWorld(true);
      for (const [u0, v0, u1, v1, y] of GABLES) {
        const alongU = u1 - u0 > v1 - v0;
        const [lo, hi, mid] = alongU ? [u0, u1, (v0 + v1) / 2] : [v0, v1, (u0 + u1) / 2];
        for (const [end, direction] of [[lo, 1], [hi, -1]]) {
          const start = end - direction * .4, height = y + 1.6;
          const ray = new Raycaster(
            alongU ? new Vector3(start, height, mid) : new Vector3(mid, height, start),
            alongU ? new Vector3(direction, 0, 0) : new Vector3(0, 0, direction), 0, .6);
          expect(ray.intersectObject(scene.group, true).length, `rooflight at ${u0},${v0}, end ${end}`).toBeGreaterThan(0);
        }
      }
      scene.dispose();
    }
  });

  it('keeps the office tower taller than the hotel and the two footprints apart', () => {
    expect(TOWER_TOPS.onePhipps).toBeGreaterThan(TOWER_TOPS.nobu);
    const span = (ring: [number, number][]) => [Math.min(...ring.map(p => p[0])), Math.max(...ring.map(p => p[0]))];
    expect(span(NOBU)[1]).toBeLessThan(span(ONE_PHIPPS)[0] + 2);
  });
});
