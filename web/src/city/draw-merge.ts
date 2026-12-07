/**
 * Draw-call pass (2026-12-06): small static meshes that share one material become one draw.
 *
 * A landmark that hangs three signs on its walls used to add three meshes, so three draw calls, for
 * six triangles. `mergeSameMaterial` bakes each mesh's own transform into one geometry and adds a
 * single mesh with the same material and draw flags. The look is the same: one material, one
 * program, the same triangles in the same places.
 *
 * Only for meshes that are static, plain `Mesh`es with a single (shared) material and the same
 * attribute layout. The landmark batcher (materials/landmark-batch.ts) already merges opaque
 * vertex-coloured bodies per 500 m cell; this covers what it skips (textured or transparent signs,
 * lamps with their own material) and meshes it cannot pair ("alone in its cell").
 *
 * The geometry is joined on the raw arrays (`concatBaked`), not with three's clone(), applyMatrix4()
 * and mergeGeometries(): those cost about 100 ms of City's load at 6x CPU, in three.js geometry code
 * that ran slower afterwards, not in the merge (docs/perf.md).
 *
 * `?perf&merge=off` keeps every mesh separate, for same-build pixel diffs (docs/perf.md).
 */
import * as THREE from 'three';

/** `?perf&merge=off`: the unmerged path (A/B runs only). */
export const mergeOff = (() => {
  const q = new URLSearchParams(globalThis.location?.search ?? '');
  const perf = q.get('perf');
  return perf !== null && perf !== '0' && perf !== 'off' && q.get('merge') === 'off';
})();

type Surface = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;

/**
 * Add `meshes` to `parent`, merging each run that shares a material into one mesh. A mesh with no
 * parent bakes its own position, rotation and scale; one already inside `parent` (a tower's glass in
 * the tower's group) bakes its whole chain, relative to `parent`, and is removed from where it was.
 * A mirroring transform (a negative scale) has its triangle winding reversed, as three.js would do
 * at draw time. Returns what was added, in order of first appearance. Geometries the merge replaces
 * are disposed once, even when two meshes shared one.
 */
export function mergeSameMaterial(parent: THREE.Object3D, meshes: Surface[], off = mergeOff): Surface[] {
  if (off) { for (const m of meshes) if (!m.parent) parent.add(m); return meshes; }
  parent.updateWorldMatrix(true, false);
  const inverse = new THREE.Matrix4().copy(parent.matrixWorld).invert();
  const byMaterial = new Map<THREE.Material | THREE.Material[], Surface[]>();
  const added: Surface[] = [];
  // A hidden mesh, or one under a hidden group, stays as it is: merging would draw it.
  const kept = new Set<THREE.BufferGeometry>();
  for (const m of meshes) {
    if (shown(m, parent)) { byMaterial.set(m.material, [...(byMaterial.get(m.material) ?? []), m]); continue; }
    if (!m.parent) parent.add(m);
    kept.add(m.geometry);
    added.push(m);
  }
  for (const group of byMaterial.values()) {
    const [first] = group;
    if (group.length === 1 || Array.isArray(first.material)) {
      for (const m of group) if (!m.parent) parent.add(m);
      added.push(...group);
      continue;
    }
    const matrices = group.map(m => {
      if (!m.parent) { m.updateMatrix(); return m.matrix; }
      m.updateWorldMatrix(true, false);
      return new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld);
    });
    const geometry = concatBaked(group.map(m => m.geometry), matrices);
    if (!geometry) { for (const m of group) if (!m.parent) parent.add(m); added.push(...group); continue; }
    const merged = new THREE.Mesh(geometry, first.material) as Surface;
    merged.name = first.name;
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    merged.layers.mask = first.layers.mask;
    merged.frustumCulled = first.frustumCulled;
    for (const g of new Set(group.map(m => m.geometry))) if (!kept.has(g)) g.dispose();
    for (const m of group) m.removeFromParent();
    parent.add(merged);
    added.push(merged);
  }
  return added;
}

