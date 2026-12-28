import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { treeKind } from '../landscape/season';
import { CITY_LOW_CLUMP_SCALE, World } from '../vignette/world';
import { inkFoliageCount } from '../vignette/ink';
import { isKendedaTree, kendedaDistance, kendedaTreeSize } from '../city/kendeda-walk';
import { largestStep } from '../testing/tree-sizes';
import { largeCrowns, crownKey, type Crown, type RolloutPlan } from './rollout';
import { rolloutRow } from './rollout-city';
import { cellRandom } from '../vignette/geom';
import { leafState, local } from '../vignette/time';
import { bareness, clumpSize, clumpsShown, leafOffset, leafOpen, leafShare, treeShape, winterForm, type WinterTree } from './winter';

const TIERS = { high: { clumps: 8, clumpScale: 1 }, low: { clumps: 3, clumpScale: CITY_LOW_CLUMP_SCALE } };
type Drawn = { canopy: THREE.InstancedMesh; trunks: THREE.InstancedMesh; bare: { limbs: THREE.InstancedMesh; veil: THREE.InstancedMesh }; walkBare?: { limbs: THREE.InstancedMesh; veil: THREE.InstancedMesh } };

/** Mapped trees of every size, with the rollout's large and enlarged crowns among them. */
function wood(tier: keyof typeof TIERS, o: { walk?: boolean; rows?: number } = {}) {
  const rows = o.rows ?? 20;
  const w = new World({ bounds: { minX: 0, maxX: 850, minZ: 0, maxZ: rows * 41 + 30 }, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', lightMapMax: 64, ...TIERS[tier] });
  w.realTrees = Array.from({ length: rows * 20 }, (_, i) => [20.5 + (i % 20) * 41, 20.5 + Math.floor(i / 20) * 41, 4 + (i * 7) % 23, 1 + (i * 3) % 11] as Crown);
  w.crownSize = (x, z) => Math.round(x + z) % 5 === 0 ? { h: 25 + (x % 10), r: 9 + (z % 4) } : null;
  // As largeCrowns picks them: never under 18 m.
  const tall = new Set(w.realTrees.filter(([, , h]) => h >= 18).map(([x, z]) => crownKey(x, z)));
  w.largeWhenBare = (x, z) => tall.has(crownKey(x, z));
  if (o.walk) w.walkTree = x => x < 100;
  w.buildTrees(new THREE.OctahedronGeometry(1));
  return { w, d: w as unknown as Drawn };
}

describe('trees through the year', () => {
  it.each(['high', 'low'] as const)('no tree changes height or width by more than 15%% in a day on %s', tier => {
    const g = wood(tier, { rows: 200 });
    expect(largestStep(g.w).change).toBeLessThanOrEqual(0.15);
  }, 60_000);

  // A real crown in Summerhill: it flowers, and its leaves run 12 days early, so both opened at once
  // and it widened 15.3% from 15 to 16 March.
  it.each(['high', 'low'] as const)('nor does a flowering crown whose leaves and blossom open together, on %s', tier => {
    const w = new World({ bounds: { minX: 1180, maxX: 1230, minZ: 1340, maxZ: 1390 }, buildings: [], roads: [], rail: [] }, null, { terrain: 'flat', lightMapMax: 64, ...TIERS[tier] });
    w.realTrees = [[1206.5, 1367.5, 5, 4.1]];
    w.buildTrees(new THREE.OctahedronGeometry(1));
    const step = largestStep(w);
    expect(step.trees).toBe(1);
    expect(step.change).toBeLessThanOrEqual(0.15);
  });
});

const seeds = Array.from({ length: 800 }, (_, i) => 0.21 + 0.79 * i / 800);
// More seeds, for the few trees whose calendar runs almost 14 days early or late.
const edge = Array.from({ length: 4000 }, (_, i) => 0.21 + 0.79 * i / 4000);
const tree = (c: number, o: Partial<WinterTree> = {}): WinterTree => ({ x: 10, y: 2, z: 20, s: 2, c, th: 5, h: 13.4, form: 'mapped', ...o });

describe('summer', () => {
  // City's own day of the year for a date. The dates are the ones docs/trees-winter.md gives.
  const dayOf = (date: string) => local(new Date(`${date}T17:00:00Z`)).doy;
  const inLeaf = (c: number, day: number) => {
    const t = tree(c, { form: 'large' });
    return bareness(t, day) === 0 && leafOpen(t, day) === 1 && leafShare(t, day, leafState(day, leafOffset(t)).canopy) === 1;
  };
  it.each([
    ['2027-04-29', '2027-11-04', '2027-04-28', '2027-11-05'],
    ['2028-04-28', '2028-11-03', '2028-04-27', '2028-11-04'],
  ])('leaves every tree exactly as it was from %s to %s, and no longer', (first, last, before, after) => {
    for (let day = dayOf(first); day <= dayOf(last); day++) expect(edge.filter(c => !inLeaf(c, day)), `day ${day}`).toEqual([]);
    // The window is as long as it can be: some tree is changing on the day either side.
    for (const date of [before, after]) expect(edge.some(c => !inLeaf(c, dayOf(date))), date).toBe(true);
  });

  it('draws whole crowns at full leaf', () => {
    for (const clumps of [3, 8, 10]) {
      expect(clumpsShown(clumps, 1)).toBe(clumps);
      for (let i = 0; i < clumps; i++) expect(clumpSize(i, clumps, 1)).toBe(1);
    }
  });

  it('returns after a winter to the same trunks and leaves, and draws no limbs', () => {
    const { w, d } = wood('high'), state = () => [...d.trunks.instanceMatrix.array, ...d.canopy.instanceMatrix.array.slice(0, d.canopy.count * 16)];
    const built = [...d.trunks.instanceMatrix.array];
    w.setSeason(200);
    const before = state();
    expect(before.slice(0, built.length)).toEqual(built);
    w.setSeason(10);
    expect(d.bare.limbs.count).toBe(w.trees.filter(t => treeKind(t.c) === 'deciduous').length);
    expect(state().slice(0, built.length)).not.toEqual(built);
    w.setSeason(200);
    expect(state()).toEqual(before);
    expect(d.bare.limbs.count + d.bare.veil.count).toBe(0);
  });
});

describe('bare trees', () => {
  it('stand taller on a clear trunk, except crowns the rollout already enlarged', () => {
    for (const c of seeds.slice(0, 80)) {
      const today = treeShape(tree(c), 0), top = (a: ReturnType<typeof treeShape>) => a.base + a.limbH * (1.25 + 1.4 * 0.62);
      const mapped = treeShape(tree(c), 1), large = treeShape(tree(c, { form: 'large', h: 19 }), 1);
      expect(top(mapped)).toBeGreaterThan(top(today));
      expect(mapped.base).toBeCloseTo(0.95 * 0.34 * 13.4, 5);
      // The large class is an estimate: 24 to 29 m, whatever the map read.
      expect(top(large)).toBeGreaterThanOrEqual(24 - 1e-9);
      expect(top(large)).toBeLessThanOrEqual(29);
      const big = tree(c, { s: 5, th: 9, h: 30, form: 'enlarged' });
      expect(top(treeShape(big, 1))).toBe(top(treeShape(big, 0)));
      expect(top(treeShape({ ...big, form: 'enlarged-large' }, 1))).toBe(top(treeShape(big, 0)));
    }
  });

  it('picks the form from the drawn height', () => {
    const o = { named: false, planted: false, large: false, walk: false };
    expect(winterForm(4.5, o)).toBeUndefined();
    expect(winterForm(5.5, { ...o, planted: true })).toBeUndefined();
    expect(winterForm(12, o)).toBe('mapped');
    expect(winterForm(20, { ...o, large: true })).toBe('large');
    expect(winterForm(30, { ...o, named: true })).toBe('enlarged');
    expect(winterForm(30, { ...o, named: true, large: true })).toBe('enlarged-large');
    expect(winterForm(30, { ...o, named: true, large: true, walk: true })).toBe('walk');
  });

  it('share one limb mesh; the walk\'s trees add two of their own', () => {
    const plain = wood('high'), walk = wood('high', { walk: true });
    expect(plain.d.walkBare).toBeUndefined();
    walk.w.setSeason(10);
    const kept = walk.w.trees.filter(t => t.form === 'walk' && treeKind(t.c) === 'deciduous').length;
    expect(kept).toBeGreaterThan(0);
    expect(walk.d.walkBare!.limbs.count).toBe(kept);
    expect(walk.d.walkBare!.limbs.material).toBe(walk.d.bare.limbs.material);
    expect((walk.d.walkBare!.veil.material as THREE.Material).opacity).toBe(0.56);
    expect((walk.d.bare.veil.material as THREE.Material).opacity).toBe(0.4);
    // Tapered and blunt limbs cost the same triangles.
    expect(walk.d.bare.limbs.geometry.getAttribute('position').count).toBe(walk.d.walkBare!.limbs.geometry.getAttribute('position').count);
    walk.w.setDetail({ farTrees: true });
    expect(walk.d.walkBare!.limbs.visible || walk.d.bare.limbs.visible).toBe(false);
    expect(walk.d.walkBare!.veil.visible && walk.d.bare.veil.visible).toBe(true);
  });

  it.each(['low', 'high'] as const)('keeps the veil under thin leaves only on %s', tier => {
    const { w, d } = wood(tier);
    for (const day of [103, 323]) {
      w.setSeason(day);
      expect(d.bare.limbs.count).toBeGreaterThan(0);
      expect(d.bare.veil.count).toBeLessThan(d.bare.limbs.count);
    }
    w.setSeason(4);
    expect(d.bare.veil.count).toBe(d.bare.limbs.count);
    expect(d.bare.veil.instanceMatrix).toBe(d.bare.limbs.instanceMatrix);
    w.dispose();
  });

  it('lowers only the tapered veil pole to the trunk, with the same shape at both distances', () => {
    const { w, d } = wood('low', { walk: true });
    try {
      w.setSeason(10);
      const shape = d.bare.veil.geometry, walk = d.walkBare!.veil.geometry;
      const p = shape.getAttribute('position'), original = walk.getAttribute('position');
      expect(shape.index!.count).toBe(36);
      expect(Math.min(...Array.from({ length: original.count }, (_, i) => original.getY(i)))).toBeCloseTo(0.382);
      for (let i = 0; i < p.count; i++) {
        expect(p.getX(i)).toBe(original.getX(i));
        expect(p.getZ(i)).toBe(original.getZ(i));
        expect(p.getY(i)).toBe(original.getY(i) < 1.25 ? 0 : original.getY(i));
      }
      w.setDetail({ farTrees: true });
      expect(d.bare.veil.geometry).toBe(shape);
      expect((d.bare.veil.material as THREE.Material).opacity).toBe(0.4);
    } finally { w.dispose(); }
  });

  it('let go of the ink mask when disposed', () => {
    const { w, d } = wood('low', { walk: true }), before = inkFoliageCount();
    for (const b of [d.bare, d.walkBare!]) (b.limbs.onBeforeRender as () => void)();
    expect(inkFoliageCount()).toBe(before + 2);
    w.dispose();
    expect(inkFoliageCount()).toBe(before);
  });
});

describe('large trees', () => {
  const none = { replaced: new Set<string>(), cleared: new Set<string>() };
  it('are the tallest tenth of the leafy crowns, 18 m or more, enlarged and planted ones included', () => {
    const crowns = Array.from({ length: 200 }, (_, i) => [i * 9 + 0.5, 0.5, 8 + (i % 20), 5] as Crown);
    const added: Crown = [5000.5, 0.5, 34, 12];
    const plan = { ...none, added: [{ crown: added }], enlarged: new Map([[crownKey(9.5, 0.5), { h: 33, r: 11 }]]) } as unknown as RolloutPlan;
    const large = largeCrowns(crowns, plan);
    expect(large.has(crownKey(added[0], added[1]))).toBe(true);
    expect(large.size).toBeGreaterThan(5);
    expect(large.size).toBeLessThanOrEqual(21);
    for (const [x, z, h] of crowns) if (large.has(crownKey(x, z)) && x !== 9.5) expect(h).toBeGreaterThanOrEqual(18);
    expect(largeCrowns(crowns.map(([x, z, , r]) => [x, z, 17, r]), { ...none, added: [], enlarged: new Map() } as unknown as RolloutPlan).size).toBe(0);
  });

  it.each(['cleared', 'replaced'] as const)('give no place to a taller crown the plan has %s', gone => {
    const leafy = Array.from({ length: 200 }, (_, i) => [i * 9 + 0.5, 0.5] as const).filter(([x, z]) => treeKind(cellRandom(x, z)) === 'deciduous').slice(0, 11);
    // Ten drawn crowns, 20 to 29 m, and a taller one that is not drawn.
    const crowns = leafy.map(([x, z], i) => [x, z, i === 10 ? 40 : 20 + i, 5] as Crown), key = (i: number) => crownKey(crowns[i][0], crowns[i][1]);
    const plan = { ...none, added: [], enlarged: new Map(), [gone]: new Set([key(10)]) } as unknown as RolloutPlan;
    expect([...largeCrowns(crowns, plan)]).toEqual([key(9)]);
  });

  // Real spots by the walk: 3 m from it, where crowns are cleared, and 10 m, where they keep their shape.
  it.each([[3, null], [10, 'kept']] as const)('give no place to a crown %s m from the Kendeda walk', (metres, kept) => {
    const spots = Array.from({ length: 60 * 160 }, (_, i) => [1700.5 + i % 60, -4240.5 + Math.floor(i / 60)] as const);
    const [x, z] = spots.find(([x, z]) => Math.abs(kendedaDistance(x, z) - metres) < 0.5 && treeKind(cellRandom(x, z)) === 'deciduous')!;
    expect(kendedaTreeSize(x, z, 40) === null).toBe(kept === null);
    const far = Array.from({ length: 200 }, (_, i) => [1000.5 + i * 3, -4500.5] as const).filter(([x, z]) => treeKind(cellRandom(x, z)) === 'deciduous').slice(0, 10);
    const crowns = [...far.map(([x, z], i) => [x, z, 20 + i, 5] as Crown), [x, z, 40, 5] as Crown];
    const row = rolloutRow({ roads: [], buildings: [], bounds: { minX: 900, maxX: 1800, minZ: -4600, maxZ: -4000 }, allCrowns: crowns, tierCrowns: crowns, generic: true, keepsShape: isKendedaTree });
    expect(crowns.filter(([x, z]) => row.large(x, z)).map(([, , h]) => h)).toEqual([29]);
  });
});
