import * as THREE from 'three';
import { expect, test } from 'vitest';
import { compactAttributes } from './geom';

const geo = (col: number[], style: number[]) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aStyle', new THREE.Float32BufferAttribute(style, 1));
  g.computeVertexNormals();
  return g;
};

test('packs building colours, normals and style ids into bytes that read back the same (2c)', () => {
  const g = compactAttributes(geo([0, 0.5, 1, 0.2, 0.4, 0.6, 1, 1, 1], [3, -2, 54]));
  expect(g.getAttribute('position').array).toBeInstanceOf(Float32Array);
  expect(g.getAttribute('color').array).toBeInstanceOf(Uint8Array);
  expect(g.getAttribute('normal').array).toBeInstanceOf(Int8Array);
  expect(g.getAttribute('aStyle').array).toBeInstanceOf(Int8Array);
  expect(g.getAttribute('color').getY(0)).toBeCloseTo(0.5, 2);
  expect(g.getAttribute('normal').getZ(0)).toBeCloseTo(1, 2);
  expect(g.getAttribute('aStyle').getX(2)).toBe(54);
});

test('leaves colours over 1 and fractional style ids as floats', () => {
  const g = compactAttributes(geo([0, 0.5, 1.4, 0.2, 0.4, 0.6, 1, 1, 1], [3, 51.5, 54]));
  expect(g.getAttribute('color').array).toBeInstanceOf(Float32Array);
  expect(g.getAttribute('aStyle').array).toBeInstanceOf(Float32Array);
  expect(g.getAttribute('normal').array).toBeInstanceOf(Int8Array);
});
