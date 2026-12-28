/**
 * How City's generic trees look without their leaves, and how they get there and back
 * (docs/trees-winter.md). A summer tree is untouched: every rule here is exactly neutral then.
 *
 * Bare trees stand on a clear trunk under a higher, narrower crown, with limbs that taper to a point
 * and a faint see-through crown. The tallest tenth of a row's trees become large old trees when bare.
 * Heights of large trees are ESTIMATES: the canopy map reads tall crowns short, and nothing here
 * measures them. No tree's species is known or implied.
 *
 * Pure rules first (a tree and a day in, numbers out), then the two meshes that draw bare trees.
 */
import * as THREE from 'three';
import { BLOOM_SHARE, crownBloom, smooth } from '../landscape/season';
import { Builder, rng } from '../vignette/geom';
import { inkFoliageMesh } from '../vignette/ink';

/**
 * How a tree changes shape as it goes bare. `mapped` and `large` get the winter shape; `enlarged` and
 * `enlarged-large` are crowns the rollout already drew 24 m or taller, which keep their height.
 * `walk` keeps the blunt limbs and denser crown (the Kendeda walk's trees). None: only the limbs and
 * see-through crown are new (small shrubs, roof plantings, scattered trees).
 */
export type WinterForm = 'mapped' | 'large' | 'enlarged' | 'enlarged-large' | 'walk';
export interface WinterTree { x: number; y: number; z: number; s: number; c: number; th?: number; h?: number; form?: WinterForm }

/** A named crown this tall is one the rollout enlarged (rollout.ts: 25 to 35 m, islands 24 m). */
const ENLARGED_M = 24;
/** Below this a crown is a shrub or a planter: too small to stand on a tall trunk. */
const SMALL_M = 5, SMALL_PLANTED_M = 6;
/** Crown radius per unit of a tree's scale `s` (World's leaf clumps). */
const CROWN_R = 2.3;
/** The crown's share of a bare tree's height, and how far a wide crown may outgrow that height. */
const CROWN_SHARE = 0.66, WIDEST = 1.15;
/** Widest bare crown against the tree's scale that stays inside its June crown: width is mapped, not estimated. */
const INSIDE_JUNE = 1.22;
/** Top of the see-through crown, in units of the limbs' own scale. */
const VEIL_CENTRE = 1.25, VEIL_RADIUS = 1.4, VEIL_SCALE_Y = 0.62;
const VEIL_TOP = VEIL_CENTRE + VEIL_RADIUS * VEIL_SCALE_Y;

/** A tree's winter form, from its drawn height. `named` crowns have a size of their own (World.crownSize). */
export function winterForm(h: number, o: { named: boolean; planted: boolean; large: boolean; walk: boolean }): WinterForm | undefined {
  if (o.walk) return 'walk';
  if (h < SMALL_M || (o.planted && h < SMALL_PLANTED_M)) return undefined;
  if (o.named && h >= ENLARGED_M) return o.large ? 'enlarged-large' : 'enlarged';
  return o.large ? 'large' : 'mapped';
}

/** Metres above the tree's foot, and scales for the trunk, limb and leaf instances. */
export interface TreeShape {
  /** Clear trunk below the crown, and where the trunk mesh ends. */
  th: number; trunkTop: number; trunkW: number;
  /** The limbs' foot and scales. */
  base: number; limbW: number; limbH: number;
  /** The leaves' stretch about the crown's foot. */
  leafW: number; leafH: number;
}

/** The clear trunk of a tree whose height is not mapped comes from its scale. */
export const trunkHeight = (t: WinterTree) => t.th ?? 2 + t.s * 0.6;

