import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { treeKind } from '../landscape/season';
import { CITY_LOW_CLUMP_SCALE, World } from '../vignette/world';
import { inkFoliageCount } from '../vignette/ink';
import { largeCrowns, crownKey, type Crown, type RolloutPlan } from './rollout';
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

/** Each broadleaf's drawn top and radius on a day, from the instances. */
function sizes({ w, d }: ReturnType<typeof wood>, day: number) {
  w.setSeason(day);
  const out = new Map<string, [number, number]>(), key = (x: number, z: number) => crownKey(x, z);
  const grow = (k: string, top: number, r: number) => { const o = out.get(k) ?? [0, 0]; out.set(k, [Math.max(o[0], top), Math.max(o[1], r)]); };
  const extent = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); let hi = 0, r = 0; for (let i = 0; i < p.count; i++) { hi = Math.max(hi, p.getY(i)); r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); } return [hi, r]; };
  w.trees.forEach((t, i) => { if (treeKind(t.c) === 'deciduous') grow(key(t.x, t.z), d.trunks.instanceMatrix.array[i * 16 + 5], 0); });
  for (const b of [d.bare, d.walkBare]) for (const m of b ? [b.limbs, b.veil] : []) {
    const [hi, r] = extent(m.geometry), a = m.instanceMatrix.array;
    for (let i = 0, j = 0; i < m.count; i++, j += 16) grow(key(a[j + 12], a[j + 14]), a[j + 13] + hi * a[j + 5], r * Math.hypot(a[j], a[j + 2]));
  }
  const a = d.canopy.instanceMatrix.array, at = new Map(w.trees.map(t => [key(t.x, t.z), t]));
  let t = w.trees[0];
  for (let i = 0, j = 0; i < d.canopy.count; i++, j += 16) {
    // A crown's first clump sits over its trunk.
    const over = at.get(key(a[j + 12], a[j + 14]));
    if (over && Math.hypot(over.x - a[j + 12], over.z - a[j + 14]) < .01) t = over;
    if (treeKind(t.c) !== 'deciduous') continue;
    for (const c of [0, 4, 8]) for (const s of [1, -1]) grow(key(t.x, t.z), a[j + 13] + s * a[j + c + 1], Math.hypot(a[j + 12] + s * a[j + c] - t.x, a[j + 14] + s * a[j + c + 2] - t.z));
  }
  return out;
}

describe('trees through the year', () => {
  it.each(['high', 'low'] as const)('no tree changes height or width by more than 15%% in a day on %s', tier => {
    const g = wood(tier, { rows: 200 });
    for (const [from, to] of [[303, 364], [50, 125]]) {
      let was = sizes(g, from), worst = 0;
      for (let day = from + 1; day <= to; day++) {
        const now = sizes(g, day);
        for (const [k, a] of now) for (const i of [0, 1]) { const b = was.get(k)![i], r = Math.abs(a[i] - b) / Math.max(b, i ? 0.5 : 1); if (r > worst) worst = r; }
        was = now;
      }
      expect(worst).toBeLessThanOrEqual(0.15);
    }
  }, 60_000);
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
    expect((walk.d.bare.veil.material as THREE.Material).opacity).toBe(0.3);
    // Tapered and blunt limbs cost the same triangles.
    expect(walk.d.bare.limbs.geometry.getAttribute('position').count).toBe(walk.d.walkBare!.limbs.geometry.getAttribute('position').count);
    walk.w.setDetail({ farTrees: true });
    expect(walk.d.walkBare!.limbs.visible || walk.d.bare.limbs.visible).toBe(false);
    expect(walk.d.walkBare!.veil.visible && walk.d.bare.veil.visible).toBe(true);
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
});
