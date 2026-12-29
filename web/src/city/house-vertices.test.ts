import * as THREE from 'three';
import { expect, test } from 'vitest';
import { indexHouse } from './house-vertices';

function fixture(n: number) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p[i * 3 + i % 3] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n * 3), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 3), 3, true));
  g.setAttribute('aStyle', new THREE.BufferAttribute(new Int8Array(n), 1));
  g.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}

test('expands indexed triangles exactly across normal, colour, base and style seams', () => {
  const g = fixture(300);
  let i = 3;
  for (const a of Object.values(g.attributes)) {
    a.array[i * a.itemSize] = -0;
    a.array[(i + 1) * a.itemSize] = 17;
    i += 3;
  }
  const original = { ...g.attributes };
  indexHouse(g);
  expect(g.index?.count).toBe(300);
  expect(g.attributes.position.count).toBeLessThan(100);
  for (const [name, a] of Object.entries(original)) {
    const indexed = g.attributes[name];
    expect(indexed.normalized).toBe(a.normalized);
    expect(indexed.array.constructor).toBe(a.array.constructor);
    const expanded = Array.from(a.array, (_, k) =>
      indexed.array[g.index!.getX(Math.floor(k / a.itemSize)) * a.itemSize + k % a.itemSize]);
    expect(expanded).toEqual(Array.from(a.array));
  }
});

test('leaves an unprofitable mesh alone and uses wide indices past primitive restart', () => {
  const g = fixture(120000);
  const base = g.attributes.aBase.array;
  for (let i = 0; i < base.length; i++) base[i] = i;
  indexHouse(g);
  expect(g.index).toBeNull();
  for (let i = 70002; i < base.length; i++) base[i] = base[i - 3];
  indexHouse(g);
  expect(g.index?.array).toBeInstanceOf(Uint32Array);
  expect(g.index?.getX(119999)).toBe(70001);
});

test('the upload frees only shading arrays, preserving exact bounds, normals and GPU byte counts', async () => {
  const { prepareHouse } = await import('./house-vertices');
  const { geometryBytes } = await import('../core/geometry-bytes');
  const g = fixture(300);
  prepareHouse(g);
  const mesh = new THREE.Mesh(g);
  const total = geometryBytes(mesh);
  const { position, normal } = g.attributes;
  for (const key of ['color', 'aStyle', 'aBase']) {
    const a = g.getAttribute(key) as THREE.BufferAttribute;
    expect(a.array.byteLength).toBeGreaterThan(0);
    a.onUploadCallback();
    expect(a.array.buffer.byteLength).toBe(0);
    expect(a.count).toBe(position.count);
    expect(geometryBytes(mesh)).toBe(total);
  }
  expect(position.array.byteLength).toBeGreaterThan(0);
  expect(normal.array.byteLength).toBeGreaterThan(0);
  expect(g.index!.array.byteLength).toBeGreaterThan(0);
});

test('a suspended near tile keeps its own index cache across a synchronous build', async () => {
  const { prepareHouseSteps } = await import('./house-vertices');
  const g = fixture(9000), reference = fixture(9000);
  indexHouse(reference);
  const steps = prepareHouseSteps(g);
  expect(steps.next().value).toBe('house index');
  expect(g.index).toBeNull();
  const other = fixture(6000);
  other.attributes.aBase.array.fill(3);
  indexHouse(other);
  expect([...steps]).toContain('house attributes');
  expect(g.index?.array).toEqual(reference.index?.array);
  expect(g.attributes.position.array).toEqual(reference.attributes.position.array);
});
