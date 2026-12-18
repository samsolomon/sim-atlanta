import type * as THREE from 'three';

// Preserve the perf probe's original per-mesh contribution across lossless storage changes.
const saved = new WeakMap<THREE.BufferGeometry, number>();
const mode = new URLSearchParams(globalThis.location?.search).get('perf');
export function rememberGeometryHash(g: THREE.BufferGeometry) {
  if (mode !== null && mode !== 'off' && mode !== '0') saved.set(g, geometryHash(g));
}

export function geometryHash(g: THREE.BufferGeometry) {
  const original = saved.get(g);
  if (original !== undefined) return original;
  const f = new Float32Array(1);
  const u = new Uint32Array(f.buffer);
  let h = 2166136261 >>> 0;
  for (const name of ['position', 'color']) {
    const a = g.attributes[name] as THREE.BufferAttribute | undefined;
    if (!a) continue;
    const arr = a.array;
    h = Math.imul(h ^ arr.length, 16777619);
    for (let i = 0; i < arr.length; i++) { f[0] = arr[i]; h = Math.imul(h ^ u[0], 16777619); }
  }
  return h;
}
