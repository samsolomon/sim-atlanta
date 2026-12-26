/**
 * STUDY ONLY (#1280), never shipped: winter tree variants patched into City in memory by
 * scripts/tree-study/plugin.mjs. No file under web/ changes, so City's build cannot. Variants, `?treestudy=`:
 *   b  the generic tree with a higher crown base, a visible trunk and its full height when bare
 *   c  the lab's oak models (leaf cards) on the tallest crowns only
 *   d  b and c together
 *   e  the lab oaks' limbs only, on the tallest crowns, in the generic tree's own materials
 *   f  b and e together
 *   g  b, with the tallest crowns as large old trees in the generic form: taller, wider, thicker trunk
 * `&veil=0.35` sets the see-through crown's opacity (0.56 today).
 * Oak species are drawn by seed: illustrative, never a claim about a real tree.
 */
import * as THREE from 'three';
import { cellRandom } from '../../web/src/vignette/geom';
import { MAGNOLIA_TOP } from '../../web/src/landscape/season';
import { skeletonGeometry } from '../../web/src/trees/render';
import type { TreeQuality } from '../../web/src/trees/species';
import { willowOak, waterOak } from '../../web/src/trees/oaks';
import { whiteOak } from '../../web/src/trees/white-oak';
import type { Crown, RolloutPlan } from '../../web/src/trees/rollout';

const params = new URLSearchParams(globalThis.location?.search ?? '');
const mode = params.get('treestudy') ?? 'a';
export const study = {
  shape: 'bdfg'.includes(mode) && mode !== '',
  labOaks: mode === 'c' || mode === 'd',
  limbOaks: mode === 'e' || mode === 'f',
  bigOld: mode === 'g',
  veil: params.has('veil') ? Number(params.get('veil')) : 0.56,
};
/** Crown share of the height, and how far a wide crown may outgrow its height. */
const CROWN_SHARE = 0.66, WIDEST = 1.15;
/** Tallest crowns that become oaks: the row's top tenth by drawn height, and at least this tall. */
const OAK_SHARE = 0.1, OAK_MIN_M = 18;
const OAKS = [whiteOak, willowOak, waterOak] as const;
const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
const oakAt = new Map<string, number>();

/** Picks a row's oaks from its full crown list, so both tiers agree. */
export function pickOaks(crowns: Crown[], plan: RolloutPlan) {
  const all = [...crowns, ...plan.added.map(a => a.crown)].map(([x, z, h, r]) => {
    const big = plan.enlarged.get(key(x, z)), planted = plan.added.some(a => a.crown[0] === x && a.crown[1] === z);
    return { x, z, h: big?.h ?? h, r: big?.r ?? r, leafy: planted || cellRandom(x, z) >= MAGNOLIA_TOP };
  }).filter(t => t.leafy).sort((a, b) => b.h - a.h || b.r - a.r || a.x - b.x || a.z - b.z);
  const picked = all.slice(0, Math.round(all.length * OAK_SHARE)).filter(t => t.h >= OAK_MIN_M);
  for (const t of picked) oakAt.set(key(t.x, t.z), Math.floor(cellRandom(t.x + 3.1, t.z - 1.7) * OAKS.length) % OAKS.length);
  return picked;
}
/** c and d: hands the picked crowns to the lab's looks through the ordinary rollout batch. */
export function labOakPlan(plan: RolloutPlan, picked: ReturnType<typeof pickOaks>, drawn: Set<string>) {
  const ids = ['white-oak', 'willow-oak', 'water-oak'] as const;
  for (const t of picked) {
    const k = key(t.x, t.z);
    if (!drawn.has(k) || plan.cleared.has(k)) continue;
    const h = study.shape ? shapeOf(t.h, t.r / 2.3).h : t.h;
    plan.replaced.add(k);
    plan.species.push({ species: ids[oakAt.get(k)!], carpet: false, x: t.x, z: t.z, heightM: h, spreadM: 2 * t.r, size: 'mature', seed: Math.floor(cellRandom(t.x, t.z) * 2 ** 32) });
  }
}

/** The crown for a height and width: h may grow a little where the crown is too wide for it. */
function shapeOf(mapped: number, s: number) {
  const r = 2.3 * s, h = r >= 4.5 ? Math.max(mapped, 1.6 * r + 3) : mapped;
  const v = CROWN_SHARE * h / 4.2;
  return { h, base: (1 - CROWN_SHARE) * h, v, w: Math.min(s, WIDEST * v) };
}
export interface StudyTree { h: number; v: number; w: number; oak?: number; trunk?: number }
type Tree = { x: number; y: number; z: number; s: number; c: number; th?: number; study?: StudyTree };

