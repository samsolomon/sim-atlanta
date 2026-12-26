/**
 * STUDY ONLY (#1280), never shipped: winter tree variants patched into City in memory by
 * scripts/tree-study/plugin.mjs. No file under web/ changes, so City's build cannot. Variants, `?treestudy=`:
 *   g   round 1: higher crown base, visible trunk, tallest tenth as large old trees, all year
 *   n1  round 2: g on bare trees only, blended in and out with the leaves; crowns a rollout already
 *       enlarged (Ansley Park) keep today's winter height; tapered limbs; 30% see-through crown
 *   n2  n1, with a third as many large trees among the enlarged crowns and the rest drawn slimmer
 * `&veil=0.3` sets the see-through crown's opacity; `&taper=0` keeps today's limbs.
 * Heights of large trees are estimates. No species is known or implied.
 */
import * as THREE from 'three';
import { Builder, cellRandom, rng } from '../../web/src/vignette/geom';
import { BLOOM_SHARE, MAGNOLIA_TOP, smooth } from '../../web/src/landscape/season';
import { kendedaTreeSize } from '../../web/src/city/kendeda-walk';
import { inkFoliageMesh } from '../../web/src/vignette/ink';
import type { Crown, RolloutPlan } from '../../web/src/trees/rollout';

const params = new URLSearchParams(globalThis.location?.search ?? '');
const mode = params.get('treestudy') || 'a';
const round2 = mode === 'n1' || mode === 'n2';
export const study = {
  on: mode === 'g' || round2,
  round2,
  veil: params.has('veil') ? Number(params.get('veil')) : round2 ? 0.3 : 0.56,
  taper: round2 && params.get('taper') !== '0',
};
/** Crown share of the height, and how far a wide crown may outgrow its height. */
const CROWN_SHARE = 0.66, WIDEST = 1.15;
/** The large class: a row's top tenth by drawn height, at least this tall. */
const LARGE_SHARE = 0.1, LARGE_MIN_M = 18;
/** A crown this tall with a named size is one the rollout enlarged (rollout.ts: 25 to 35 m, islands 24 m). */
const ENLARGED_M = 24;
/** n2: how many of the enlarged picks stay large, and how wide the other enlarged crowns are. */
const KEEP_LARGE = 1 / 3, SLIM = 0.78;
/** Widest bare crown against the tree's scale that stays inside the June crown. */
const INSIDE_JUNE = 1.22;
/** Today's bare form in units of the limb scale: the see-through crown's top. */
const VEIL_TOP = 1.25 + 1.4 * 0.62;
const key = (x: number, z: number) => `${Math.round(x * 10)},${Math.round(z * 10)}`;
const large = new Set<string>();

/** Picks a row's large trees from its full crown list, so both tiers agree. */
export function pickLarge(crowns: Crown[], plan: RolloutPlan) {
  const all = [...crowns, ...plan.added.map(a => a.crown)].map(([x, z, h, r]) => {
    const big = plan.enlarged.get(key(x, z)), planted = plan.added.some(a => a.crown[0] === x && a.crown[1] === z);
    return { x, z, h: big?.h ?? h, r: big?.r ?? r, leafy: planted || cellRandom(x, z) >= MAGNOLIA_TOP };
  }).filter(t => t.leafy).sort((a, b) => b.h - a.h || b.r - a.r || a.x - b.x || a.z - b.z);
  for (const t of all.slice(0, Math.round(all.length * LARGE_SHARE))) if (t.h >= LARGE_MIN_M) large.add(key(t.x, t.z));
}

/** A shape: clear trunk height, crown top, limb scales across and up, leaf scales, trunk radius scale. */
interface Shape { th: number; trunkTop: number; trunkW: number; base: number; limbW: number; limbH: number; leafW: number; leafH: number }
type Tree = { x: number; y: number; z: number; s: number; c: number; th?: number; bare?: Shape; kept?: boolean; b?: number; group?: 'large' | 'enlarged' };

const today = (t: Tree): Shape => ({ th: t.th!, trunkTop: t.th! + 0.65 * 2.3 * t.s, trunkW: 0.8 * t.s, base: 0.85 * t.th!, limbW: 1.3 * t.s, limbH: 1.3 * t.s, leafW: 1, leafH: 1 });
/** The tapered centre limb is too thin to hide a trunk run up into the crown, so a bare trunk ends inside its foot. */
const trunkEnd = (base: number, limbH: number) => base + 0.18 * limbH;
/** Crown height h, clear trunk th, crown radius 2.3 w. */
function shape(t: Tree, h: number, th: number, w: number, trunk: number): Shape {
  const v = (h - th) / 4.2, base = 0.95 * th, limbH = (h - base) / VEIL_TOP;
  return { th, trunkTop: study.taper ? trunkEnd(base, limbH) : th + 0.65 * 2.3 * v, trunkW: 0.8 * w * trunk, base, limbW: 1.45 * w, limbH, leafW: w / t.s, leafH: v / t.s };
}