/** The shape in leaf. */
function summerShape(t: WinterTree): TreeShape {
  const th = trunkHeight(t);
  // The lowest clumps start 0.3–1.8 m above the clear trunk, so the trunk runs up into the centre clump.
  return { th, trunkTop: th + 0.65 * CROWN_R * t.s, trunkW: 0.8 * t.s, base: 0.85 * th, limbW: 1.3 * t.s, limbH: 1.3 * t.s, leafW: 1, leafH: 1 };
}
/** The tapered centre limb is too thin to hide a trunk run up into the crown, so a bare trunk ends inside its foot. */
const TRUNK_OVERLAP = 0.18;
const trunkEnd = (base: number, limbH: number) => base + TRUNK_OVERLAP * limbH;

/** A bare tree `h` tall with clear trunk `th`, crown radius CROWN_R × `w`, and a trunk `trunk` times as thick for its width. */
function bareShape(t: WinterTree, h: number, th: number, w: number, trunk: number): TreeShape {
  const base = 0.95 * th, limbH = (h - base) / VEIL_TOP;
  return { th, trunkTop: trunkEnd(base, limbH), trunkW: 0.8 * w * trunk, base, limbW: 1.45 * w, limbH, leafW: w / t.s, leafH: (h - th) / 4.2 / t.s };
}
function winterShape(t: WinterTree): TreeShape | null {
  if (t.h === undefined || !t.form || t.form === 'walk') return null;
  if (t.form === 'enlarged' || t.form === 'enlarged-large') {
    // Already 24 to 35 m by the rollout: the height stays, so the two do not stack.
    const a = summerShape(t);
    return { ...a, trunkTop: trunkEnd(a.base, a.limbH), trunkW: a.trunkW * (t.form === 'enlarged-large' ? 1.3 : 1) };
  }
  if (t.form === 'large') {
    // An ESTIMATE: the canopy map reads large trees short, so these stand at least 24 to 29 m.
    const h = Math.max(t.h, 24 + 5 * ((t.c * 71.3) % 1)), r = Math.max(CROWN_R * t.s, 0.4 * h);
    return bareShape(t, h, 0.3 * h, Math.min(r / CROWN_R, INSIDE_JUNE * t.s), 1.5);
  }
  // A crown mapped wider than its height allows gets the height to carry it (also an estimate).
  const r = CROWN_R * t.s, h = r >= 4.5 ? Math.max(t.h, 1.6 * r + 3) : t.h;
  return bareShape(t, h, (1 - CROWN_SHARE) * h, Math.min(t.s, WIDEST * CROWN_SHARE * h / 4.2), 1.15);
}

/** The shape at `bare` from 0 (in leaf, exactly the summer shape) to 1. */
export function treeShape(t: WinterTree, bare: number): TreeShape {
  const a = summerShape(t), b = bare > 0 ? winterShape(t) : null;
  if (!b) return a;
  for (const k of Object.keys(a) as (keyof TreeShape)[]) a[k] += (b[k] - a[k]) * bare;
  return a;
}

// ---- the calendar ---------------------------------------------------------------------------------

/** The tree's own day: its leaf calendar (vignette/time.ts leafState) runs up to 14 days early or late. */
export const leafOffset = (t: Pick<WinterTree, 'c'>) => (t.c * 997) % 1 * 28 - 14;

/**
 * 0 in leaf, 1 when bare. Eases in over the 23 days a tree's leaves drop (its own days 322 to 345)
 * and out over the 30 they fill (75 to 105). Exactly 0 between, so no tree is changed from day 119 to
 * day 308: 29 April to 4 November, or 28 April to 3 November in a leap year. City's seasons all run
 * on the day of the year.
 */
export function bareness(t: WinterTree, doy: number) {
  const d = doy + leafOffset(t);
  return d > 200 ? smooth((d - 322) / 23) : 1 - smooth((d - 75) / 30);
}
const flowers = (t: Pick<WinterTree, 'c'>) => (t.c * 131.7) % 1 < BLOOM_SHARE;
const even = (t: number) => Math.min(1, Math.max(0, t));
/**
 * How open a flowering crown is, 0 to 1. It opens over 16 days, ending when season.ts crownBloom is
 * fully open, then fades with the flowers. Flowering crowns open at an even rate: eased, their fastest
 * days changed a crown's width by over 15%.
 */
