import { describe, expect, it } from 'vitest';
import { bounds, eastRows } from '../../square-board/sections';
import { SquareMosaic } from '../square-mosaic';
import { cornerCos, decide, defaultConfig, eastRowUnder, eastSeamPair, fogEdge, Residency, type AreaSpec, type AreaView, type Tier } from './residency';

const view = (o: Partial<AreaView>): AreaView => ({ eye: 1000, shadow: false, needed: false, wanted: false, ...o });
const far: AreaSpec = { id: 'midtown-upper', floor: 'far' };
const white: AreaSpec = { id: 'r16', floor: 'white' };
const low = defaultConfig(true, false), high = defaultConfig(false, false);
const lowD5 = defaultConfig(true);

describe('fog edge', () => {
  it('widens with the frustum corner: a wide window sees fogged depth farther off-axis', () => {
    // City's 22° lens on a 1.6:1 desktop: the corner is about 20° off-axis.
    expect(cornerCos(22, 1.6)).toBeCloseTo(Math.cos(Math.atan(Math.tan(11 * Math.PI / 180) * Math.hypot(1, 1.6))), 9);
    expect(fogEdge(1000, 22, 1.6)).toBeGreaterThan(1060);
    expect(fogEdge(1000, 22, 1.6)).toBeLessThan(1070);
    // The review's case: fogFar 1,000 m, a point 990 m forward and 180 m off-axis is in frame and
    // inside the fog at ~1,006 m from the eye; it must count as visible.
    const r = Math.hypot(990, 180);
    expect(r).toBeGreaterThan(1000);
    expect(r).toBeLessThan(fogEdge(1000, 22, 1.6));
    // 7:1: a point 990 m forward and 1,140 m sideways is in frame (54° < the corner's ~56°).
    expect(Math.hypot(990, 1140)).toBeLessThan(fogEdge(1000, 22, 7));
  });
});

describe('decide', () => {
  const edge = 3000;
  it('keeps pinned and needed areas full', () => {
    expect(decide({ ...far, pinned: true }, view({ eye: 50000 }), 'full', edge, low)).toEqual({ want: 'full', min: 'full' });
    expect(decide(white, view({ eye: 50000, needed: true }), 'white', edge, low)).toEqual({ want: 'full', min: 'full' });
  });
  it('lets a far-floor area drop to far only past the fog or past the switch on Low', () => {
    expect(decide(far, view({ eye: 2000 }), 'full', edge, low)).toEqual({ want: 'full', min: 'full' });
    expect(decide(far, view({ eye: 2000 }), 'far', edge, low).want).toBe('full');
    // Past the demote margin (1.5 × edge) and not a shadow caster: invisible.
    expect(decide(far, view({ eye: 4600 }), 'full', edge, low).min).toBe('far');
    expect(decide(far, view({ eye: 4600, shadow: true }), 'full', edge, low).min).toBe('full');
    // Between the margins a full area stays; a far one isn't promoted until inside 1.25 × edge.
    expect(decide(far, view({ eye: 4000 }), 'full', edge, low).min).toBe('full');
    expect(decide(far, view({ eye: 4000 }), 'far', edge, low).want).toBe('far');
    expect(decide(far, view({ eye: 3700 }), 'far', edge, low).want).toBe('full');
    // Visible past 15 km: Low's far form draws there today; High has none.
    expect(decide(far, view({ eye: 16000 }), 'full', 60000, low).min).toBe('far');
    expect(decide(far, view({ eye: 16000 }), 'full', 60000, high).min).toBe('full');
    // Inside the far switch's hysteresis band, the tier holds.
    expect(decide(far, view({ eye: 14000 }), 'full', 60000, low).min).toBe('full');
    expect(decide(far, view({ eye: 14000 }), 'far', 60000, low)).toEqual({ want: 'far', min: 'far' });
    expect(decide(far, view({ eye: 13000 }), 'far', 60000, low).want).toBe('full');
  });
  it('loads a white-floor area only when wanted, and unmounts it only when invisible unless D5', () => {
    expect(decide(white, view({ eye: 2000 }), 'white', edge, low)).toEqual({ want: 'white', min: 'white' });
    expect(decide(white, view({ eye: 2000, wanted: true }), 'white', edge, low).want).toBe('full');
    expect(decide(white, view({ eye: 2000 }), 'full', edge, low).min).toBe('full');
    expect(decide(white, view({ eye: 4600 }), 'full', edge, low).min).toBe('white');
    const d5 = lowD5;
    expect(d5.inViewUnmountM).toBe(5000);
    expect(decide(white, view({ eye: 4000 }), 'full', 10000, d5).min).toBe('full');
    expect(decide(white, view({ eye: 6000 }), 'full', 10000, d5).min).toBe('white');
  });
});

