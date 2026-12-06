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
 * `?perf&merge=off` keeps every mesh separate, for same-build pixel diffs (docs/perf.md).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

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
    const baked = group.map(m => {
      let matrix: THREE.Matrix4;
      if (m.parent) { m.updateWorldMatrix(true, false); matrix = new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld); }
      else { m.updateMatrix(); matrix = m.matrix; }
      const g = m.geometry.clone().applyMatrix4(matrix);
      if (matrix.determinant() < 0) reverseWinding(g);
      return g;
    });
    const geometry = mergeGeometries(baked, false);
    for (const g of baked) g.dispose();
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

/** Reverse every triangle's winding in place (indexed or not). */
function reverseWinding(g: THREE.BufferGeometry) {
  if (g.index) {
    const a = g.index.array;
    for (let i = 0; i + 2 < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    g.index.needsUpdate = true;
    return;
  }
  for (const attribute of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    const n = attribute.itemSize, a = attribute.array;
    for (let i = 0; i + 2 < attribute.count; i += 3) for (let c = 0; c < n; c++) {
      const j = (i + 1) * n + c, k = (i + 2) * n + c, t = a[j];
      a[j] = a[k]; a[k] = t;
    }
  }
}