function blossom(t: Pick<WinterTree, 'c'>, doy: number) {
  if (!flowers(t)) return 0;
  const spread = (t.c * 61.7) % 1, opens = 75 + 16 * spread;
  return doy < opens + 3 ? even((doy - opens + 13) / 16) : crownBloom(doy, spread);
}
/** The crown's leaf share, given the calendar's. A flowering tree's opens early, from a third as the calendar's does. */
export function leafShare(t: Pick<WinterTree, 'c'>, doy: number, left: number) {
  const open = blossom(t, doy);
  return open > 0 ? Math.max(left, 0.3 + 0.6 * open) : left;
}
/**
 * New leaves open from nothing over 12 days. A flowering tree's take 16, whether its leaves or its
 * blossom come first: its crown gains clumps with the blossom while they open, and over 12 days the
 * two together widened a crown by over 15% in a day. 1 from then until spring comes again.
 */
export function leafOpen(t: Pick<WinterTree, 'c'>, doy: number) {
  const d = doy + leafOffset(t);
  if (d > 200) return 1;
  return flowers(t) ? Math.max(even((d - 75) / 16), blossom(t, doy)) : smooth((d - 75) / 12);
}

/** The last clumps shrink, or the first grow, this many at a time instead of vanishing whole in a day. */
const FADING = 5;
export const clumpsShown = (clumps: number, left: number) => Math.min(clumps, Math.ceil(left * (clumps + FADING)));
/** Clump `i`'s share of its full size. Exactly 1 for every clump of a full crown. */
export const clumpSize = (i: number, clumps: number, left: number) => smooth((left * (clumps + FADING) - i) / FADING);

// ---- the matrices ---------------------------------------------------------------------------------

const turn = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), size = new THREE.Vector3(), stretch = new THREE.Matrix4();
export const trunkMatrix = (m: THREE.Matrix4, t: WinterTree, a: TreeShape) =>
  m.compose(p.set(t.x, t.y, t.z), q.identity(), size.set(a.trunkW, a.trunkTop, a.trunkW));
export const limbMatrix = (m: THREE.Matrix4, t: WinterTree, a: TreeShape) =>
  m.compose(p.set(t.x, t.y + a.base, t.z), q.setFromEuler(turn.set(0, t.c * 40, 0)), size.set(a.limbW, a.limbH, a.limbW));
/** Stretches a leaf clump placed for the summer crown about that crown's foot, towards the bare tree's. */
export function stretchLeaf(m: THREE.Matrix4, t: WinterTree, a: TreeShape) {
  const foot = t.y + trunkHeight(t), w = a.leafW, v = a.leafH;
  return m.premultiply(stretch.set(w, 0, 0, t.x * (1 - w), 0, v, 0, t.y + a.th - v * foot, 0, 0, w, t.z * (1 - w), 0, 0, 0, 1));
}

// ---- the meshes ----------------------------------------------------------------------------------

/** Light grey-brown, so a bare tree reads at board distance. */
const BARE_WOOD = '#a39587';
/** Seven open-ended limbs, the same triangles either way: tapered to a near point, or blunt. */
export function limbGeometry(tapered: boolean) {
  const limbs = new Builder(), r = rng(5);
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(tapered ? 0.022 : 0.085, tapered ? 0.15 : 0.17, 1.6, 4, 1, true).translate(0, 0.8, 0);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5 + r() * 0.5, (i / 6) * Math.PI * 2, 0, 'YXZ')));
    limbs.addGeometry(g, BARE_WOOD);
  }
  limbs.addGeometry(new THREE.CylinderGeometry(tapered ? 0.026 : 0.102, tapered ? 0.21 : 0.238, 1.8, 4, 1, true).translate(0, 0.9, 0), BARE_WOOD);
  return limbs.geometry();
}

/** The see-through crown's opacity over tapered limbs, and over the walk's blunt ones. */
export const VEIL = 0.4, WALK_VEIL = 0.56;