describe('Residency', () => {
  const specs: AreaSpec[] = [{ id: 'downtown', floor: 'far', pinned: true }, far, { id: 'midtown-south', floor: 'far' }, white];
  const costs: Record<string, Record<Tier, number>> = {
    downtown: { full: 40, far: 20, white: 0 }, 'midtown-upper': { full: 18, far: 7, white: 0.4 },
    'midtown-south': { full: 18, far: 7, white: 0.4 }, r16: { full: 18, far: 7, white: 0.4 },
  };
  const cost = (id: string, t: Tier) => ({ geometryMB: costs[id][t], heapMB: 0 });
  const views = (o: Record<string, Partial<AreaView>>) => new Map(specs.map(s => [s.id, view(o[s.id] ?? {})]));

  it('promotes at once, demotes only over budget after the dwell, least recently visible first', () => {
    const r = new Residency(specs, low);
    const near = views({ 'midtown-upper': { eye: 1000 }, 'midtown-south': { eye: 1000 }, r16: { eye: 1000, wanted: true } });
    expect(r.update(0, near, 3000, { geometryMB: 1000, heapMB: 1000 }, cost).promote).toEqual([{ id: 'r16', to: 'full' }]);
    r.set('r16', 'full');
    // Everything but downtown leaves the fog; midtown-south was visible more recently.
    const gone = views({ 'midtown-upper': { eye: 9000 }, 'midtown-south': { eye: 9000 }, r16: { eye: 9000 } });
    r.update(1000, views({ 'midtown-upper': { eye: 9000 }, r16: { eye: 9000 } }), 3000, { geometryMB: 1000, heapMB: 1000 }, cost);
    // Under budget: nothing demotes, however long it waits.
    expect(r.update(20000, gone, 3000, { geometryMB: 1000, heapMB: 1000 }, cost).demote).toEqual([]);
    // Over budget (94 MB resident against 85): one demotion is enough, the least recently visible
    // (midtown-south was seen at t=0; midtown-upper and r16 never, and the tie goes by id).
    const fresh = new Residency(specs, low, () => 'full');
    fresh.update(0, views({ 'midtown-upper': { eye: 9000 }, r16: { eye: 9000 } }), 3000, { geometryMB: 85, heapMB: 1000 }, cost);
    expect(fresh.update(2000, gone, 3000, { geometryMB: 85, heapMB: 1000 }, cost).demote).toEqual([]); // dwell
    const out = fresh.update(7000, gone, 3000, { geometryMB: 85, heapMB: 1000 }, cost);
    expect(out.demote).toEqual([{ id: 'midtown-upper', from: 'full', to: 'far' }]);
    expect(out.over).toBe(false);
  });

  it('sends a white-floor area straight from full to white, and eager applies every permitted demotion', () => {
    const r = new Residency(specs, low, () => 'full');
    const gone = views({ 'midtown-upper': { eye: 9000 }, 'midtown-south': { eye: 9000 }, r16: { eye: 9000 } });
    r.update(0, gone, 3000, { geometryMB: 1000, heapMB: 1000 }, cost);
    const out = r.update(6000, gone, 3000, { geometryMB: 1000, heapMB: 1000 }, cost, true);
    expect(out.demote.map(d => `${d.id}:${d.to}`).sort()).toEqual(['midtown-south:far', 'midtown-upper:far', 'r16:white']);
  });

  it('reports over budget when nothing permitted can free enough (a visible row 1 without D5)', () => {
    const r = new Residency(specs, high, () => 'full');
    const seen = views({ 'midtown-upper': { eye: 1000 }, 'midtown-south': { eye: 1000 }, r16: { eye: 2000 } });
    r.update(0, seen, 3000, { geometryMB: 50, heapMB: 1000 }, cost);
    const out = r.update(10000, seen, 3000, { geometryMB: 50, heapMB: 1000 }, cost);
    expect(out.demote).toEqual([]);
    expect(out.over).toBe(true);
  });

  it('resets the dwell when an area becomes needed again', () => {
    const r = new Residency(specs, low, () => 'full');
    const gone = views({ 'midtown-upper': { eye: 9000 } });
    r.update(0, gone, 3000, { geometryMB: 0, heapMB: 0 }, cost);
    r.update(4000, views({ 'midtown-upper': { eye: 1000 } }), 3000, { geometryMB: 0, heapMB: 0 }, cost);
    expect(r.update(6000, gone, 3000, { geometryMB: 0, heapMB: 0 }, cost).demote.some(d => d.id === 'midtown-upper')).toBe(false);
    expect(r.update(11000, gone, 3000, { geometryMB: 0, heapMB: 0 }, cost).demote.some(d => d.id === 'midtown-upper')).toBe(true);
  });
});

