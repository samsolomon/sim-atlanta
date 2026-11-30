import { expect, it } from 'vitest';
import { surfaces, SurfacePainter } from '../materials';
import { Builder } from './geom';

const triangle = (b: Builder, y: number) => b.tri([0, y, 0], [1, y, 0], [0, y, 1], '#808080');

it('geometry() copies the vertices out and releases the builder', () => {
  const b = new Builder();
  triangle(b, 0);
  triangle(b, 1);
  expect(b.vertices).toBe(6);
  const g = b.geometry();
  expect(g.getAttribute('position').count).toBe(6);
  expect(g.getAttribute('color').count).toBe(6);
  // The number arrays are gone (they held about 150 MB of City's heap, #765); the count stays.
  expect(b.pos).toHaveLength(0);
  expect(b.col).toHaveLength(0);
  expect(b.vertices).toBe(6);
});

it('refuses drawing or a second geometry after release, rather than drawing nothing', () => {
  const b = new Builder();
  triangle(b, 0);
  b.geometry();
  expect(() => triangle(b, 1)).toThrow(TypeError);
  expect(() => b.geometry()).toThrow(/released/);
  b.release(); // a second release changes nothing
  expect(b.vertices).toBe(3);
});

it('paints surfaces after geometry(), as the landmark shell does', () => {
  const b = new Builder(), painter = new SurfacePainter(b);
  triangle(b, 0);
  painter.paint(surfaces.brick(), () => triangle(b, 1));
  b.geometry();
  const surface = painter.attribute();
  expect(surface.count).toBe(6);
  expect(surface.getX(0)).toBe(0);
  expect(surface.getX(3)).toBe(surfaces.brick().data[0]);
});
