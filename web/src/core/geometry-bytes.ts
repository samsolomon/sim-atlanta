import type * as THREE from 'three';

/**
 * Bytes of geometry under a root, each array once (as core/perf.ts's inventory counts them, which
 * includes instance colours: `colours`; streaming's growth trigger leaves them out). Geometry still
 * being built, outside the root, isn't counted; the heap peak sees it.
 */
export function geometryBytes(root: THREE.Object3D, colours = false) {
  const seen = new Set<ArrayBufferLike | ArrayLike<number>>();
  let bytes = 0;
  root.traverse(o => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g?.attributes) return;
    for (const a of [...Object.values(g.attributes), g.index, (o as THREE.InstancedMesh).instanceMatrix, colours ? (o as THREE.InstancedMesh).instanceColor : null]) {
      const arr = (a as THREE.BufferAttribute | null | undefined)?.array as (ArrayLike<number> & { byteLength?: number }) | undefined;
      if (!arr || seen.has(arr)) continue;
      seen.add(arr);
      bytes += arr.byteLength ?? 0;
    }
  });
  return bytes;
}
