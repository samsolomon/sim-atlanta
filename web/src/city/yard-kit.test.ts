import { readFileSync } from 'node:fs';
import { GroundGrid } from '../terrain/grid';
import { GroundSurface } from '../terrain/surface';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { drawHulseyFurniture, hulseyStock } from './hulsey-yard';
import { Builder } from '../vignette/geom';

it.each([false, true])('covers the occupied siding and all six storage bands (High %s)', high => {
  const stock = hulseyStock(() => 0, high)!;
  const [cars, boxes] = stock.group.children as InstancedMesh[];
  expect(cars.count).toBe(37);
  expect(boxes.count).toBe(high ? 375 : 188);
  const m = new Matrix4();
  cars.getMatrixAt(0,m);
  expect(m.elements[12]).toBeCloseTo(2355,-1);
  cars.getMatrixAt(36,m);
  expect(m.elements[12]).toBeCloseTo(3337,-1);
  const b = new Builder();
  drawHulseyFurniture(b, () => 0, high);
  const triangles = [cars,boxes].reduce((n, mesh) => n + mesh.count * mesh.geometry.getAttribute('position').count / 3, b.vertices / 3);
  expect(triangles).toBeLessThan(60000);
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
