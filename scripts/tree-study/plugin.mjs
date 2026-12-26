// Study only (#1280): patches City's tree code in memory. Throws if the source moved, rather than half-applying.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url));
const study = at('./study.ts'), need = createRequire(at('../../web/package.json'));
const world = [
  ["import { PlacementIndex } from './spatial';", `import { PlacementIndex } from './spatial';\nimport * as treeStudy from ${JSON.stringify(study)};`],
  ["(named?.h ?? h) - 4.2 * sz) });", "(named?.h ?? h) - 4.2 * sz) });\n        if (!(big?.broadleaf && big.h < 6)) treeStudy.shapeTree(this.trees[this.trees.length - 1], named?.h ?? h);"],
  ["      this.trunks!.setMatrixAt(i, m);", "      treeStudy.trunkMatrix(m, t);\n      this.trunks!.setMatrixAt(i, m);"],
  ["      this.branches!.setMatrixAt(i, m);\n", "      treeStudy.bareMatrix(m, t);\n      this.branches!.setMatrixAt(i, m);\n"],
  ["    this.group.add(this.veil);\n", "    this.group.add(this.veil);\n    (this.veil.material as THREE.Material).opacity = treeStudy.study.veil;\n    if (treeStudy.study.limbOaks) (this as any).limbOaks = new treeStudy.LimbOaks(this.group, this.trees, this.opts.clumps <= 4 ? 'low' : 'high', this.branches.material as THREE.Material, this.veil, o => { inkFoliageMesh(o, 1); });\n"],
  ["          if (canopyLeft < CROWN_VEIL_UNDER) branches", "          if ((this as any).limbOaks && (t as any).study?.oak !== undefined) (this as any).limbOaks.add(t, this.branchMatrices[ti], canopyLeft < CROWN_VEIL_UNDER);\n          else if (canopyLeft < CROWN_VEIL_UNDER) branches"],
  ["        canopy.setMatrixAt(k, m);", "        treeStudy.leafMatrix(m, t);\n        canopy.setMatrixAt(k, m);"],
  ["    const thinning: THREE.Matrix4[] = [];\n", "    const thinning: THREE.Matrix4[] = [];\n    (this as any).limbOaks?.begin();\n"],
  ["    canopy.count = k;\n", "    canopy.count = k;\n    (this as any).limbOaks?.end();\n"],
];
const rollout = [
  ["import type { TreeQuality } from './species';", `import type { TreeQuality } from './species';\nimport * as treeStudy from ${JSON.stringify(study)};`],
  ["  const addedKeys = new Set(", "  if (treeStudy.study.labOaks || treeStudy.study.limbOaks || treeStudy.study.bigOld) {\n    const picked = treeStudy.pickOaks(input.allCrowns, genericPlan(full));\n    if (treeStudy.study.labOaks) treeStudy.labOakPlan(plan, picked, new Set([...input.tierCrowns, ...plan.added.map(a => a.crown)].map(([x, z]) => crownKey(x, z))));\n  }\n  const addedKeys = new Set("],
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