/** Called as World places a tree. Pines, magnolias, roof plantings and small shrubs stay as they are. */
export function shapeTree(t: Tree, h: number) {
  if (t.c < MAGNOLIA_TOP || h < 5) return;
  const oak = study.limbOaks ? oakAt.get(key(t.x, t.z)) : undefined;
  if (study.bigOld && oakAt.has(key(t.x, t.z))) {
    // The height map reads large trees short (REPORT.md 1), so these stand 24 to 29 m: inferred. A crown a
    // rollout has already made taller keeps that height. An old oak's crown is about as wide as it is tall.
    const H = Math.max(h, 24 + 5 * ((t.c * 71.3) % 1)), R = Math.max(2.3 * t.s, 0.4 * H);
    t.th = 0.3 * H;
    t.study = { h: H, v: 0.7 * H / 4.2, w: R / 2.3, trunk: 1.5 };
    return;
  }
  if (study.shape) {
    const p = shapeOf(h, t.s);
    t.th = p.base;
    t.study = { h: p.h, v: p.v, w: p.w, oak };
  } else if (oak !== undefined) t.study = { h, v: t.s, w: t.s, oak };
}
const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
export function trunkMatrix(m: THREE.Matrix4, t: Tree) {
  if (!study.shape || !t.study) return;
  const w = t.study.w * 0.8 * (t.study.trunk ?? 1.15);
  m.compose(p.set(t.x, t.y, t.z), q.identity(), sc.set(w, t.th! + 0.65 * 2.3 * t.study.v, w));
}
/** The bare form fills the tree's height: its see-through crown ends at h, its limbs just inside. */
export function bareMatrix(m: THREE.Matrix4, t: Tree) {
  if (!study.shape || !t.study) return;
  const base = t.th! * 0.95, VEIL_TOP = 1.25 + 1.4 * 0.62;
  m.compose(p.set(t.x, t.y + base, t.z), q.setFromAxisAngle(up, t.c * 40), sc.set(t.study.w * 1.45, (t.study.h - base) / VEIL_TOP, t.study.w * 1.45));
}
const squash = new THREE.Matrix4();
/** Leaf clumps, scaled about the crown's foot from the round crown to the new one. */
export function leafMatrix(m: THREE.Matrix4, t: Tree) {
  if (!study.shape || !t.study) return;
  const w = t.study.w / t.s, v = t.study.v / t.s, y = t.y + t.th!;
  m.premultiply(squash.set(w, 0, 0, t.x * (1 - w), 0, v, 0, y * (1 - v), 0, 0, w, t.z * (1 - w), 0, 0, 0, 1));
}

/** e and f: one limb mesh per oak species in a row plus one see-through crown for them, all in the generic materials. */
export class LimbOaks {
  private limbs: THREE.InstancedMesh[]; private veil: THREE.InstancedMesh; private n = [0, 0, 0]; private veils = 0;
  constructor(group: THREE.Group, trees: Tree[], quality: TreeQuality, wood: THREE.Material, veil: THREE.InstancedMesh, mask: (m: THREE.InstancedMesh) => void) {
    const count = (i: number) => trees.filter(t => t.study?.oak === i).length;
    this.limbs = OAKS.map((sp, i) => {
      const m = new THREE.InstancedMesh(skeletonGeometry(sp, 'mature', quality), wood, Math.max(1, count(i)));
      m.castShadow = quality !== 'low'; m.receiveShadow = true; m.name = 'study oak limbs';
      let masked = false; m.onBeforeRender = () => { if (!masked) { masked = true; mask(m); } };
      group.add(m); return m;
    });
    this.veil = new THREE.InstancedMesh(veil.geometry, veil.material, Math.max(1, trees.filter(t => t.study?.oak !== undefined).length));
    group.add(this.veil);
  }
  begin() { this.n = [0, 0, 0]; this.veils = 0; }
  add(t: Tree, bare: THREE.Matrix4, soft: boolean) {
    const i = t.study!.oak!, r = 2.3 * t.study!.w;
    this.limbs[i].setMatrixAt(this.n[i]++, new THREE.Matrix4().compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.c * 40), sc.set(r, t.study!.h, r)));
    if (soft) this.veil.setMatrixAt(this.veils++, bare);
  }
  end() {
    [...this.limbs, this.veil].forEach((m, i) => { m.count = i < 3 ? this.n[i] : this.veils; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.boundingSphere = m.boundingBox = null; });
  }
}
