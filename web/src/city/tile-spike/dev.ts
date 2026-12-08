/**
 * Tile spike (throwaway): dev hooks on `window.__tileSpike` for inspecting and exporting what
 * City built (docs/scaling-plan-v3.md §6 increment 0).
 */
import * as THREE from 'three';
import { exportLeaves } from './export';
import { glSig, sig } from './pack';

export interface SpikeDevCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; controls: unknown;
  roots(): Map<THREE.Object3D, string>;
  areas(): [string, unknown][];
  world: { group: THREE.Object3D };
}

export { catOf, contentRoots } from './content';
import { catOf, contentRoots } from './content';

export function attachSpikeDev(ctx: SpikeDevCtx) {
  const api = {
    ctx,
    sig,
    /** Material groups by signature, bytes and categories. */
    inspect() {
      const roots = ctx.roots();
      const groups = new Map<string, { meshes: number; MB: number; inst: number; cats: Set<string>; attrs: Set<string>; names: Set<string>; obc: boolean; map: string }>();
      const cats: Record<string, { meshes: number; MB: number; hidden: number }> = {};
      let lines = 0;
      ctx.scene.traverse(o => {
        const m = o as THREE.Mesh;
        if ((o as THREE.Line).isLine || (o as THREE.Points).isPoints) { lines++; return; }
        if (!m.isMesh || !m.geometry) return;
        let vis = true; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) vis = false;
        const cat = catOf(roots, o);
        let bytes = 0; for (const a of Object.values(m.geometry.attributes)) bytes += (a as THREE.BufferAttribute).array?.byteLength ?? 0;
        if (m.geometry.index) bytes += m.geometry.index.array.byteLength;
        const c = cats[cat] ??= { meshes: 0, MB: 0, hidden: 0 }; c.meshes++; c.MB += bytes / 1048576; if (!vis) c.hidden++;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          const k = sig(mat);
          const g = groups.get(k) ?? { meshes: 0, MB: 0, inst: 0, cats: new Set(), attrs: new Set(), names: new Set(), obc: !!mat.onBeforeCompile && mat.onBeforeCompile.toString() !== THREE.Material.prototype.onBeforeCompile.toString(), map: (mat as THREE.MeshLambertMaterial).map ? 'map' : '' };
          g.meshes++; g.MB += bytes / 1048576 / mats.length; if ((m as THREE.InstancedMesh).isInstancedMesh) g.inst++;
          g.cats.add(cat); for (const a of Object.keys(m.geometry.attributes)) g.attrs.add(a);
          if (g.names.size < 3) g.names.add(`${m.name || m.parent?.name || '?'}`);
          groups.set(k, g);
        }
      });
      const list = [...groups.entries()].sort((a, b) => b[1].MB - a[1].MB).map(([k, g]) => ({ k: k.slice(0, 140), meshes: g.meshes, MB: +g.MB.toFixed(2), inst: g.inst, obc: g.obc, cats: [...g.cats].join(','), attrs: [...g.attrs].join(','), names: [...g.names].join(';') }));
      return { programs: ctx.renderer.info.programs?.length, lines, cats: Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, { ...c, MB: +c.MB.toFixed(1) }])), groups: list.length, obcMB: +list.filter(g => g.obc).reduce((s, g) => s + g.MB, 0).toFixed(1), top: list.slice(0, 80), sceneChildren: ctx.scene.children.map(c => `${c.type}:${c.name}:${catOf(roots, c)}`) };
    },
    /** Dev signature → GLSL signature for every drawn material in City's content (bake rewrites packs with it). */
    async sigmap(name: string) {
      const { out } = contentRoots(ctx);
      const map: Record<string, string> = {};
      let none = 0;
      for (const root of out) root.traverse(o => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          if (!mat) continue;
          for (const noMap of [false, true]) {
            const g = glSig(mat, ctx.renderer, { noMap });
            if (g) map[sig(mat, { noMap })] = g; else none++;
          }
        }
      });
      const res = await fetch('/__spike/write?path=' + encodeURIComponent(`sigmap/${name}.json`), { method: 'POST', body: JSON.stringify(map) });
      return { entries: Object.keys(map).length, notCompiled: none, ok: res.ok };
    },
    /** Export leaves ("i,j" lattice indices) under `form` for this tier. */
    async export(o: { leaves: string[]; form: string; level: number; mapPx: number }) {
      const { out, keep, roots } = contentRoots(ctx);
      const groundMaps = new Set<unknown>();
      for (const [, a] of ctx.areas()) {
        const board = (a as { board?: THREE.Mesh }).board;
        const map = (board?.material as THREE.MeshLambertMaterial | undefined)?.map;
        if (map?.image) groundMaps.add(map.image);
      }
      const tier = (new URLSearchParams(location.search).get('quality') ?? '').includes('low') || matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
      const t0 = performance.now();
      const r = await exportLeaves({
        roots: out.map(object => ({ object, area: '', cat: (x: THREE.Object3D) => { const c = catOf(roots, x); return keep.has(c) ? c : 'skip'; } })),
        leaves: new Set(o.leaves), uniforms: m => (ctx.renderer.properties.get(m) as { uniforms?: Record<string, { value: unknown }> }).uniforms, lmPx: (o as { lmPx?: number }).lmPx, tier: (o as { tier?: 'low' | 'high' }).tier ?? tier, level: o.level, form: o.form, groundMaps, mapPx: o.mapPx,
        street: (x, cat) => cat === 'landscape' || /limb|branch|bench|lamp|furniture|bollard/i.test(x.name),
        write: async (path, bytes) => {
          const res = await fetch('/__spike/write?path=' + encodeURIComponent('raw/' + path), { method: 'POST', body: bytes as BodyInit });
          if (!res.ok) throw new Error('write failed ' + path);
        },
      });
      return { ...r, ms: Math.round(performance.now() - t0), roots: out.map(x => x.name || x.type) };
    },
  };
  (window as unknown as { __tileSpike: typeof api }).__tileSpike = api;
}
