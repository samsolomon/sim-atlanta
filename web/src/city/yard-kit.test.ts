import { InstancedMesh, Matrix4 } from 'three';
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