/** Called as World places a tree. Pines, magnolias, roof plantings, small shrubs and the Kendeda walk's trees stay as they are. */
export function shapeTree(t: Tree, h: number, named: boolean) {
  if (!study.on || t.c < MAGNOLIA_TOP) return;
  if (round2 && kendedaTreeSize(t.x, t.z, h) !== undefined) { t.kept = true; return; }
  if (h < 5) return;
  const isLarge = large.has(key(t.x, t.z));
  if (round2 && named && h >= ENLARGED_M) {
    // Already 25 to 35 m by the rollout: keep today's winter height, so the two do not stack.
    const keep = isLarge && (mode === 'n1' || cellRandom(t.x + 3.1, t.z - 1.7) < KEEP_LARGE), a = today(t);
    t.group = keep ? 'large' : 'enlarged';
    const slim = mode === 'n2' && !keep ? SLIM : 1;
    t.bare = { ...a, trunkTop: study.taper ? trunkEnd(a.base, a.limbH) : a.trunkTop, trunkW: a.trunkW * (keep ? 1.3 : slim), limbW: a.limbW * slim, leafW: slim };
    return;
  }
  if (isLarge) {
    // The height map reads large trees short (round 1 report), so these stand 24 to 29 m: an estimate.
    const H = Math.max(h, 24 + 5 * ((t.c * 71.3) % 1)), R = Math.max(2.3 * t.s, 0.4 * H);
    t.group = 'large';
    // The width is mapped, not estimated: a bare crown stays inside its own June crown, or within half a metre of it.
    t.bare = shape(t, H, 0.3 * H, round2 ? Math.min(R / 2.3, INSIDE_JUNE * t.s) : R / 2.3, 1.5);
    return;
  }
  const r = 2.3 * t.s, H = r >= 4.5 ? Math.max(h, 1.6 * r + 3) : h;
  t.bare = shape(t, H, (1 - CROWN_SHARE) * H, Math.min(t.s, WIDEST * CROWN_SHARE * H / 4.2), 1.15);
}

/** The tree's own leaf calendar (time.ts leafState): offset by up to 14 days either way. */
const own = (t: Tree, doy: number) => doy + (t.c * 997) % 1 * 28 - 14;
/**
 * 0 in full leaf, 1 when bare. Autumn: eases in over the 23 days the leaves drop (own day 322 to
 * 345). Spring: eases out over the 30 days they fill (75 to 105). Exactly 0 between, so summer
 * uses today's matrices untouched.
 */
export function bareness(t: Tree, doy: number) {
  if (!round2) return 1;
  const d = own(t, doy);
  return d > 200 ? smooth((d - 322) / 23) : 1 - smooth((d - 75) / 30);
}
/** A flowering tree's crown opens over 16 days, ending when today's one-week opening does (season.ts crownBloom). */
const blossom = (t: Tree, doy: number) => { const opens = 75 + 16 * ((t.c * 61.7) % 1); return (t.c * 131.7) % 1 < BLOOM_SHARE && doy < opens + 24 ? smooth((doy - opens + 13) / 16) : 0; };
/** The crown's leaf share for the day, with a flowering tree's early opening. */
export const leafShare = (t: Tree, doy: number, left: number) => round2 && !t.kept && t.c >= MAGNOLIA_TOP ? Math.max(left, 0.9 * blossom(t, doy)) : left;
/** Spring leaves open from nothing over 12 days. Today a tree goes from bare to 35% leaf in one day. */
export function unfold(t: Tree, doy: number) {
  const d = own(t, doy);
  return !round2 || t.kept || d > 200 ? 1 : Math.max(smooth((d - 75) / 12), blossom(t, doy));
}
/** Leaf clumps shrink away a few at a time. Today each one vanishes, or appears, whole in one day. */
const FADING = 5;
const fades = (t: Tree) => round2 && !t.kept;
export const showing = (t: Tree, clumps: number, left: number) =>
  fades(t) ? Math.min(clumps, Math.ceil(left * (clumps + FADING))) : Math.round(clumps * left);
export const clump = (t: Tree, i: number, clumps: number, left: number) =>
  fades(t) ? smooth((left * (clumps + FADING) - i) / FADING) : 1;
/** The see-through crown shows below this leaf share. Round 2 starts it while leaves still hide it. */
export const veilUnder = (t: Tree, now: number) => round2 && !t.kept && t.c >= MAGNOLIA_TOP ? 1 : now;

const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), m4 = new THREE.Matrix4(), squash = new THREE.Matrix4();
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
type Host = { trunks?: THREE.InstancedMesh; branches?: THREE.InstancedMesh; veil?: THREE.InstancedMesh; branchMatrices: THREE.Matrix4[]; group: THREE.Group; trees: Tree[]; keptLimbs?: Kept; leafRange?: [number, number][] };

