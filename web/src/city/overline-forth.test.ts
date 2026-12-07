import { expect, it, vi } from 'vitest';
import { Mesh, Raycaster, Vector3 } from 'three';
import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { createDowntownTerrain } from '../terrain/model';
import { pointInRing, segDist, type P2 } from '../vignette/geom';
import { createForth, createOverline, FORTH, forthId, OVERLINE, overlineId } from './overline-forth';

const dir = new URL('../../../pipeline/prototypes/square-board/east-s7/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, dir));
const grid = new GroundGrid(JSON.parse(read('ground.json').toString()), Uint8Array.from(read('ground.i16')).buffer);
const context = JSON.parse(read('context.json').toString());
const site = (id: string) => context.buildings.find((b: { id: string }) => b.id === id);
const both = [[createOverline, overlineId], [createForth, forthId]] as const;

/** Highest drawn surface over a scene point. */
function top(model: NonNullable<ReturnType<typeof createOverline>>, x: number, z: number) {
  model.group.updateMatrixWorld(true);
  return new Raycaster(new Vector3(x, 200, z), new Vector3(0, -1, 0)).intersectObjects(model.group.children, false)[0]?.point.y;
}
/** Scene point for a spot in Overline's frame (u along the slab, v across it). */
const overline = (u: number, v: number): [number, number] => [2504.4 + .785 * u + .62 * v, -1570.2 - .62 * u + .785 * v];

it('replaces only its own footprint', () => {
  for (const [create, id] of both) {
    const own = site(id), other = { ...own, id: 'neighbour' };
    expect(create([other, own], own, grid)!.buildings).toEqual([other]);
    expect(create([other], other, grid)).toBeNull();
  }
});

it('steps Overline down northwards from the full-height slab', () => {
  const model = createOverline([site(overlineId)], site(overlineId), grid)!;
  const slab = top(model, ...overline(20, 11))!;
  const steps = Array.from({ length: OVERLINE.steps }, (_, k) => top(model, ...overline(50, -(k + .5) * OVERLINE.stepDepthM))!);
  steps.forEach((y, k) => expect(slab - y).toBeCloseTo((k + 1) * OVERLINE.stepM, 1));
  expect(overline(50, -45)[1]).toBeLessThan(overline(50, -3)[1]);
});

it('draws the windows outside the brick, not behind it', () => {
  // Overline's slab end faces +v (model frame: z is v).
  const slab = createOverline([site(overlineId)], site(overlineId), grid)!;
  const at = (slab.group.children[1] as Mesh).geometry.getAttribute('position');
  const near = (z: number) => Array.from({ length: at.count }, (_, i) => at.getZ(i)).filter(q => Math.abs(q - z) < .02).length;
  expect(near(22.07)).toBeGreaterThan(0);
  expect(near(21.93)).toBe(0);
  // Forth's base follows the mapped outline, so its lit panes all lie outside it.
  const forth = createForth([site(forthId)], site(forthId), grid)!;
  forth.group.updateMatrixWorld(true);
  const lamps = forth.group.children[1] as Mesh, p = new Vector3(), points = lamps.geometry.getAttribute('position');
  const all = Array.from({ length: points.count }, (_, i) => p.fromBufferAttribute(points, i).applyMatrix4(lamps.matrixWorld).clone());
  const floor = Math.min(...all.map(q => q.y));
  const base = all.filter(q => q.y < floor + FORTH.baseM - 3);
  expect(base.length).toBeGreaterThan(0);
  expect(base.filter(q => pointInRing(q.x, q.z, site(forthId).rings[0]))).toHaveLength(0);
});

it('stands the Forth tower on its brick base', () => {
  const model = createForth([site(forthId)], site(forthId), grid)!;
  const at = (u: number, v: number): [number, number] => [2539 + .539 * u - .842 * v, -1663 + .842 * u + .539 * v];
  const roof = top(model, ...at(14, -21))!, base = top(model, ...at(60, -21))!;
  const last = FORTH.sections[FORTH.sections.length - 1][0];
  expect(roof - base).toBeCloseTo(last - FORTH.baseM, 1);
});

it('keeps both clear of the rail strip beside the trail', () => {
  const trail = (context.roads as { name?: string; pts: P2[] }[]).filter(r => /eastside trail/i.test(r.name ?? ''));
  expect(trail.length).toBeGreaterThan(0);
  for (const [create, id] of both) {
    const model = create([site(id)], site(id), grid)!;
    model.group.updateMatrixWorld(true);
    const point = new Vector3();
    let nearest = Infinity;
    for (const mesh of model.group.children as Mesh[]) {
      const at = mesh.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++) {
        point.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
        for (const r of trail) for (let k = 1; k < r.pts.length; k++) nearest = Math.min(nearest, segDist(point.x, point.z, r.pts[k - 1], r.pts[k]));
      }
    }
    expect(nearest).toBeGreaterThan(14.5);
  }
});

// The row's build is what mounts them: this fails if a dispatch line in terrain/model.ts is lost.
it('are mounted by the row build', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }) }) });
  const area = createDowntownTerrain(grid, { ...context, buildings: [site(overlineId), site(forthId)], roads: [], rail: [] }, [], { quality: 'low', batchLandmarks: false });
  expect(area.scenery.getObjectByName('Overline Residences')).toBeTruthy();
  expect(area.scenery.getObjectByName('Forth')).toBeTruthy();
  area.dispose();
  vi.unstubAllGlobals();
});
