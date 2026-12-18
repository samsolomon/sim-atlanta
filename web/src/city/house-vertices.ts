import { releaseUploadedArray } from '../core/geometry-bytes';
import * as THREE from 'three';
import { rememberGeometryHash } from '../core/geometry-hash';

/**
 * A near house is a triangle soup with many adjacent faces sharing corners. Index only
 * the exact packed building layout. Compare float bits (including signed zero), keeping
 * seams in the colour, normal, facade and base. A cache collision costs a missed match,
 * never a different vertex. Two 4096-entry tables bound scratch independently of tile size.
 */
export function indexHouse(g: THREE.BufferGeometry) {
  const { position, normal, color, aStyle, aBase } = g.attributes;
  if (g.index || Object.keys(g.attributes).length !== 5 ||
      !(position?.array instanceof Float32Array) || !(normal?.array instanceof Int8Array) ||
      !(color?.array instanceof Uint8Array) || !(aStyle?.array instanceof Int8Array) ||
      !(aBase?.array instanceof Float32Array)) return;
  const n = position.count;
  if (n < 6 || position.itemSize !== 3 || normal.itemSize !== 3 || color.itemSize !== 3 ||
      aStyle.itemSize !== 1 || aBase.itemSize !== 1 ||
      [normal, color, aStyle, aBase].some(a => a.count !== n)) return;

  const bits = (a: Float32Array) => new Uint32Array(a.buffer, a.byteOffset, a.length);
  const p = bits(position.array), b = bits(aBase.array), c = color.array, r = normal.array, s = aStyle.array;
  const source = new Int32Array(4096).fill(-1), dest = new Uint32Array(4096);
  const index = n < 65535 ? new Uint16Array(n) : new Uint32Array(n);
  let count = 0;
  for (let i = 0; i < n; i++) {
    const u = 3 * i;
    const slot = Math.imul(p[u] ^ Math.imul(p[u+1], 31) ^ Math.imul(p[u+2], 997), 0x9e3779b1) >>> 20;
    const j = source[slot], v = 3 * j;
    if (j >= 0 && p[u] === p[v] && p[u+1] === p[v+1] && p[u+2] === p[v+2] &&
        b[i] === b[j] && s[i] === s[j] && c[u] === c[v] && c[u+1] === c[v+1] && c[u+2] === c[v+2] &&
        r[u] === r[v] && r[u+1] === r[v+1] && r[u+2] === r[v+2]) {
      index[i] = dest[slot];
    } else {
      source[slot] = i;
      index[i] = dest[slot] = count++;
    }
  }
  // Three reserves 0xffff for primitive restart. Shrink a wide index if the result fits.
  const small = count < 65535;
  if ((n - count) * 23 <= n * (small ? 2 : 4)) return;
  for (const [key, a] of Object.entries(g.attributes)) {
    const src = a.array, width = a.itemSize, dst = src.slice(0, count * width);
    for (let i = 0, next = 0; i < n; i++) {
      if (index[i] !== next) continue;
      for (let k = 0; k < width; k++) dst[next * width + k] = src[i * width + k];
      next++;
    }
    g.setAttribute(key, new THREE.BufferAttribute(dst, width, a.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(small && index instanceof Uint32Array ? new Uint16Array(index) : index, 1));
}

// Only the tile's private, immutable building mesh. Raycasts read positions, indices and
// interpolated normals. Those and the instance buffers must survive the first draw.
export function prepareHouse(g: THREE.BufferGeometry) {
  rememberGeometryHash(g);
  // A16 diagnostic: leave the near mesh unindexed while keeping upload release.
  for (const name of ['color', 'aStyle', 'aBase']) {
    const a = g.getAttribute(name);
    if (a instanceof THREE.BufferAttribute && a.usage === THREE.StaticDrawUsage) a.onUpload(releaseUploadedArray);
  }
}
