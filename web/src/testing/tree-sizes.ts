/** How big City's broadleaves are drawn, and how fast that changes (docs/trees-winter.md), read from the instances. */
import type * as THREE from 'three';
import { treeKind } from '../landscape/season';
import type { World } from '../vignette/world';

type Pair = { limbs: THREE.InstancedMesh; veil: THREE.InstancedMesh };
type Drawn = { canopy: THREE.InstancedMesh; trunks: THREE.InstancedMesh; bare: Pair; walkBare?: Pair };
const key = (x: number, z: number) => Math.round(x * 10) + ',' + Math.round(z * 10);
const extents = new WeakMap<THREE.BufferGeometry, [number, number]>();
function extent(g: THREE.BufferGeometry) {
  let e = extents.get(g);
  if (!e) {
    e = [0, 0];
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { e[0] = Math.max(e[0], p.getY(i)); e[1] = Math.max(e[1], Math.hypot(p.getX(i), p.getZ(i))); }
    extents.set(g, e);
  }
  return e;
}

/** Each broadleaf's height above its foot and radius on a day, in the order of `w.trees` (others stay 0). */
export function drawnSizes(w: World, day: number) {
  w.setSeason(day);
  const d = w as unknown as Drawn, top = new Float64Array(w.trees.length), radius = new Float64Array(w.trees.length);
  const at = new Map(w.trees.map((t, i) => [key(t.x, t.z), i]));
  const leafy = w.trees.map(t => treeKind(t.c) === 'deciduous');
  const grow = (i: number, y: number, r: number) => { top[i] = Math.max(top[i], y - w.trees[i].y); radius[i] = Math.max(radius[i], r); };
  w.trees.forEach((t, i) => { if (leafy[i]) grow(i, t.y + d.trunks.instanceMatrix.array[i * 16 + 5], 0); });
  for (const b of [d.bare, d.walkBare]) for (const m of b ? [b.limbs, b.veil] : []) {
    const [hi, r] = extent(m.geometry), a = m.instanceMatrix.array;
    for (let i = 0, j = 0; i < m.count; i++, j += 16) grow(at.get(key(a[j + 12], a[j + 14]))!, a[j + 13] + hi * a[j + 5], r * Math.hypot(a[j], a[j + 2]));
  }
  const a = d.canopy.instanceMatrix.array;
  let i = 0;
  for (let n = 0, j = 0; n < d.canopy.count; n++, j += 16) {
    // A crown's first clump sits over its trunk.
    const over = at.get(key(a[j + 12], a[j + 14]));
    if (over !== undefined && Math.hypot(w.trees[over].x - a[j + 12], w.trees[over].z - a[j + 14]) < .01) i = over;
    if (!leafy[i]) continue;
    const { x, z } = w.trees[i];
    for (const c of [0, 4, 8]) for (const s of [1, -1]) grow(i, a[j + 13] + s * a[j + c + 1], Math.hypot(a[j + 12] + s * a[j + c] - x, a[j + 14] + s * a[j + c + 2] - z));
  }
  return { top, radius };
}

/**
 * The largest change in any broadleaf's height or width from one day to the next, through fall and
 * spring, as a share of the day before. The Kendeda walk's trees are left out: they change as they
 * always have, whole clumps at a time.
 */
export function largestStep(w: World) {
  const worst = { change: 0, trees: 0, day: 0, of: '', x: 0, z: 0 };
  const counted = w.trees.map(t => treeKind(t.c) === 'deciduous' && t.form !== 'walk');
  worst.trees = counted.filter(Boolean).length;
  for (const [from, to] of [[303, 366], [50, 125]]) {
    let was = drawnSizes(w, from);
    for (let day = from + 1; day <= to; day++) {
      const now = drawnSizes(w, day);
      counted.forEach((yes, i) => {
        if (!yes) return;
        for (const [of, a, b] of [['height', now.top[i], was.top[i]], ['width', now.radius[i], was.radius[i]]] as const) {
          const change = Math.abs(a - b) / b;
          if (change > worst.change) Object.assign(worst, { change, day, of, x: w.trees[i].x, z: w.trees[i].z });
        }
      });
      was = now;
    }
  }
  return worst;
}