/** Keep the same crown top when a mapped tree has a fixed trunk too short for its winter height. */
export function fixedTrunkVeil(m: THREE.Matrix4, t: WinterTree, trunkHeight: number) {
  const a = treeShape(t, 1);
  if (trunkEnd(a.base, a.limbH) > trunkHeight) {
    const top = a.base + a.limbH * VEIL_TOP;
    a.limbH = (top - trunkHeight) / (VEIL_TOP - TRUNK_OVERLAP);
    a.base = trunkHeight - TRUNK_OVERLAP * a.limbH;
  }
  return limbMatrix(m, t, a);
}

export function winterVeil(capacity: number, sides: number, tapered = true, opacity = VEIL) {
  const crown = new THREE.SphereGeometry(VEIL_RADIUS, sides, 2).scale(1, VEIL_SCALE_Y, 1).translate(0, VEIL_CENTRE, 0);
  // SphereGeometry repeats the pole at each seam. Lower all copies to the
  // limb foot so the veil still meets the trunk when Low hides the limbs.
  if (tapered) {
    const p = crown.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) < VEIL_CENTRE) p.setY(i, 0);
  }
  return new THREE.InstancedMesh(crown,
    new THREE.MeshLambertMaterial({ color: '#8c7a6e', flatShading: true, transparent: true, opacity, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), capacity);
}

/** Limbs and a see-through crown for a set of trees: two instanced meshes over one matrix buffer. */
export class BareCrowns {
  readonly limbs: THREE.InstancedMesh;
  /** Drawn from the limbs' own matrices, for the trees added with `veiled` (they come first). It keeps
   * the frame's alpha, which the ink reads as ghost codes. */
  readonly veil: THREE.InstancedMesh;
  private n = 0;
  private unveiled: THREE.Matrix4[] = [];
  private unink?: () => void;
  constructor(tapered: boolean, opacity: number, capacity: number, wood: THREE.Material = new THREE.MeshLambertMaterial({ vertexColors: true })) {
    this.limbs = new THREE.InstancedMesh(limbGeometry(tapered), wood, capacity);
    this.limbs.castShadow = this.limbs.receiveShadow = true;
    this.limbs.count = 0;
    // Unmasked, the ink pass turns limbs this thin black, so they are inked as a silhouette only.
    // Mode 1 shares a mask program with the other foliage; the warm ink (mode 2) costs one more.
    // Registered when first drawn: a cancelled build is dropped without dispose, and the registry
    // would otherwise keep its trees.
    this.limbs.onBeforeRender = () => { this.unink ??= inkFoliageMesh(this.limbs, 1); };
    this.veil = winterVeil(capacity, 6, tapered, opacity);
    this.veil.instanceMatrix = this.limbs.instanceMatrix;
    this.veil.count = 0;
  }
  begin() { this.n = 0; this.unveiled = []; }
  add(m: THREE.Matrix4, veiled: boolean) {
    if (veiled) this.limbs.setMatrixAt(this.n++, m); else this.unveiled.push(m.clone());
  }
  end() {
    this.veil.count = this.n;
    for (const m of this.unveiled) this.limbs.setMatrixAt(this.n++, m);
    this.unveiled = [];
    this.limbs.count = this.n;
    this.limbs.instanceMatrix.needsUpdate = true;
    // Which instances draw has changed, so bounds from before could cull a tree that came back.
    for (const m of [this.limbs, this.veil]) m.boundingSphere = m.boundingBox = null;
  }
  /** Far views drop the limbs. The see-through crown stays, so bare trees keep their shape. */
  show(far: boolean, shadows: boolean) {
    this.veil.visible = this.limbs.count > 0;
    this.limbs.visible = this.limbs.count > 0 && !far;
    this.limbs.castShadow = shadows;
  }
  /** Forgets the ink registration. World.dispose frees the geometry and materials with its group. */
  dispose() { this.unink?.(); }
}
