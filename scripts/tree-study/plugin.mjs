// Study only (#1280): patches City's tree code in memory. Throws if the source moved, rather than half-applying.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const study = at('./study.ts'), need = createRequire(at('../../web/package.json'));
const world = [
  ["import { PlacementIndex } from './spatial';", `import { PlacementIndex } from './spatial';\nimport * as treeStudy from ${JSON.stringify(study)};`],
  ["(named?.h ?? h) - 4.2 * sz) });", "(named?.h ?? h) - 4.2 * sz) });\n        if (!(big?.broadleaf && big.h < 6)) treeStudy.shapeTree(this.trees[this.trees.length - 1], named?.h ?? h, !!named);"],
  ["new THREE.InstancedMesh(br.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }), n);", "new THREE.InstancedMesh(treeStudy.limbs(br.geometry(), BARE_WOOD), new THREE.MeshLambertMaterial({ vertexColors: true }), n);"],
  ["      this.branchMatrices[i] = m.clone();\n    }\n", "      this.branchMatrices[i] = m.clone();\n    }\n    treeStudy.mount(this as any);\n"],
  ["      const kind = treeKind(t.c);\n", "      const kind = treeKind(t.c);\n      treeStudy.dress(this as any, ti, t, doy);\n"],
  ["        if (canopyLeft < 0.97 && branches", "        canopyLeft = treeStudy.leafShare(t, doy, canopyLeft);\n        if (canopyLeft < 0.97 && branches"],
  ["          if (canopyLeft < CROWN_VEIL_UNDER) branches", "          if (treeStudy.keep(this as any, t, this.branchMatrices[ti], canopyLeft < CROWN_VEIL_UNDER)) { /* drawn by the kept meshes */ }\n          else if (canopyLeft < treeStudy.veilUnder(t, CROWN_VEIL_UNDER)) branches"],
  ["0.5 + r() * 0.14) * (this.opts.clumpScale ?? 1);", "0.5 + r() * 0.14) * (this.opts.clumpScale ?? 1) * (kind === 'deciduous' ? treeStudy.unfold(t, doy) * treeStudy.clump(t, i, clumps, canopyLeft) : 1);"],
  ["        canopy.setMatrixAt(k, m);", "        treeStudy.leafMatrix(m, t);\n        canopy.setMatrixAt(k, m);"],
  ["      const showing = Math.round(clumps * canopyLeft);\n", "      const showing = kind === 'deciduous' ? treeStudy.showing(t, clumps, canopyLeft) : Math.round(clumps * canopyLeft);\n      (this as any).leafRange[ti] = [k, k + showing];\n"],
  ["    const thinning: THREE.Matrix4[] = [];\n", "    const thinning: THREE.Matrix4[] = [];\n    treeStudy.begin(this as any);\n"],
  ["    this.branchesShow = kb > 0;\n", "    treeStudy.end(this as any);\n    this.branchesShow = kb > 0;\n"],
  ["    this.branches.castShadow = this.detail.branchShadows;\n", "    this.branches.castShadow = this.detail.branchShadows;\n    treeStudy.follow(this as any);\n"],
];
const rollout = [
  ["import type { TreeQuality } from './species';", `import type { TreeQuality } from './species';\nimport * as treeStudy from ${JSON.stringify(study)};`],
  ["  const addedKeys = new Set(", "  if (treeStudy.study.on) treeStudy.pickLarge(input.allCrowns, genericPlan(full));\n  const addedKeys = new Set("],
];
export function treeStudyPlugin() {
  return { name: 'tree-study', enforce: 'pre',
    resolveId(id, from) { if (id === 'three' && from?.startsWith(study)) return this.resolve('three', at('../../web/src/main.ts'), { skipSelf: true }); },
    transform(code, id) {
      const edits = id.endsWith('/web/src/vignette/world.ts') ? world : id.endsWith('/web/src/trees/rollout-city.ts') ? rollout : null;
      if (!edits) return;
      for (const [a, b] of edits) { if (code.split(a).length !== 2) throw Error('tree study: source moved: ' + a); code = code.replace(a, () => b); }
      return { code, map: null };
    } };
}
