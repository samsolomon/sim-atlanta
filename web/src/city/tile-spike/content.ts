/** Tile spike (throwaway): what City built that tiles replace (everything but vehicles, the
 * placeholder, and things without a category: sky, table, lights). */
import type * as THREE from 'three';

export function catOf(roots: Map<THREE.Object3D, string>, o: THREE.Object3D) {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    const tag = (p.userData?.perf as string | undefined) ?? roots.get(p);
    if (tag) return tag;
  }
  return 'other';
}
export const KEEP = new Set(['terrain', 'transport', 'buildings', 'trees', 'landscape', 'scenery']);
export function contentRoots(ctx: { scene: THREE.Scene; roots(): Map<THREE.Object3D, string> }) {
  const roots = ctx.roots();
  const out: THREE.Object3D[] = [];
  for (const child of ctx.scene.children) {
    if (child.name === 'tile spike') continue;
    let has = false;
    child.traverse(o => { if (!has && (o as THREE.Mesh).isMesh && KEEP.has(catOf(roots, o))) has = true; });
    if (has) out.push(child);
  }
  return { out, keep: KEEP, roots };
}