/** Before a tree is dressed for a day: its trunk and limbs at that day's bareness. */
export function dress(w: Host, i: number, t: Tree, doy: number) {
  if (!t.bare) return;
  const b = bareness(t, doy);
  if (b === t.b || (b === 0 && t.b === undefined)) return;
  t.b = b;
  const a = today(t), z = t.bare, k = (f: keyof Shape) => mix(a[f], z[f], b);
  w.trunks!.setMatrixAt(i, m4.compose(p.set(t.x, t.y, t.z), q.identity(), sc.set(k('trunkW'), k('trunkTop'), k('trunkW'))));
  w.trunks!.instanceMatrix.needsUpdate = true;
  w.trunks!.boundingSphere = w.trunks!.boundingBox = null;
  w.branchMatrices[i].compose(p.set(t.x, t.y + k('base'), t.z), q.setFromAxisAngle(up, t.c * 40), sc.set(k('limbW'), k('limbH'), k('limbW')));
}
/** Leaf clumps, scaled about the crown's foot from the round crown towards the bare tree's. */
export function leafMatrix(m: THREE.Matrix4, t: Tree) {
  if (!t.bare || !t.b) return;
  const w = mix(1, t.bare.leafW, t.b), v = mix(1, t.bare.leafH, t.b), foot = t.y + t.th!, to = t.y + mix(t.th!, t.bare.th, t.b);
  m.premultiply(squash.set(w, 0, 0, t.x * (1 - w), 0, v, 0, to - v * foot, 0, 0, w, t.z * (1 - w), 0, 0, 0, 1));
}

/** World's seven limbs with the same triangles, narrowing to a near point instead of a flat cut end. */
let original: THREE.BufferGeometry;
export function limbs(todays: THREE.BufferGeometry, wood: string) {
  original = todays;
  if (!study.taper) return original;
  const br = new Builder(), rb = rng(5);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.022, 0.15, 1.6, 4, 1, true).translate(0, 0.8, 0);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5 + rb() * 0.5, (i / 6) * Math.PI * 2, 0, 'YXZ')));
    br.addGeometry(g, wood);
  }
  br.addGeometry(new THREE.CylinderGeometry(0.026, 0.21, 1.8, 4, 1, true).translate(0, 0.9, 0), wood);
  return br.geometry();
}

/** The Kendeda walk's trees: today's limbs and 56% crown in their own meshes, on the same materials' programs. */
class Kept {
  limbs: THREE.InstancedMesh; veil: THREE.InstancedMesh; n = 0; bare = 0; thinning: THREE.Matrix4[] = [];
  constructor(w: Host, original: THREE.BufferGeometry, count: number) {
    this.limbs = new THREE.InstancedMesh(original, w.branches!.material, count);
    this.limbs.castShadow = this.limbs.receiveShadow = true;
    let unink: unknown; this.limbs.onBeforeRender = () => { unink ??= inkFoliageMesh(this.limbs, 1); };
    this.veil = new THREE.InstancedMesh(w.veil!.geometry, (w.veil!.material as THREE.Material).clone(), count);
    this.veil.instanceMatrix = this.limbs.instanceMatrix;
    this.limbs.name = 'kept limbs'; this.veil.name = 'kept crown';
    w.group.add(this.limbs, this.veil);
  }
}
/** After World has made its limbs and see-through crown. */
export function mount(w: Host) {
  if ((import.meta as any).env.DEV) ((globalThis as any).__treeStudyWorlds ??= []).push(w); // for the measuring scripts
  if (!study.on) return;
  const kept = w.trees.filter(t => t.kept).length;
  if (kept) w.keptLimbs = new Kept(w, original, kept);
  (w.veil!.material as THREE.Material).opacity = study.veil;
}
export function begin(w: Host) { w.leafRange = []; const k = w.keptLimbs; if (k) { k.n = 0; k.thinning = []; } }
/** True when the tree's limbs went to the kept meshes. */
export function keep(w: Host, t: Tree, m: THREE.Matrix4, bare: boolean) {
  if (!t.kept) return false;
  const k = w.keptLimbs!;
  if (bare) k.limbs.setMatrixAt(k.n++, m); else k.thinning.push(m);
  return true;
}
export function end(w: Host) {
  const k = w.keptLimbs; if (!k) return;
  k.veil.count = k.n;
  for (const m of k.thinning) k.limbs.setMatrixAt(k.n++, m);
  k.limbs.count = k.n; k.limbs.instanceMatrix.needsUpdate = true;
  for (const m of [k.limbs, k.veil]) m.boundingSphere = m.boundingBox = null;
}
export function follow(w: Host) {
  const k = w.keptLimbs; if (!k) return;
  k.veil.visible = k.veil.count > 0; k.limbs.visible = k.limbs.count > 0 && w.branches!.visible; k.limbs.castShadow = w.branches!.castShadow;
}