function shown(mesh: THREE.Object3D, parent: THREE.Object3D) {
  for (let o: THREE.Object3D | null = mesh; o && o !== parent; o = o.parent) if (!o.visible) return false;
  return true;
}

/**
 * One geometry from `parts`, each moved by its matrix: the same arrays that clone().applyMatrix4()
 * and mergeGeometries() give, with mirrored triangles rewound. Plain Float32 attributes only; null
 * (so the caller keeps the meshes apart) for anything else, or parts whose layouts differ.
 */
export function concatBaked(parts: THREE.BufferGeometry[], matrices?: THREE.Matrix4[]): THREE.BufferGeometry | null {
  const [first] = parts;
  const names = Object.keys(first.attributes);
  const sizes = names.map(n => first.attributes[n].itemSize);
  const fits = (g: THREE.BufferGeometry) => !g.index === !first.index && !Object.keys(g.morphAttributes).length
    && Object.keys(g.attributes).length === names.length && names.every((n, i) => {
      const a = g.attributes[n] as THREE.BufferAttribute | undefined;
      return !!a && a.array instanceof Float32Array && !a.normalized && a.itemSize === sizes[i] && a.array.length === a.count * a.itemSize;
    });
  // A tangent would need the matrix too, and no caller has one.
  if (names.includes('tangent') || !parts.every(fits)) return null;
  const counts = parts.map(g => g.attributes.position.count);
  const total = counts.reduce((sum, n) => sum + n, 0);
  const mirrored = parts.map((_, i) => (matrices?.[i].determinant() ?? 1) < 0);
  const out = new THREE.BufferGeometry();
  names.forEach((name, k) => {
    const size = sizes[k], array = new Float32Array(total * size);
    let at = 0;
    parts.forEach((g, i) => {
      const end = at + counts[i] * size;
      array.set(g.attributes[name].array as Float32Array, at);
      const matrix = matrices?.[i];
      if (matrix && name === 'position') movePoints(array, at, end, matrix.elements);
      if (matrix && name === 'normal') turnNormals(array, at, end, new THREE.Matrix3().getNormalMatrix(matrix).elements);
      // Without an index the triangles are the vertices themselves: swap each one's last two.
      if (!first.index && mirrored[i]) for (let v = at; v + 3 * size <= end; v += 3 * size) for (let c = 0; c < size; c++) {
        const j = v + size + c, l = v + 2 * size + c, t = array[j];
        array[j] = array[l]; array[l] = t;
      }
      at = end;
    });
    out.setAttribute(name, new THREE.Float32BufferAttribute(array, size));
  });
  if (first.index) {
    const index: number[] = [];
    let base = 0;
    parts.forEach((g, i) => {
      const a = g.index!.array;
      const [second, third] = mirrored[i] ? [2, 1] : [1, 2];
      for (let t = 0; t + 2 < a.length; t += 3) index.push(base + a[t], base + a[t + second], base + a[t + third]);
      base += counts[i];
    });
    out.setIndex(index);
  }
  return out;
}

/** Matrix4.applyMatrix4 for affine transforms, in place. */
function movePoints(a: Float32Array, from: number, to: number, e: ArrayLike<number>) {
  for (let v = from; v < to; v += 3) {
    const x = a[v], y = a[v + 1], z = a[v + 2];
    a[v] = e[0] * x + e[4] * y + e[8] * z + e[12];
    a[v + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    a[v + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
}

/** Vector3.applyNormalMatrix, in place. */
function turnNormals(a: Float32Array, from: number, to: number, e: ArrayLike<number>) {
  for (let v = from; v < to; v += 3) {
    const x = a[v], y = a[v + 1], z = a[v + 2];
    const nx = e[0] * x + e[3] * y + e[6] * z, ny = e[1] * x + e[4] * y + e[7] * z, nz = e[2] * x + e[5] * y + e[8] * z;
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    a[v] = nx / length; a[v + 1] = ny / length; a[v + 2] = nz / length;
  }
}
