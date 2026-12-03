// MOCK ONLY (docs/plans/gulch-deck-slab.md), dev server `&slab=mock`: the Gulch deck as a built slab
// standing over the unchanged ground. Not for merge.
import * as THREE from 'three';
import { Builder, pointInRing, segDist, type P2 } from '../vignette/geom';
import type { VBuilding } from '../vignette/world';
import fixture from './fixtures/slab-mock.json';

type Slab = { y: number; rings: P2[][] };
const SLABS = fixture.slabs as unknown as Slab[];
const SMALL = new Set(fixture.small as string[]);
export const slabMock = { on: false };

export function slabAt(x: number, z: number): number | null {
  let y: number | null = null;
  for (const s of SLABS) if (pointInRing(x, z, s.rings[0]) && !s.rings.slice(1).some(r => pointInRing(x, z, r)) && (y === null || s.y > y)) y = s.y;
  return y;
}

type Road = { cls: string; pts: P2[]; kind?: string; bridge?: boolean; tunnel?: boolean };
/** Bridge ways that mostly run on the slab: the slab replaces their decks. */
export function offSlab<R extends Road>(roads: readonly R[], isBridge: (r: R) => boolean): R[] {
  // The Centennial Olympic Park Dr junction keeps r28's decks.
  const junction = (r: R) => r.pts.some(p => Math.hypot(p[0] + 593.5, p[1] + 175.4) < 20);
  return roads.filter(r => !isBridge(r) || junction(r) || r.pts.filter(p => slabAt(p[0], p[1]) !== null).length < r.pts.length * 0.5);
}
export const onSlab = (b: VBuilding) => SMALL.has(b.id);

const WIDTH: Record<string, number> = { tertiary: 12, secondary: 12, unclassified: 9, residential: 9, service: 6, pedestrian: 4, footway: 2.5, path: 2.5, steps: 2.5 };
const WALK = new Set(['pedestrian', 'footway', 'path', 'steps']);

export function slabMesh(ground: (x: number, z: number) => number | null, rail: readonly Road[], roads: readonly Road[], buildings: readonly VBuilding[]) {
  const b = new Builder();
  const nearTrack = (x: number, z: number) => rail.some(r => r.kind === 'ground' && r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1], p) < 9));
  const underpass = (x: number, z: number) => roads.some(r => !r.bridge && !r.tunnel && !WALK.has(r.cls) && r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1], p) < 6));
  const top = (y: number) => y + 0.02;
  for (const s of SLABS) {
    const contour = s.rings.map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const pts: P2[] = s.rings.flat();
    for (const t of THREE.ShapeUtils.triangulateShape(contour[0], contour.slice(1))) {
      const [p, q, r] = t.map(i => pts[i]);
      const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      const v = (a: P2) => [a[0], top(s.y), a[1]];
      if (up) b.tri(v(p), v(q), v(r), '#cfc8b6'); else b.tri(v(p), v(r), v(q), '#cfc8b6');
    }
    // Straight concrete edges: to the ground, or only a fascia where a track or street runs under.
    for (const ring of s.rings) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.ceil(len / 3));
      for (let k = 0; k < n; k++) {
        const p: P2 = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], q: P2 = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n];
        const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, g = ground(mx, mz);
        const open = g !== null && s.y - g > 4.5 && (nearTrack(mx, mz) || underpass(mx, mz));
        const foot = g === null || open ? s.y - 1.4 : Math.min(g - 0.5, s.y - 0.3);
        if (foot >= s.y) continue;
        const f = [[p[0], foot, p[1]], [q[0], foot, q[1]], [q[0], s.y, q[1]], [p[0], s.y, p[1]]];
        b.quad(f[0], f[1], f[2], f[3], '#a8a08f'); b.quad(f[0], f[3], f[2], f[1], '#a8a08f');
      }
    }
  }
  // Streets and footways on the deck read the slab's top.
  for (const r of roads) {
    if (r.tunnel) continue;
    const half = (WIDTH[r.cls] ?? 6) / 2, walk = WALK.has(r.cls), color = walk ? '#e6e0d0' : '#2e3a55', lift = walk ? 0.07 : 0.1;
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], c = r.pts[i], len = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.ceil(len / 2);
      if (len < 0.1) continue;
      const nx = -(c[1] - a[1]) / len * half, nz = (c[0] - a[0]) / len * half;
      for (let k = 0; k < n; k++) {
        const p: P2 = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], q: P2 = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n];
        const y = slabAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
        if (y === null) continue;
        const h = y + lift, f = [[p[0] + nx, h, p[1] + nz], [q[0] + nx, h, q[1] + nz], [q[0] - nx, h, q[1] - nz], [p[0] - nx, h, p[1] - nz]];
        b.quad(f[0], f[1], f[2], f[3], color); b.quad(f[0], f[3], f[2], f[1], color);
      }
    }
  }
  // The small buildings that stand on the deck, as plain boxes on its top.
  for (const bd of buildings) {
    if (!SMALL.has(bd.id)) continue;
    const ring = bd.rings[0], y = slabAt(ring[0][0], ring[0][1]);
    if (y === null) continue;
    const h = y + Math.max(4, bd.h ?? 6);
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length], f = [[p[0], y, p[1]], [q[0], y, q[1]], [q[0], h, q[1]], [p[0], h, p[1]]];
      b.quad(f[0], f[1], f[2], f[3], '#b4553a'); b.quad(f[0], f[3], f[2], f[1], '#b4553a');
    }
    const c = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(c, [])) { const v = t.map(i => [ring[i][0], h, ring[i][1]]); b.tri(v[0], v[1], v[2], '#e8e0cc'); b.tri(v[0], v[2], v[1], '#e8e0cc'); }
  }
  const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.name = 'Gulch slab mock';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
