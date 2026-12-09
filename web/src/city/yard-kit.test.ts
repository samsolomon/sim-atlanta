import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { drawHulseyFurniture, hulseyStock } from './hulsey-yard';
import { Builder } from '../vignette/geom';
import { stacks } from './fixtures/hulsey-stock';

it('preserves the roof height, position and paint of each occupied slot on Low', () => {
  const high = hulseyStock(() => 0, true)!, low = hulseyStock(() => 0, false)!;
  const a = high.group.children[1] as InstancedMesh, b = low.group.children[1] as InstancedMesh;
  let box = 0, envelope = 0;
  a.geometry.computeBoundingBox();
  b.geometry.computeBoundingBox();
  const highRoof = new Vector3(0, a.geometry.boundingBox!.max.y, 0);
  const lowRoof = new Vector3(0, b.geometry.boundingBox!.max.y, 0);
  const ma = new Matrix4(), mb = new Matrix4();
  for (const row of stacks) for (const height of row.heights) {
    if (!height) continue;
    box += height;
    a.getMatrixAt(box - 1, ma);
    b.getMatrixAt(envelope, mb);
    expect(highRoof.clone().applyMatrix4(ma).distanceTo(lowRoof.clone().applyMatrix4(mb))).toBeLessThan(.001);
    expect(a.geometry.getAttribute('aLoad').getX(box - 1)).toBe(b.geometry.getAttribute('aLoad').getX(envelope));
    envelope++;
  }
  expect(envelope).toBe(b.count);
  expect(box).toBe(a.count);
  high.dispose();
  low.dispose();
});

it.each([false, true])('covers the occupied siding and all six storage bands (High %s)', high => {
  const stock = hulseyStock(() => 0, high)!;
  const [cars, boxes] = stock.group.children as InstancedMesh[];
  expect(cars.count).toBe(37);
  expect(boxes.count).toBe(high ? 329 : 179);
  const m = new Matrix4();
  cars.getMatrixAt(0,m);
  expect(m.elements[12]).toBeCloseTo(2355,-1);
  cars.getMatrixAt(36,m);
  expect(m.elements[12]).toBeCloseTo(3337,-1);
  const b = new Builder();
  drawHulseyFurniture(b, () => 0, high);
  const triangles = [cars,boxes].reduce((n, mesh) => n + mesh.count * mesh.geometry.getAttribute('position').count / 3, b.vertices / 3);
  expect(triangles).toBeLessThanOrEqual(high ? 51410 : 4188);
  stock.dispose();
});

it.each(['low', 'high'] as const)('seats parked trucks on the S9 drawn terrain at %s', quality => {
  const dir = new URL('../../../pipeline/prototypes/square-board/east-s9/', import.meta.url);
  const manifest = JSON.parse(readFileSync(new URL('ground.json', dir), 'utf8'));
  const bytes = Uint8Array.from(readFileSync(new URL('ground.i16', dir)));
  const surface = new GroundSurface(new GroundGrid(manifest, bytes.buffer), quality);
  const ground = (x: number, z: number) => surface.sampleScene(x, z);
  const stock = hulseyStock(ground, quality === 'high');
  const cars = stock.group.children[0] as InstancedMesh;
  const matrix = new Matrix4();
  let maxError = 0;
  for (let i = 0; i < cars.count; i++) {
    cars.getMatrixAt(i, matrix);
    for (const z of [-19.51 / 2, 19.51 / 2]) {
      const p = new Vector3(0, 0, z).applyMatrix4(matrix);
      const rail = ground(p.x, p.z);
      expect(rail).not.toBeNull();
      maxError = Math.max(maxError, Math.abs(p.y - rail!));
    }
  }
  expect(maxError).toBeLessThan(.03);
  stock.dispose();
  surface.geometry.dispose();
});