describe('east build eviction', () => {
  it('sends a white-floor area back to white however near, unless something needs it', () => {
    expect(decide(white, view({ eye: 100, evict: true }), 'full', 3000, low)).toEqual({ want: 'full', min: 'white' });
    expect(decide(white, view({ eye: 100, evict: true, needed: true }), 'full', 3000, low)).toEqual({ want: 'full', min: 'full' });
  });
  it('demotes an evicted area at once: no dwell, and no budget to be over', () => {
    const r = new Residency([white], low, () => 'full');
    const cost = () => ({ geometryMB: 10, heapMB: 0 });
    const budget = { geometryMB: Infinity, heapMB: Infinity };
    // Inside the fog and not past 5 km, so without the flag nothing would go.
    const plain = r.update(0, new Map([['r16', view({ eye: 800 })]]), 3000, budget, cost);
    expect(plain.demote).toEqual([]);
    const forced = r.update(1, new Map([['r16', view({ eye: 800, evict: true })]]), 3000, budget, cost);
    expect(forced.demote).toEqual([{ id: 'r16', from: 'full', to: 'white' }]);
  });
});

describe('eastRowUnder', () => {
  const rows = [
    { id: 'a', bounds: { minX: 1800, maxX: 3500, minZ: -2500, maxZ: -1700 } },
    { id: 'b', bounds: { minX: 1800, maxX: 3500, minZ: -1700, maxZ: -900 } },
  ];
  it('picks the row the target stands on, or the nearest', () => {
    expect(eastRowUnder(rows, 2500, -2000, null)).toBe('a');
    expect(eastRowUnder(rows, 2500, -1200, null)).toBe('b');
    expect(eastRowUnder(rows, 1500, -2600, null)).toBe('a');
    expect(eastRowUnder([], 0, 0, null)).toBeNull();
  });
  it('keeps the resident row across the seam until the target is past the margin', () => {
    // 100 m into b, but a is resident and within 150 m: a stays; at 200 m b wins.
    expect(eastRowUnder(rows, 2500, -1600, 'a')).toBe('a');
    expect(eastRowUnder(rows, 2500, -1500, 'a')).toBe('b');
    // And back: b stays until the target is 150 m into a.
    expect(eastRowUnder(rows, 2500, -1800, 'b')).toBe('b');
    expect(eastRowUnder(rows, 2500, -2000, 'b')).toBe('a');
  });
});

describe('east seam pair', () => {
  const rows = eastRows.map(id => ({ id, bounds: bounds[id] }));
  const mosaic = new SquareMosaic('/seam-pair', true, undefined, undefined, true, true);

  it('names only rows the mosaic would ask for, and pairs wherever two are in reach', () => {
    let pairs = 0;
    for (const x of [1400, 1600, 2500, 3700]) for (let z = -6700; z <= 1700; z += 10) {
      const reached = eastRows.filter(id => mosaic.reaches(id, x, z));
      const pair = eastSeamPair(rows, x, z, null);
      expect(pair.every(id => reached.includes(id as (typeof reached)[number])), `${x},${z}`).toBe(true);
      expect(pair.length, `${x},${z}`).toBe(reached.length >= 2 ? 2 : 0);
      pairs += pair.length / 2;
    }
    expect(pairs).toBeGreaterThan(0);
  });

  it('holds the built partner while the target paces the middle of a short row', () => {
    // S6 is 570 m: at its middle, S5 and S7 are both 285 m away.
    const s6 = bounds['east-s6'], mid = (s6.minZ + s6.maxZ) / 2;
    const held = ['east-s6', 'east-s5'];
    for (const z of [mid - 60, mid, mid + 60]) expect(eastSeamPair(rows, 2500, z, 'east-s6', held)).toEqual(held);
    expect(eastSeamPair(rows, 2500, mid + 200, 'east-s6', held)).toEqual(['east-s6', 'east-s7']);
  });
});
