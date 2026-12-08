/**
 * Tile spike (throwaway): cut what City built into 800 m leaves (docs/scaling-plan-v3.md §6
 * increment 0, step 1). Runs in the page after the board has built (dev only, `__tileSpike.export`).
 *
 * Cutting is by triangle centroid (instances by their origin), not by building: the board's meshes
 * are merged per area, so a building's owner can't be recovered cheaply. Every triangle is kept, so
 * a leaf draws exactly what the board drew there. Attribute types are kept (Int16 stays Int16).
 */
import * as THREE from 'three';
import { arrayName, LEAF, leafOf, leafOrigin, PackWriter, sig, type DrawSpec, type PackHeader } from './pack';

export interface ExportRoot { object: THREE.Object3D; cat: (o: THREE.Object3D) => string; area: string }
export interface ExportOptions {
  roots: ExportRoot[];
  /** Leaves to write ("i,j"); others are skipped. */
  leaves: Set<string>;
  tier: 'low' | 'high';
  level: number;
  /** Form name used in the file path (e.g. 'l0', 'l1', 'far'). */
  form: string;
  /** Ground maps: canvas images that are an area's painted ground. */
  groundMaps: Set<unknown>;
  mapPx: number;
  write(path: string, bytes: Uint8Array | Blob): Promise<void>;
  /** Draws that belong to the street pack. */
  street?(o: THREE.Object3D, cat: string): boolean;
  /** The compiled uniforms of a material (renderer.properties), for per-area light maps. */
  uniforms?(m: THREE.Material): Record<string, { value: unknown }> | undefined;
  lmPx?: number;
}

type Bucket = { tris: number[] };

const visibleChain = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };

/** Read item k of an attribute as numbers (de-interleaving, no normalisation). */
function srcArray(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  if ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) {
    const ia = a as THREE.InterleavedBufferAttribute;
    const C = (ia.data.array as unknown as { constructor: new (n: number) => ArrayLike<number> & { [k: number]: number } }).constructor;
    const out = new C(ia.count * ia.itemSize) as unknown as { [k: number]: number };
    for (let i = 0; i < ia.count; i++) for (let c = 0; c < ia.itemSize; c++) out[i * ia.itemSize + c] = ia.data.array[i * ia.data.stride + ia.offset + c];
    return out as unknown as THREE.TypedArray;
  }
  return (a as THREE.BufferAttribute).array as THREE.TypedArray;
}

interface Leaf { draws: DrawSpec[]; w: PackWriter; y: [number, number]; ground: { mesh: THREE.Mesh; map: CanvasImageSource & { width: number; height: number }; fit: number[] }[];
  lm: Map<unknown, { image: CanvasImageSource; b: THREE.Vector4 }> }

