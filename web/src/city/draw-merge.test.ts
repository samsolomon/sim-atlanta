import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { concatBaked, mergeSameMaterial } from './draw-merge';

const quad = (x: number, rotation = 0, sx = 1) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), shared);
  m.position.set(x, 3, -4); m.rotation.y = rotation; m.scale.x = sx;
  return m;
};
const shared = new THREE.MeshLambertMaterial({ color: '#ff0000' });
const other = new THREE.MeshLambertMaterial({ color: '#00ff00' });
const triangles = (m: THREE.Mesh) => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;

describe('mergeSameMaterial', () => {
  it('turns meshes that share a material into one mesh with the same triangles in the same places', () => {
    const parent = new THREE.Group();
    const a = quad(10), b = quad(-6, Math.PI / 2);
    const lone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), other);
    const out = mergeSameMaterial(parent, [a, b, lone]);
    expect(out).toHaveLength(2);
    expect(parent.children).toHaveLength(2);
    const merged = out[0] as THREE.Mesh;
    expect(merged.material).toBe(shared);
    expect(triangles(merged)).toBe(4);
    merged.geometry.computeBoundingBox();
    const box = merged.geometry.boundingBox!;
    // Plane a spans x 9..11; plane b is turned a quarter, so it spans z -5..-3 at x -6.
    expect(box.min.x).toBeCloseTo(-6, 5);
    expect(box.max.x).toBeCloseTo(11, 5);
    expect(box.max.y).toBeCloseTo(3.5, 5);
  });

  it('leaves a hidden mesh, or one under a hidden group, out of the merge', () => {
    const parent = new THREE.Group(), off = new THREE.Group();
    off.visible = false;
    parent.add(off);
    const hidden = quad(1), under = quad(2);
    hidden.visible = false;
    off.add(under);
    mergeSameMaterial(parent, [quad(3), hidden, under, quad(4)]);
    expect(under.parent).toBe(off);
    expect(hidden.parent).toBe(parent);
    const merged = parent.children.filter(c => c !== off && c !== hidden) as THREE.Mesh[];
    expect(merged).toHaveLength(1);
    expect(triangles(merged[0])).toBe(4);
  });

  it('keeps meshes apart when asked (the ?perf&merge=off path)', () => {
    const parent = new THREE.Group();
    const out = mergeSameMaterial(parent, [quad(1), quad(2)], true);
    expect(out).toHaveLength(2);
    expect(parent.children).toHaveLength(2);
  });

  it('bakes a parented mesh through its group chain and reverses mirrored winding', () => {
    const root = new THREE.Group();
    const tower = new THREE.Group();
    tower.position.set(100, 0, 0); tower.scale.z = -1;
    root.add(tower);
    const pane = quad(5);
    tower.add(pane);
    const free = quad(0);
    const flat = new THREE.PlaneGeometry(2, 1);
    const [merged] = mergeSameMaterial(root, [pane, free]) as THREE.Mesh[];
    expect(tower.children).toHaveLength(0);
    expect(triangles(merged)).toBe(4);
    const p = merged.geometry.getAttribute('position');
    const xs = Array.from({ length: p.count }, (_, i) => p.getX(i));
    expect(Math.max(...xs)).toBeCloseTo(106, 5);
    // Mirrored in z: the first pane's normals still face +z in the group's frame (-z in the world),
    // and its winding agrees with them.
    const n = merged.geometry.getAttribute('normal');
    const index = merged.geometry.index!;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t = 0; t < index.count; t += 3) {
      a.fromBufferAttribute(p, index.getX(t)); b.fromBufferAttribute(p, index.getX(t + 1)); c.fromBufferAttribute(p, index.getX(t + 2));
      const face = b.sub(a).cross(c.sub(a)).normalize();
      expect(face.dot(new THREE.Vector3().fromBufferAttribute(n, index.getX(t)))).toBeGreaterThan(0.99);
    }
    flat.dispose();
  });
});

describe('concatBaked', () => {
  const matrix = (sx: number) => new THREE.Matrix4().compose(new THREE.Vector3(7, -2, 40),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.4)), new THREE.Vector3(sx, 2, 0.5));
  // three's own path, as the reference. A mirrored part is rewound afterwards, as the renderer would.
  const reference = (parts: THREE.BufferGeometry[], matrices: THREE.Matrix4[]) =>
    mergeGeometries(parts.map((g, i) => g.clone().applyMatrix4(matrices[i])), false)!;
  const expectSame = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => {
    expect(Object.keys(a.attributes)).toEqual(Object.keys(b.attributes));
    for (const name of Object.keys(a.attributes)) {
      const x = a.attributes[name].array, y = b.attributes[name].array;
      expect(x.length).toBe(y.length);
      for (let i = 0; i < x.length; i++) expect(x[i]).toBeCloseTo(y[i], 5);
    }
    expect(a.index && Array.from(a.index.array)).toEqual(b.index && Array.from(b.index.array));
  };

  it('gives the arrays that clone, applyMatrix4 and mergeGeometries give', () => {
    for (const indexed of [true, false]) {
      const parts = [new THREE.PlaneGeometry(3, 1), new THREE.BoxGeometry(1, 2, 3)].map(g => indexed ? g : g.toNonIndexed());
      for (const g of parts) g.clearGroups();
      const matrices = [matrix(1.5), matrix(3)];
      expectSame(concatBaked(parts, matrices)!, reference(parts, matrices));
      expectSame(concatBaked(parts)!, mergeGeometries(parts, false)!);
    }
  });

  it('rewinds a mirrored part, with or without an index', () => {
    for (const indexed of [true, false]) {
      const part = indexed ? new THREE.PlaneGeometry(2, 1) : new THREE.PlaneGeometry(2, 1).toNonIndexed();
      const g = concatBaked([part], [matrix(-1)])!;
      const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
      const at = (t: number) => g.index ? g.index.getX(t) : t;
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (let t = 0; t < (g.index?.count ?? p.count); t += 3) {
        a.fromBufferAttribute(p, at(t)); b.fromBufferAttribute(p, at(t + 1)); c.fromBufferAttribute(p, at(t + 2));
        const face = b.sub(a).cross(c.sub(a)).normalize();
        expect(face.dot(new THREE.Vector3().fromBufferAttribute(n, at(t)))).toBeGreaterThan(0.99);
      }
    }
  });

  it('refuses parts it cannot join, so their meshes stay apart', () => {
    const plane = () => new THREE.PlaneGeometry(1, 1);
    const packed = plane();
    packed.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(12), 3, true));
    const bare = plane();
    bare.deleteAttribute('uv');
    expect(concatBaked([plane(), packed])).toBeNull();
    expect(concatBaked([plane(), bare])).toBeNull();
    expect(concatBaked([plane(), plane().toNonIndexed()])).toBeNull();
  });
});
