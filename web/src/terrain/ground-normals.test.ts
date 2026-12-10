import { readFileSync } from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { plane } from './cutting';
import { GroundGrid } from './grid';
import { GroundSurface } from './surface';
import type { GroundYield } from './surface-build';

const manifest = JSON.parse(readFileSync(new URL('../../../pipeline/prototypes/downtown-ground/ground.json', import.meta.url), 'utf8'));

/** 50 m of ground on a 5 m grid, falling 0.2 m a cell to the east. */
function slope() {
  const size = 11, binary = new ArrayBuffer(2 * size * size), view = new DataView(binary);
  for (let i = 0; i < size * size; i++) view.setInt16(2 * i, 100 - 2 * (i % size - 5), true); // decimetres
  return new GroundGrid({ ...manifest, rows: size, cols: size, stepM: 5, bounds: { minX: 0, minZ: 0, maxX: 50, maxZ: 50 },
    vertical: { crs: 'EPSG:5703', sceneZeroNavd88M: 0 } }, binary);
}

/** Two quads of a sloping track bed through that ground, two triangle yields each, as cuttingYields
 * cuts them. Along their sides the step shrinks to nothing at one end of some pieces, so those
 * skirts are triangles, drawn once in each winding on the same three vertices. */
function bed(): GroundYield[] {
  const angle = 2.8784185893081218, length = 4.590951190605271, half = 1.5366144713650525, y = 9.983429452489796, fall = 0.06155056746748769;
  const at = (along: number, across: number): [number, number, number] => [
    25 + along * Math.cos(angle) - across * Math.sin(angle), y + along * fall,
    25 + along * Math.sin(angle) + across * Math.cos(angle)];
  return [-1, 0].flatMap(i => {
    const a = at(i * length, -half), b = at((i + 1) * length, -half), c = at((i + 1) * length, half), d = at(i * length, half);
    return [[a, b, c], [a, c, d]].map(t => ({ ring: t.map(v => [v[0], v[2]] as const), floor: plane(t) }));
  });
}

/** Triangles with area that use a vertex whose face normals cancel (three.js leaves those at zero):
 * the ones that would reach the screen. Without any, these tests would prove nothing. */
function exposed(surface: GroundSurface) {
  const g = surface.geometry.clone();
  g.computeVertexNormals();
  const n = g.getAttribute('normal'), p = g.getAttribute('position'), index = g.index!;
  let count = 0;
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map(j => index.getX(i + j));
    if (!v.some(k => !n.getX(k) && !n.getY(k) && !n.getZ(k))) continue;
    const [a, b, c] = v.map(k => [p.getX(k), p.getY(k), p.getZ(k)]);
    const u = b.map((x, j) => x - a[j]), w = c.map((x, j) => x - a[j]);
    if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-4) count++;
  }
  return count;
}

/** The vertex shader normalises every drawn normal, and (0, 0, 0) is NaN there, which night bloom
 * spreads into a black block (Armour Yard, releases 43 and 44). */
function expectUnitNormals(surface: GroundSurface) {
  const n = surface.geometry.getAttribute('normal'), index = surface.geometry.index!;
  let shortest = Infinity;
  for (let i = 0; i < index.count; i++) { const v = index.getX(i); shortest = Math.min(shortest, Math.hypot(n.getX(v), n.getY(v), n.getZ(v))); }
  expect(shortest).toBeGreaterThan(0.999);
}

afterEach(() => { GroundSurface.fullCarves = false; });

// The Armour board always rebuilds in full (localCarveBlocks); most boards carve block by block.
it.each([['a full build', true], ['a local carve', false]])('gives every drawn vertex a direction where skirt faces cancel, in %s', (_, full) => {
  GroundSurface.fullCarves = full;
  const surface = new GroundSurface(slope(), 'high');
  surface.carve(bed());
  expect(exposed(surface)).toBeGreaterThan(0);
  expectUnitNormals(surface);
});

it('keeps them through a second, local carve', () => {
  const surface = new GroundSurface(slope(), 'high');
  surface.carve([{ ring: [[8, 8], [12, 8], [12, 12], [8, 12]], floor: () => 9 }]);
  surface.carve(bed());
  expect(exposed(surface)).toBeGreaterThan(0);
  expectUnitNormals(surface);
});