export async function exportLeaves(o: ExportOptions) {
  const leaves = new Map<string, Leaf>();
  const leaf = (k: string) => { let l = leaves.get(k); if (!l) leaves.set(k, l = { draws: [], w: new PackWriter(), y: [Infinity, -Infinity], ground: [], lm: new Map() }); return l; };
  const stats = { meshes: 0, skippedLines: 0, skippedHidden: 0, skippedMorph: 0, draws: 0, groundDraws: 0, instanced: 0, mats: new Set<string>() };
  const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  for (const root of o.roots) {
    root.object.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    root.object.traverse(x => {
      const mm = x as THREE.Mesh;
      if ((x as THREE.Line).isLine || (x as THREE.Points).isPoints) { stats.skippedLines++; return; }
      if (!mm.isMesh || !mm.geometry) return;
      if (!visibleChain(x) || !x.layers.isEnabled(0)) { stats.skippedHidden++; return; }
      meshes.push(mm);
    });
    for (const mesh of meshes) {
      stats.meshes++;
      const g = mesh.geometry;
      if (Object.keys(g.morphAttributes).length) { stats.skippedMorph++; continue; }
      const cat = root.cat(mesh);
      if (cat === 'skip') continue;
      const street = o.street?.(mesh, cat) ?? false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const pos = g.attributes.position;
      if (!pos) continue;
      const mw = mesh.matrixWorld;
      // Instanced: cut by each instance's origin.
      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const im = mesh as THREE.InstancedMesh;
        stats.instanced++;
        const byLeaf = new Map<string, number[]>();
        for (let k = 0; k < im.count; k++) {
          im.getMatrixAt(k, tmp);
          v.setFromMatrixPosition(m4.multiplyMatrices(mw, tmp));
          const key = leafOf(v.x, v.z).join(',');
          if (!o.leaves.has(key)) continue;
          (byLeaf.get(key) ?? byLeaf.set(key, []).get(key)!).push(k);
        }
        for (const [key, ks] of byLeaf) {
          const L = leaf(key);
          const [x0, z0] = leafOrigin(...(key.split(',').map(Number) as [number, number]));
          const matrix = new THREE.Matrix4().makeTranslation(-x0, 0, -z0).multiply(mw);
          const attrs: DrawSpec['attrs'] = {};
          let bytes = 0;
          for (const [name, a] of Object.entries(g.attributes)) {
            const arr = srcArray(a as THREE.BufferAttribute);
            attrs[name] = { type: arrayName(arr), size: a.itemSize, norm: !!a.normalized, blob: L.w.blob(arr) };
            bytes += arr.byteLength;
          }
          const index = g.index ? { type: arrayName(g.index.array), blob: L.w.blob(g.index.array) } : undefined;
          if (g.index) bytes += g.index.array.byteLength;
          const mats16 = new Float32Array(ks.length * 16);
          ks.forEach((k, n) => { im.getMatrixAt(k, tmp); tmp.toArray(mats16, n * 16); });
          let color;
          if (im.instanceColor) {
            const c = new Float32Array(ks.length * 3);
            ks.forEach((k, n) => { for (let q = 0; q < 3; q++) c[n * 3 + q] = (im.instanceColor!.array as Float32Array)[k * 3 + q]; });
            color = L.w.blob(c); bytes += c.byteLength;
          }
          bytes += mats16.byteLength;
          const tris = ((g.index ? g.index.count : pos.count) / 3) * ks.length;
          stats.mats.add(sig(mats[0]));
          L.draws.push({ mat: sig(mats[0]), cat, street, matrix: matrix.toArray(), attrs, index, inst: { count: ks.length, matrix: L.w.blob(mats16), color }, tris, bytes,
            shadow: mesh.castShadow, receive: mesh.receiveShadow, order: mesh.renderOrder });
          stats.draws++;
          // Height range from instance origins.
          for (const k of ks) { im.getMatrixAt(k, tmp); v.setFromMatrixPosition(m4.multiplyMatrices(mw, tmp)); L.y[0] = Math.min(L.y[0], v.y); L.y[1] = Math.max(L.y[1], v.y + 30); }
        }
        continue;
      }
      // Ordinary mesh: assign each triangle (per material group) to the leaf of its centroid.
      const idx = g.index?.array;
      const count = idx ? g.index!.count : pos.count;
      const groups = g.groups.length && mats.length > 1 ? g.groups : [{ start: g.drawRange.start, count: Math.min(count - g.drawRange.start, g.drawRange.count), materialIndex: 0 }];
      // Positions in world space, once.
      const P = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mw); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      for (const grp of groups) {
        const mat = mats[grp.materialIndex ?? 0];
        if (!mat || !mat.visible) continue;
        const buckets = new Map<string, Bucket>();
        const end = Math.min(count, grp.start + grp.count);
        for (let t = grp.start; t + 2 < end; t += 3) {
          const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2;
          const cx = (P[a * 3] + P[b * 3] + P[c * 3]) / 3, cz = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
          const key = leafOf(cx, cz).join(',');
          if (!o.leaves.has(key)) continue;
          (buckets.get(key) ?? buckets.set(key, { tris: [] }).get(key)!).tris.push(a, b, c);
        }
        const map = (mat as THREE.MeshLambertMaterial).map;
        const isGround = !!map && o.groundMaps.has(map.image);
        let fit: number[] | null = null;
        if (isGround) fit = fitUv(g, P);
        for (const [key, bk] of buckets) {
          const L = leaf(key);
          const [x0, z0] = leafOrigin(...(key.split(',').map(Number) as [number, number]));
          // Compact the vertices this leaf uses.
          const used = new Set<number>(bk.tris);
          const verts = [...used].sort((p, q) => p - q);
          const remap = new Map<number, number>();
          verts.forEach((s0, n) => remap.set(s0, n));
          const out = bk.tris.map(i => remap.get(i)!);
          const attrs: DrawSpec['attrs'] = {};
          let bytes = 0;
          for (const [name, a] of Object.entries(g.attributes)) {
            const arr = srcArray(a as THREE.BufferAttribute);
            const C = arr.constructor as new (n: number) => THREE.TypedArray;
            let sub: THREE.TypedArray;
            if (isGround && name === 'uv' && fit) {
              // The tile's own ground map: uv from tile-local x, z.
              sub = new Float32Array(verts.length * 2);
              verts.forEach((s, n) => { sub[n * 2] = (P[s * 3] - x0) / LEAF; sub[n * 2 + 1] = 1 - (P[s * 3 + 2] - z0) / LEAF; });
              attrs[name] = { type: 'Float32', size: 2, norm: false, blob: L.w.blob(sub) };
              bytes += sub.byteLength;
              continue;
            }
            sub = new C(verts.length * a.itemSize);
            verts.forEach((s, n) => { for (let q = 0; q < a.itemSize; q++) sub[n * a.itemSize + q] = arr[s * a.itemSize + q]; });
            attrs[name] = { type: arrayName(sub), size: a.itemSize, norm: !!a.normalized, blob: L.w.blob(sub) };
            bytes += sub.byteLength;
          }
          const index = verts.length < 65536 ? new Uint16Array(out) : new Uint32Array(out);
          bytes += index.byteLength;
          for (const s of verts) { L.y[0] = Math.min(L.y[0], P[s * 3 + 1]); L.y[1] = Math.max(L.y[1], P[s * 3 + 1]); }
          const matrix = new THREE.Matrix4().makeTranslation(-x0, 0, -z0).multiply(mw);
          stats.mats.add(sig(mat));
          // Glow ranges (landmark batches, materials/facade.ts): remapped to this leaf's vertices.
          let glow: DrawSpec['glow'];
          const fg = (mat.userData.facade as { glow?: { count: { value: number }; range: { value: Int32Array }; rgb: { value: Float32Array } } } | undefined)?.glow;
          if (fg && fg.count.value > 0) {
            const ranges: number[] = [], rgb: number[] = [];
            for (let r = 0; r < fg.count.value; r++) {
              const a0 = fg.range.value[r * 2], a1 = fg.range.value[r * 2 + 1];
              let lo = -1, hi = -1;
              for (let n = 0; n < verts.length; n++) if (verts[n] >= a0 && verts[n] < a1) { if (lo < 0) lo = n; hi = n + 1; }
              if (lo >= 0) { ranges.push(lo, hi); rgb.push(fg.rgb.value[r * 3], fg.rgb.value[r * 3 + 1], fg.rgb.value[r * 3 + 2]); }
            }
            if (ranges.length) glow = { ranges, rgb };
          }
          // A per-area light map (vignette/world.ts): this leaf carries its own crop.
          const un = o.uniforms?.(mat);
          const lit = !!un?.uLightMap;
          if (lit) {
            const img = (un!.uLightMap.value as THREE.Texture).image;
            if (!L.lm.has(img)) L.lm.set(img, { image: img, b: (un!.uLmBounds.value as THREE.Vector4).clone() });
          }
          L.draws.push({ mat: isGround ? sig(mat, { noMap: true }) : sig(mat), cat, street, role: isGround ? 'ground' : undefined, glow, lit, matrix: matrix.toArray(), attrs, index: { type: arrayName(index), blob: L.w.blob(index) },
            tris: out.length / 3, bytes, shadow: mesh.castShadow, receive: mesh.receiveShadow, order: mesh.renderOrder });
          stats.draws++;
          if (isGround && fit) { L.ground.push({ mesh, map: map!.image as never, fit }); stats.groundDraws++; }
        }
      }
    }
  }
  // Ground maps: composite each area's map over the leaf, then encode.
  const written: Record<string, number> = {};
  for (const [key, L] of leaves) {
    const [x0, z0] = leafOrigin(...(key.split(',').map(Number) as [number, number]));
    let map: PackHeader['map'];
    if (L.ground.length) {
      const N = o.mapPx;
      const cv = new OffscreenCanvas(N, N);
      const ctx = cv.getContext('2d')!;
      const seen = new Set<unknown>();
      for (const gm of L.ground) {
        if (seen.has(gm.map)) continue;
        seen.add(gm.map);
        // fit: u = a x + b, v = c z + d. Canvas px (cx, cy) ↔ u = cx/W, v = 1 − cy/H (flipY).
        const [a, b, c, d] = gm.fit, W = gm.map.width, H = gm.map.height, k = N / LEAF;
        ctx.setTransform(k / (a * W), 0, 0, -k / (c * H), k * (-b / a - x0), k * ((1 - d) / c - z0));
        ctx.drawImage(gm.map, 0, 0);
      }
      const blob = await cv.convertToBlob({ type: 'image/webp', quality: 0.9 });
      map = { blob: L.w.blob(new Uint8Array(await blob.arrayBuffer())), mime: 'image/webp', px: N };
    }
    let lm: PackHeader['map'];
    if (L.lm.size) {
      const N = o.lmPx ?? 256;
      const cv = new OffscreenCanvas(N, N);
      const ctx = cv.getContext('2d')!;
      for (const { image, b } of L.lm.values()) {
        // uLmBounds (minX, minZ, w, h); the shader samples (u, 1 − v) with v = (z − minZ)/h: image row 0 is minZ.
        const im = image as { width: number; height: number };
        const k = N / LEAF;
        ctx.setTransform(k * b.z / im.width, 0, 0, k * b.w / im.height, k * (b.x - x0), k * (b.y - z0));
        ctx.drawImage(image, 0, 0);
      }
      const blob = await cv.convertToBlob({ type: 'image/webp', quality: 0.9 });
      lm = { blob: L.w.blob(new Uint8Array(await blob.arrayBuffer())), mime: 'image/webp', px: N };
    }
    const header: PackHeader = { v: 1, id: key, level: o.level, tier: o.tier, draws: L.draws, map, lm, y: [Number.isFinite(L.y[0]) ? L.y[0] : 0, Number.isFinite(L.y[1]) ? L.y[1] : 0] };
    const bytes = L.w.finish(header);
    await o.write(`${o.tier}/${o.form}/${key.replace(',', '_')}.pack`, bytes);
    written[key] = bytes.byteLength;
  }
  return { stats: { ...stats, mats: stats.mats.size }, written };
}

/** Least-squares u = a x + b, v = c z + d over a ground mesh's vertices (world x, z). */
function fitUv(g: THREE.BufferGeometry, P: Float32Array): number[] | null {
  const uv = g.attributes.uv;
  if (!uv) return null;
  let sx = 0, su = 0, sxx = 0, sxu = 0, sz = 0, sv = 0, szz = 0, szv = 0;
  const n = uv.count;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], z = P[i * 3 + 2], u = uv.getX(i), w = uv.getY(i);
    sx += x; su += u; sxx += x * x; sxu += x * u; sz += z; sv += w; szz += z * z; szv += z * w;
  }
  const a = (n * sxu - sx * su) / (n * sxx - sx * sx), b = (su - a * sx) / n;
  const c = (n * szv - sz * sv) / (n * szz - sz * sz), d = (sv - c * sz) / n;
  return [a, b, c, d];
}
